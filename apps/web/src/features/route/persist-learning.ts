import type { LearnerSaveRecord, LearnerStoragePort, SessionSnapshot } from '@recitini/contracts';

export async function persistLearningSnapshot(
  storage: LearnerStoragePort,
  record: LearnerSaveRecord,
  snapshot: SessionSnapshot,
): Promise<LearnerSaveRecord> {
  const result = await storage.execute({
    kind: 'save_draft',
    operationId: `op-learn-${crypto.randomUUID()}`,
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
