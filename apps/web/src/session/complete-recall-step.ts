import {
  StorageConflictCode,
  type LearnerSaveRecord,
  type LearnerStoragePort,
  type RecallResult,
  type SessionSnapshot,
  type TargetId,
} from '@recitini/contracts';

import { withActivityTimestamps } from '../features/route/persist-learning.js';
import {
  completeSnapshotTarget,
  updateSnapshotTarget,
} from '../features/route/learning-snapshot.js';
import { applyQuestionDuration } from './session-round.js';

export async function commitRecallAndCompleteTarget(
  storage: LearnerStoragePort,
  record: LearnerSaveRecord,
  snapshot: SessionSnapshot,
  targetId: TargetId,
  result: RecallResult,
  submittedAt: string,
  activeSeconds?: number,
): Promise<void> {
  // A new round on an already completed target still consumes time. Commit both
  // changes under one round ID so a lost acknowledgement cannot split them.
  let current = record;
  for (let attempt = 0; ; attempt++) {
    const base = current.learningSnapshot ?? snapshot;
    const completed = completeSnapshotTarget(updateSnapshotTarget(base, targetId), targetId);
    const timed = activeSeconds ? applyQuestionDuration(completed, activeSeconds) : completed;
    const saved = await storage.execute({
      kind: 'commit_recall',
      operationId: 'op-recall:' + result.roundId,
      instanceGeneration: current.instanceGeneration,
      progressVersion: current.progressVersion,
      result,
      roundId: result.roundId,
      completedSnapshot: withActivityTimestamps(timed, current, submittedAt),
    });
    if (saved.ok) return;
    const { code, message } = saved.conflict;
    if (
      attempt > 0 ||
      (code !== StorageConflictCode.StaleProgress && code !== StorageConflictCode.PayloadMismatch)
    )
      throw new Error(message);
    const latest = await storage.loadRecord(result.articleId, result.contentVersion);
    if (latest?.instanceGeneration !== record.instanceGeneration) throw new Error(message);
    // A rebase may have committed a different snapshot than the caller still has.
    // Only accept a replay of the exact same recorded recall.
    const prior = latest.recallResults.find((row) => row.roundId === result.roundId);
    if (
      prior &&
      JSON.stringify(prior) === JSON.stringify(result) &&
      latest.learningSnapshot?.completedTargetIds.includes(targetId)
    )
      return;
    if (code !== StorageConflictCode.StaleProgress) throw new Error(message);
    current = latest;
  }
}
