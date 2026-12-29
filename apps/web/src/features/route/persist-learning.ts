import {
  StorageConflictCode,
  type LearnerSaveRecord,
  type LearnerStoragePort,
  type SaveDraftCommand,
  type SessionBudget,
  type SessionSnapshot,
  type TargetDraftState,
  type TargetId,
} from '@recitini/contracts';
import { applyQuestionDuration } from '../../session/session-round.js';
import { attachRoundForecast, clearPaused, markPaused } from '../../session/session-planner.js';
import {
  completeSnapshotTarget,
  learnerLocalCalendarDay,
  mergeTargetDraft,
  reconcileTargetDraftEvidence,
  updateSnapshotTarget,
} from './learning-snapshot.js';

export function withActivityTimestamps(
  snapshot: SessionSnapshot,
  record: LearnerSaveRecord,
  submittedAt: string,
): SessionSnapshot {
  const previous = snapshot.lastActivityAtUtc;
  return {
    ...snapshot,
    progressVersion: record.progressVersion,
    localCalendarDay: learnerLocalCalendarDay(new Date(submittedAt)),
    lastActivityAtUtc:
      previous && Date.parse(previous) > Date.parse(submittedAt) ? previous : submittedAt,
  };
}

function completion(
  record: LearnerSaveRecord,
  snapshot: SessionSnapshot,
  targetId: TargetId,
  submittedAt: string,
  activeSeconds?: number,
  operationId?: string,
): SaveDraftCommand {
  let completed = completeSnapshotTarget(updateSnapshotTarget(snapshot, targetId), targetId);
  if (activeSeconds !== undefined && activeSeconds > 0) {
    completed = applyQuestionDuration(completed, activeSeconds);
  }
  return {
    kind: 'save_draft',
    operationId: operationId ?? 'op-learn:' + crypto.randomUUID(),
    instanceGeneration: record.instanceGeneration,
    progressVersion: record.progressVersion,
    snapshot: withActivityTimestamps(completed, record, submittedAt),
  };
}

function draftOnly(
  record: LearnerSaveRecord,
  snapshot: SessionSnapshot,
  targetId: TargetId,
  submittedAt: string,
): SaveDraftCommand {
  return {
    kind: 'save_draft',
    operationId: `op-target-draft:${targetId}:${crypto.randomUUID()}`,
    instanceGeneration: record.instanceGeneration,
    progressVersion: record.progressVersion,
    snapshot: withActivityTimestamps(updateSnapshotTarget(snapshot, targetId), record, submittedAt),
  };
}

function reconcileEvidence(base: SessionSnapshot, incoming: SessionSnapshot, targetId: TargetId) {
  const draft = incoming.targetDrafts[targetId];
  let merged = draft
    ? mergeTargetDraft(
        base,
        targetId,
        reconcileTargetDraftEvidence(base.targetDrafts[targetId], draft),
      )
    : base;
  if (incoming.clozeRetries) {
    const retries = { ...base.clozeRetries };
    for (const [id, retry] of Object.entries(incoming.clozeRetries)) {
      retries[id] = reconcileTargetDraftEvidence(retries[id], retry);
    }
    merged = { ...merged, clozeRetries: retries };
  }
  return merged;
}

async function runDraftSave(
  storage: LearnerStoragePort,
  record: LearnerSaveRecord,
  snapshot: SessionSnapshot,
  targetId: TargetId,
  submittedAt: string,
  buildCommand: typeof completion | typeof draftOnly,
): Promise<void> {
  let command = buildCommand(record, snapshot, targetId, submittedAt);
  const result = await storage.execute(command);
  if (result.ok) {
    return;
  }
  if (result.conflict.code !== StorageConflictCode.StaleProgress) {
    throw new Error(result.conflict.message);
  }

  const latest = await storage.loadRecord(snapshot.articleId, snapshot.contentVersion);
  const base = latest?.learningSnapshot ?? snapshot;
  if (
    latest?.instanceGeneration !== record.instanceGeneration ||
    base.articleId !== snapshot.articleId ||
    base.contentVersion !== snapshot.contentVersion ||
    base.mode !== snapshot.mode ||
    base.plan.planVersion !== snapshot.plan.planVersion ||
    !base.plan.orderedTargetIds.includes(targetId)
  ) {
    throw new Error(result.conflict.message);
  }
  const reconciled = reconcileEvidence(base, command.snapshot, targetId);
  command = buildCommand(latest, reconciled, targetId, submittedAt);
  const retry = await storage.execute(command);
  if (!retry.ok) {
    throw new Error(retry.conflict.message);
  }
}

