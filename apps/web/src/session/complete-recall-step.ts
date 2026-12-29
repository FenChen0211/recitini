import {
  StorageConflictCode,
  type LearnerSaveRecord,
  type LearnerStoragePort,
  type RecallResult,
  type SessionSnapshot,
  type TargetId,
} from '@recitini/contracts';

import { createLearningSave } from '../features/route/persist-learning.js';

async function commitRecall(
  storage: LearnerStoragePort,
  record: LearnerSaveRecord,
  result: RecallResult,
): Promise<LearnerSaveRecord> {
  const attempt = await storage.execute({
    kind: 'commit_recall',
    operationId: `op-recall:${result.roundId}`,
    instanceGeneration: record.instanceGeneration,
    progressVersion: record.progressVersion,
    result,
    roundId: result.roundId,
  });
  if (attempt.ok) {
    const saved = await storage.loadRecord(result.articleId, result.contentVersion);
    if (!saved) {
      throw new Error('Article record missing after recall commit.');
    }
    return saved;
  }
  if (attempt.conflict.code !== StorageConflictCode.StaleProgress) {
    throw new Error(attempt.conflict.message);
  }

  const latest = await storage.loadRecord(result.articleId, result.contentVersion);
  if (
    latest?.instanceGeneration !== record.instanceGeneration ||
    latest.article.id !== result.articleId ||
    latest.article.contentVersion !== result.contentVersion
  ) {
    throw new Error(attempt.conflict.message);
  }

  const retry = await storage.execute({
    kind: 'commit_recall',
    operationId: `op-recall:${result.roundId}`,
    instanceGeneration: latest.instanceGeneration,
    progressVersion: latest.progressVersion,
    result,
    roundId: result.roundId,
  });
  if (!retry.ok) {
    throw new Error(retry.conflict.message);
  }
  const saved = await storage.loadRecord(result.articleId, result.contentVersion);
  if (!saved) {
    throw new Error('Article record missing after recall commit.');
  }
  return saved;
}

export async function commitRecallAndCompleteTarget(
  storage: LearnerStoragePort,
  record: LearnerSaveRecord,
  snapshot: SessionSnapshot,
  targetId: TargetId,
  result: RecallResult,
  submittedAt: string,
  activeSeconds?: number,
): Promise<void> {
  const latest = await commitRecall(storage, record, result);
  const base = latest.learningSnapshot ?? snapshot;
  if (base.completedTargetIds.includes(targetId)) {
    return;
  }
  const operationId = `op-learn-complete:${result.roundId}:${targetId}`;
  await createLearningSave(
    latest,
    base,
    targetId,
    submittedAt,
    activeSeconds,
    operationId,
  )(storage);
}
