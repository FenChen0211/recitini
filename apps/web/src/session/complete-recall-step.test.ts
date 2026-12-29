import { RecallFinalOutcome, RecallGradingMode } from '@recitini/contracts';
import { describe, expect, it } from 'vitest';

import { createMemoryLearnerStorage } from '../adapters/storage/index.js';
import { DEMO_EN_DOCUMENT } from '../features/library/demo-articles.js';
import {
  ensureLearnerRecord,
  initialLearningSnapshot,
  snapshotFromRecord,
} from '../features/route/learning-snapshot.js';
import { commitRecallAndCompleteTarget } from './complete-recall-step.js';

describe('commitRecallAndCompleteTarget', () => {
  it('completes the target when no learning snapshot was saved yet', async () => {
    const storage = createMemoryLearnerStorage();
    let record = ensureLearnerRecord(DEMO_EN_DOCUMENT, null);
    const persisted = await storage.execute({
      kind: 'persist_record',
      operationId: 'op-bootstrap',
      instanceGeneration: record.instanceGeneration,
      progressVersion: record.progressVersion,
      record,
    });
    if (!persisted.ok) {
      throw new Error('setup failed');
    }
    record = { ...record, progressVersion: persisted.value.progressVersion };

    const snapshot = snapshotFromRecord(record, DEMO_EN_DOCUMENT);
    const recallTarget = snapshot.plan.orderedTargetIds.find((id) => id.includes('recall-stub'));
    if (!recallTarget) {
      throw new Error('missing recall target');
    }

    const result = {
      roundId: 'round-recall-test',
      articleId: DEMO_EN_DOCUMENT.id,
      contentVersion: DEMO_EN_DOCUMENT.contentVersion,
      paragraphId: 'p1',
      completedOn: '2026-12-29',
      gradingMode: RecallGradingMode.SelfCheck,
      hintsUsed: false,
      testStartedAtUtc: '2026-12-29T08:00:00.000Z',
      firstActionAtUtc: '2026-12-29T08:00:01.000Z',
      verificationEligible: true,
      scheduleAdjusted: false,
      finalOutcome: RecallFinalOutcome.Forgot,
    };

    await commitRecallAndCompleteTarget(
      storage,
      record,
      snapshot,
      recallTarget,
      result,
      '2026-12-29T08:00:02.000Z',
    );

    const reloaded = await storage.loadRecord(DEMO_EN_DOCUMENT.id, DEMO_EN_DOCUMENT.contentVersion);
    expect(reloaded?.recallResults).toHaveLength(1);
    expect(reloaded?.learningSnapshot?.completedTargetIds).toContain(recallTarget);
  });

  it('replays completion save after recall commit without changing the recall payload', async () => {
    const storage = createMemoryLearnerStorage();
    const record = ensureLearnerRecord(DEMO_EN_DOCUMENT, null);
    await storage.execute({
      kind: 'persist_record',
      operationId: 'op-bootstrap-2',
      instanceGeneration: record.instanceGeneration,
      progressVersion: record.progressVersion,
      record: {
        ...record,
        learningSnapshot: initialLearningSnapshot(DEMO_EN_DOCUMENT, record.progressVersion),
      },
    });

    const loaded = await storage.loadRecord(DEMO_EN_DOCUMENT.id, DEMO_EN_DOCUMENT.contentVersion);
    if (!loaded?.learningSnapshot) {
      throw new Error('setup failed');
    }
    const snapshot = loaded.learningSnapshot;
    const recallTarget = snapshot.plan.orderedTargetIds.find((id) => id.includes('recall-stub'));
    if (!recallTarget) {
      throw new Error('missing recall target');
    }

    const result = {
      roundId: 'round-retry',
      articleId: DEMO_EN_DOCUMENT.id,
      contentVersion: DEMO_EN_DOCUMENT.contentVersion,
      paragraphId: 'p1',
      completedOn: '2026-12-29',
      gradingMode: RecallGradingMode.SelfCheck,
      hintsUsed: false,
      testStartedAtUtc: '2026-12-29T08:00:00.000Z',
      firstActionAtUtc: '2026-12-29T08:00:01.000Z',
      verificationEligible: true,
      scheduleAdjusted: false,
      finalOutcome: RecallFinalOutcome.Independent,
    };

    await commitRecallAndCompleteTarget(
      storage,
      loaded,
      snapshot,
      recallTarget,
      result,
      '2026-12-29T08:00:02.000Z',
    );

    const afterFail = await storage.loadRecord(
      DEMO_EN_DOCUMENT.id,
      DEMO_EN_DOCUMENT.contentVersion,
    );
    if (!afterFail) {
      throw new Error('missing record');
    }
    expect(afterFail.recallResults).toHaveLength(1);

    await commitRecallAndCompleteTarget(
      storage,
      loaded,
      snapshot,
      recallTarget,
      result,
      '2026-12-29T08:00:02.000Z',
    );

    const final = await storage.loadRecord(DEMO_EN_DOCUMENT.id, DEMO_EN_DOCUMENT.contentVersion);
    expect(final?.recallResults).toHaveLength(1);
    expect(final?.learningSnapshot?.completedTargetIds).toContain(recallTarget);
  });
});