// Keep the exact command (including a reconciled write) if an acknowledgement is lost.
export function createLearningSave(
  record: LearnerSaveRecord,
  snapshot: SessionSnapshot,
  targetId: TargetId,
  submittedAt: string,
  activeSeconds?: number,
  operationId?: string,
) {
  let command = completion(record, snapshot, targetId, submittedAt, activeSeconds, operationId);
  return async (storage: LearnerStoragePort) => {
    const result = await storage.execute(command);
    if (result.ok) {
      return;
    }
    if (result.conflict.code !== StorageConflictCode.StaleProgress) {
      throw new Error(result.conflict.message);
    }

    const latest = await storage.loadRecord(snapshot.articleId, snapshot.contentVersion);
    const base = latest?.learningSnapshot ?? snapshot;
    if (
      latest?.instanceGeneration !== record.instanceGeneration ||
      base.articleId !== snapshot.articleId ||
      base.contentVersion !== snapshot.contentVersion ||
      base.mode !== snapshot.mode ||
      base.plan.planVersion !== snapshot.plan.planVersion ||
      !base.plan.orderedTargetIds.includes(targetId)
    ) {
      throw new Error(result.conflict.message);
    }
    command = completion(
      latest,
      reconcileEvidence(base, command.snapshot, targetId),
      targetId,
      submittedAt,
      activeSeconds,
      command.operationId,
    );
    const retry = await storage.execute(command);
    if (!retry.ok) {
      throw new Error(retry.conflict.message);
    }
  };
}

/** Persists in-progress target evidence (for example cloze first-result locks) without completing the step. */
export function createTargetDraftSave(
  record: LearnerSaveRecord,
  snapshot: SessionSnapshot,
  targetId: TargetId,
  submittedAt: string,
) {
  return async (storage: LearnerStoragePort) => {
    await runDraftSave(storage, record, snapshot, targetId, submittedAt, draftOnly);
  };
}

type SessionSaveIntent = 'new-round' | 'pause' | 'resume';

function mergeSessionBudget(
  latestBudget: SessionBudget,
  staleBudget: SessionBudget | undefined,
  incomingBudget: SessionBudget,
  intent: SessionSaveIntent,
): SessionBudget {
  if (intent === 'new-round') {
    return incomingBudget;
  }
  if (latestBudget.budgetSeconds !== incomingBudget.budgetSeconds) {
    return latestBudget;
  }
  const staleUsed =
    staleBudget?.budgetSeconds === incomingBudget.budgetSeconds ? staleBudget.usedSeconds : 0;
  const delta = Math.max(0, incomingBudget.usedSeconds - staleUsed);
  return { ...latestBudget, usedSeconds: latestBudget.usedSeconds + delta };
}

