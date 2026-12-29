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

  it('does not charge active time twice when completion save is retried', async () => {
    const storage = createMemoryLearnerStorage();
    const record = ensureLearnerRecord(DEMO_EN_DOCUMENT, null);
    const snapshot = {
      ...initialLearningSnapshot(DEMO_EN_DOCUMENT, record.progressVersion),
      plan: {
        ...initialLearningSnapshot(DEMO_EN_DOCUMENT, record.progressVersion).plan,
        budget: { budgetSeconds: 300, usedSeconds: 0 },
      },
    };
    await storage.execute({
      kind: 'persist_record',
      operationId: 'op-bootstrap-active',
      instanceGeneration: record.instanceGeneration,
      progressVersion: record.progressVersion,
      record: { ...record, learningSnapshot: snapshot },
    });

    const loaded = await storage.loadRecord(DEMO_EN_DOCUMENT.id, DEMO_EN_DOCUMENT.contentVersion);
    if (!loaded?.learningSnapshot) {
      throw new Error('setup failed');
    }
    const recallTarget = loaded.learningSnapshot.plan.orderedTargetIds.find((id) =>
      id.includes('recall-stub'),
    );
    if (!recallTarget) {
      throw new Error('missing recall target');
    }

    const result = {
      roundId: 'round-active-retry',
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
      loaded.learningSnapshot,
      recallTarget,
      result,
      '2026-12-29T08:00:02.000Z',
      45,
    );
    await commitRecallAndCompleteTarget(
      storage,
      loaded,
      loaded.learningSnapshot,
      recallTarget,
      result,
      '2026-12-29T08:00:02.000Z',
      45,
    );

    const final = await storage.loadRecord(DEMO_EN_DOCUMENT.id, DEMO_EN_DOCUMENT.contentVersion);
    expect(final?.learningSnapshot?.plan.budget.usedSeconds).toBe(45);
    if (!final?.learningSnapshot) throw new Error('missing completed snapshot');
    const fresh = { ...result, roundId: 'fresh-retry' };
    for (let i = 0; i < 2; i++) {
      await commitRecallAndCompleteTarget(
        storage,
        final,
        final.learningSnapshot,
        recallTarget,
        fresh,
        '2026-12-29T08:01:02.000Z',
        60,
      );
    }
    const retried = await storage.loadRecord(DEMO_EN_DOCUMENT.id, DEMO_EN_DOCUMENT.contentVersion);
    expect(retried?.learningSnapshot?.plan.budget.usedSeconds).toBe(105);
    expect(retried?.recallResults).toHaveLength(2);
    expect(retried?.learningSnapshot?.completedTargetIds).toEqual([recallTarget]);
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

  it('retries commit_recall with the latest progress version after a concurrent save', async () => {
    const storage = createMemoryLearnerStorage();
    let record = ensureLearnerRecord(DEMO_EN_DOCUMENT, null);
    const snapshot = initialLearningSnapshot(DEMO_EN_DOCUMENT, record.progressVersion);
    const persisted = await storage.execute({
      kind: 'persist_record',
      operationId: 'op-bootstrap-3',
      instanceGeneration: record.instanceGeneration,
      progressVersion: record.progressVersion,
      record: { ...record, learningSnapshot: snapshot },
    });
    if (!persisted.ok) {
      throw new Error('setup failed');
    }
    record = { ...record, progressVersion: persisted.value.progressVersion };

    const paragraphTarget = snapshot.plan.orderedTargetIds[0];
    if (!paragraphTarget) {
      throw new Error('missing paragraph target');
    }
    const bumped = await storage.execute({
      kind: 'save_draft',
      operationId: 'op-other-tab',
      instanceGeneration: record.instanceGeneration,
      progressVersion: record.progressVersion,
      snapshot: {
        ...snapshot,
        progressVersion: record.progressVersion,
        completedTargetIds: [paragraphTarget],
        currentTargetId: paragraphTarget,
      },
    });
    if (!bumped.ok) {
      throw new Error('setup save failed');
    }

    const recallTarget = snapshot.plan.orderedTargetIds.find((id) => id.includes('recall-stub'));
    if (!recallTarget) {
      throw new Error('missing recall target');
    }
    const result = {
      roundId: 'round-stale',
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

    const final = await storage.loadRecord(DEMO_EN_DOCUMENT.id, DEMO_EN_DOCUMENT.contentVersion);
    expect(final?.recallResults).toHaveLength(1);
    expect(final?.learningSnapshot?.completedTargetIds).toEqual([paragraphTarget, recallTarget]);
    // Lost acknowledgement after rebasing on the other tab's completion.
    await commitRecallAndCompleteTarget(
      storage,
      record,
      snapshot,
      recallTarget,
      result,
      '2026-12-29T08:00:02.000Z',
    );
    expect(await storage.loadRecord(DEMO_EN_DOCUMENT.id, DEMO_EN_DOCUMENT.contentVersion)).toEqual(
      final,
    );
  });
});
