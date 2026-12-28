import type {
  LearnerSaveRecord,
  LearnerStoragePort,
  ProgressVersion,
  SessionSnapshot,
  TargetId,
  TextDocumentId,
} from '@recitini/contracts';

export function learningSaveOperationId(
  articleId: TextDocumentId,
  targetId: TargetId,
  progressVersion: ProgressVersion,
): string {
  return `op-learn:${articleId}:${targetId}:${progressVersion}`;
}

export function routeInitOperationId(articleId: TextDocumentId): string {
  return `op-route-init:${articleId}`;
}

export async function persistLearningSnapshot(
  storage: LearnerStoragePort,
  record: LearnerSaveRecord,
  snapshot: SessionSnapshot,
  operationId: string,
): Promise<LearnerSaveRecord> {
  const result = await storage.execute({
    kind: 'save_draft',
    operationId,
    instanceGeneration: record.instanceGeneration,
    progressVersion: record.progressVersion,
    snapshot: {
      ...snapshot,
      progressVersion: record.progressVersion,
    },
  });
  if (!result.ok) {
    throw new Error(result.conflict.message);
  }
  return {
    ...record,
    learningSnapshot: snapshot,
    progressVersion: result.value.progressVersion,
  };
}