function mergeSessionSnapshot(
  record: LearnerSaveRecord,
  latest: LearnerSaveRecord,
  incoming: SessionSnapshot,
  intent: SessionSaveIntent,
): SessionSnapshot {
  const base = latest.learningSnapshot;
  if (!base) {
    throw new Error('Learning snapshot missing on retry');
  }
  if (
    latest.instanceGeneration !== record.instanceGeneration ||
    base.articleId !== incoming.articleId ||
    base.contentVersion !== incoming.contentVersion ||
    base.mode !== incoming.mode ||
    base.plan.planVersion !== incoming.plan.planVersion
  ) {
    throw new Error('Incompatible record generation for session save');
  }

  const budget = mergeSessionBudget(
    base.plan.budget,
    record.learningSnapshot?.plan.budget,
    incoming.plan.budget,
    intent,
  );
  const plan =
    intent === 'new-round'
      ? attachRoundForecast({ ...incoming.plan, budget }, base.completedTargetIds)
      : { ...base.plan, budget };
  const retryId = incoming.unfinishedRetries?.[incoming.currentTargetId];
  const pausingRetry = intent === 'pause' && retryId !== undefined;
  const currentTargetId =
    !pausingRetry && base.completedTargetIds.includes(incoming.currentTargetId)
      ? base.currentTargetId
      : incoming.currentTargetId;
  const currentIndex = plan.orderedTargetIds.indexOf(currentTargetId);
  const queuePosition =
    currentTargetId === incoming.currentTargetId && currentIndex < 0
      ? incoming.queuePosition
      : currentIndex >= 0
        ? currentIndex
        : incoming.queuePosition;

  let merged: SessionSnapshot = {
    ...base,
    ...(pausingRetry && {
      unfinishedRetries: { ...base.unfinishedRetries, [incoming.currentTargetId]: retryId },
    }),
    plan,
    currentTargetId,
    queuePosition,
    stage: currentTargetId === incoming.currentTargetId ? incoming.stage : base.stage,
    hintLevel: incoming.hintLevel,
    completedTargetIds: base.completedTargetIds,
  };
  merged = incoming.pausedAtUtc ? markPaused(merged, incoming.pausedAtUtc) : clearPaused(merged);

  for (const [targetKey, draft] of Object.entries(incoming.targetDrafts)) {
    const previous = record.learningSnapshot?.targetDrafts[targetKey];
    if (previous && sameDraft(previous, draft)) {
      continue;
    }
    merged = mergeTargetDraft(
      merged,
      targetKey,
      reconcileTargetDraftEvidence(merged.targetDrafts[targetKey], draft),
    );
  }
  if (incoming.clozeRetries) {
    const retries = { ...merged.clozeRetries };
    for (const [id, retry] of Object.entries(incoming.clozeRetries)) {
      const previous = record.learningSnapshot?.clozeRetries?.[id];
      if (previous && sameDraft(previous, retry)) {
        continue;
      }
      retries[id] = reconcileTargetDraftEvidence(retries[id], retry);
    }
    merged = { ...merged, clozeRetries: retries };
  }
  return merged;
}

function sameDraft(left: TargetDraftState, right: TargetDraftState): boolean {
  return left === right || JSON.stringify(left) === JSON.stringify(right);
}

/** Persists session-level changes (budget, pause, round) without completing a target. */
export function createSnapshotSave(
  record: LearnerSaveRecord,
  snapshot: SessionSnapshot,
  submittedAt: string,
  intent: SessionSaveIntent = 'pause',
) {
  let command: SaveDraftCommand | null = null;
  let baseRecord = record;
  return async (storage: LearnerStoragePort) => {
    if (!command) {
      const primed = await storage.loadRecord(snapshot.articleId, snapshot.contentVersion);
      let effectiveRecord = record;
      let effectiveSnapshot = snapshot;
      if (primed && primed.progressVersion !== record.progressVersion) {
        effectiveRecord = primed;
        effectiveSnapshot = mergeSessionSnapshot(record, primed, snapshot, intent);
      }
      baseRecord = effectiveRecord;
      command = {
        kind: 'save_draft',
        operationId: 'op-session:' + crypto.randomUUID(),
        instanceGeneration: effectiveRecord.instanceGeneration,
        progressVersion: effectiveRecord.progressVersion,
        snapshot: withActivityTimestamps(effectiveSnapshot, effectiveRecord, submittedAt),
      };
    }

    const result = await storage.execute(command);
    if (result.ok) {
      return;
    }
    if (result.conflict.code !== StorageConflictCode.StaleProgress) {
      throw new Error(result.conflict.message);
    }
    const latest = await storage.loadRecord(snapshot.articleId, snapshot.contentVersion);
    if (!latest) {
      throw new Error(result.conflict.message);
    }
    const reconciled = mergeSessionSnapshot(baseRecord, latest, command.snapshot, intent);
    command = {
      ...command,
      progressVersion: latest.progressVersion,
      instanceGeneration: latest.instanceGeneration,
      snapshot: withActivityTimestamps(reconciled, latest, submittedAt),
    };
    baseRecord = latest;
    const retry = await storage.execute(command);
    if (!retry.ok) {
      throw new Error(retry.conflict.message);
    }
  };
}

export function createPauseSave(
  record: LearnerSaveRecord,
  snapshot: SessionSnapshot,
  submittedAt: string,
) {
  const paused = markPaused(snapshot, submittedAt);
  return createSnapshotSave(record, paused, submittedAt, 'pause');
}

export function createResumeSave(
  record: LearnerSaveRecord,
  snapshot: SessionSnapshot,
  submittedAt: string,
) {
  const resumed = clearPaused(snapshot);
  return createSnapshotSave(record, resumed, submittedAt, 'resume');
}
