import type {
  LearnerSaveRecord,
  LearnerStoragePort,
  RecallResult,
  SessionSnapshot,
  TargetId,
} from '@recitini/contracts';

import { createLearningSave } from '../features/route/persist-learning.js';

export async function commitRecallAndCompleteTarget(
  storage: LearnerStoragePort,
  record: LearnerSaveRecord,
  snapshot: SessionSnapshot,
  targetId: TargetId,
  result: RecallResult,
  submittedAt: string,
): Promise<void> {
  const recallAck = await storage.execute({
    kind: 'commit_recall',
    operationId: `op-recall:${result.roundId}`,
    instanceGeneration: record.instanceGeneration,
    progressVersion: record.progressVersion,
    result,
    roundId: result.roundId,
  });
  if (!recallAck.ok) {
    throw new Error(recallAck.conflict.message);
  }
  const latest = await storage.loadRecord(snapshot.articleId, snapshot.contentVersion);
  if (!latest) {
    throw new Error('Article record missing after recall commit.');
  }
  const base = latest.learningSnapshot ?? snapshot;
  await createLearningSave(latest, base, targetId, submittedAt)(storage);
}
