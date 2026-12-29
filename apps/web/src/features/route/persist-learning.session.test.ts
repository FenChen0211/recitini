import { describe, expect, it } from 'vitest';

import { createMemoryLearnerStorage } from '../../adapters/storage/index.js';
import { DEMO_EN_DOCUMENT } from '../library/demo-articles.js';
import {
  ensureLearnerRecord,
  initialLearningSnapshot,
  updateSnapshotTarget,
} from './learning-snapshot.js';
import { createLearningSave, createPauseSave } from './persist-learning.js';

describe('session snapshot saves', () => {
  it('merges pause onto newer completion without dropping progress', async () => {
    const storage = createMemoryLearnerStorage();
    let record = ensureLearnerRecord(DEMO_EN_DOCUMENT, null);
    const snapshot = initialLearningSnapshot(DEMO_EN_DOCUMENT, record.progressVersion);
    const paragraphTarget = `${DEMO_EN_DOCUMENT.id}:paragraph-order`;
    const staleCaller = { ...record };

    const persisted = await storage.execute({
      kind: 'persist_record',
      operationId: 'op-bootstrap-test',
      instanceGeneration: record.instanceGeneration,
      progressVersion: record.progressVersion,
      record: { ...record, article: DEMO_EN_DOCUMENT, learningSnapshot: snapshot },
    });
    if (!persisted.ok) {
      throw new Error(persisted.conflict.message);
    }
    record = { ...record, progressVersion: persisted.value.progressVersion };

    await createLearningSave(
      record,
      updateSnapshotTarget(snapshot, paragraphTarget),
      paragraphTarget,
      new Date().toISOString(),
      30,
    )(storage);

    const afterComplete = await storage.loadRecord(
      DEMO_EN_DOCUMENT.id,
      DEMO_EN_DOCUMENT.contentVersion,
    );
    if (!afterComplete?.learningSnapshot) {
      throw new Error('missing snapshot');
    }

    const stalePause = {
      ...snapshot,
      pausedAtUtc: new Date().toISOString(),
    };

    await createPauseSave(staleCaller, stalePause, new Date().toISOString())(storage);

    const finalRecord = await storage.loadRecord(
      DEMO_EN_DOCUMENT.id,
      DEMO_EN_DOCUMENT.contentVersion,
    );
    expect(finalRecord?.learningSnapshot?.completedTargetIds).toContain(paragraphTarget);
    expect(finalRecord?.learningSnapshot?.pausedAtUtc).toBeTruthy();
    expect(finalRecord?.learningSnapshot?.plan.budget.usedSeconds).toBe(30);
  });
});
