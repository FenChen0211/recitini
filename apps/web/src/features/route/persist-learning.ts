import {
  StorageConflictCode,
  type LearnerSaveRecord,
  type LearnerStoragePort,
  type SaveDraftCommand,
  type SessionSnapshot,
  type TargetId,
} from '@recitini/contracts';
import { completeSnapshotTarget, updateSnapshotTarget } from './learning-snapshot.js';

function completion(
  record: LearnerSaveRecord,
  snapshot: SessionSnapshot,
  targetId: TargetId,
  submittedAt: string,
): SaveDraftCommand {
  const completed = completeSnapshotTarget(updateSnapshotTarget(snapshot, targetId), targetId);
  const previous = snapshot.lastActivityAtUtc;
  return {
    kind: 'save_draft',
    operationId: 'op-learn:' + crypto.randomUUID(),
    instanceGeneration: record.instanceGeneration,
    progressVersion: record.progressVersion,
    snapshot: {
      ...completed,
      progressVersion: record.progressVersion,
      lastActivityAtUtc:
        previous && Date.parse(previous) > Date.parse(submittedAt) ? previous : submittedAt,
    },
  };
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
    if (result.ok) return;
    if (result.conflict.code !== StorageConflictCode.StaleProgress)
      throw new Error(result.conflict.message);

    // A previous exercise may have committed while this one was open.
    // Apply only this completion to the latest compatible guided snapshot.
    const latest = await storage.loadRecord(snapshot.articleId, snapshot.contentVersion);
    const base = latest?.learningSnapshot;
    if (
      latest?.instanceGeneration !== record.instanceGeneration ||
      base?.articleId !== snapshot.articleId ||
      base.contentVersion !== snapshot.contentVersion ||
      base.mode !== snapshot.mode ||
      base.plan.planVersion !== snapshot.plan.planVersion ||
      !base.plan.orderedTargetIds.includes(targetId)
    ) {
      throw new Error(result.conflict.message);
    }
    command = completion(latest, base, targetId, submittedAt);
    const retry = await storage.execute(command);
    if (!retry.ok) throw new Error(retry.conflict.message);
  };
}
