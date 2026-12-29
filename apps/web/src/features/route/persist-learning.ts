import {
  StorageConflictCode,
  type LearnerSaveRecord,
  type LearnerStoragePort,
  type SaveDraftCommand,
  type SessionSnapshot,
  type TargetId,
} from '@recitini/contracts';
import {
  completeSnapshotTarget,
  learnerLocalCalendarDay,
  mergeTargetDraft,
  reconcileTargetDraftEvidence,
  updateSnapshotTarget,
} from './learning-snapshot.js';

function withActivityTimestamps(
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
): SaveDraftCommand {
  const completed = completeSnapshotTarget(updateSnapshotTarget(snapshot, targetId), targetId);
  return {
    kind: 'save_draft',
    operationId: 'op-learn:' + crypto.randomUUID(),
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
  const draft = command.snapshot.targetDrafts[targetId];
  const reconciled =
    draft !== undefined
      ? mergeTargetDraft(
          base,
          targetId,
          reconcileTargetDraftEvidence(base.targetDrafts[targetId], draft),
        )
      : base;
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
) {
  let command = completion(record, snapshot, targetId, submittedAt);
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
    command = completion(latest, base, targetId, submittedAt);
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
