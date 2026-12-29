import type { LearnerStoragePort } from '@recitini/contracts';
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

  it('replays the exact pause command after a lost acknowledgement', async () => {
    const storage = createMemoryLearnerStorage();
    let record = ensureLearnerRecord(DEMO_EN_DOCUMENT, null);
    const snapshot = initialLearningSnapshot(DEMO_EN_DOCUMENT, record.progressVersion);
    const persisted = await storage.execute({
      kind: 'persist_record',
      operationId: 'op-bootstrap-pause-ack',
      instanceGeneration: record.instanceGeneration,
      progressVersion: record.progressVersion,
      record: { ...record, article: DEMO_EN_DOCUMENT, learningSnapshot: snapshot },
    });
    if (!persisted.ok) {
      throw new Error(persisted.conflict.message);
    }
    record = { ...record, progressVersion: persisted.value.progressVersion };

    const charged = {
      ...snapshot,
      plan: { ...snapshot.plan, budget: { budgetSeconds: 300, usedSeconds: 60 } },
    };
    const saver = createPauseSave(record, charged, new Date().toISOString());
    let loseAck = true;
    const flaky: LearnerStoragePort = {
      listArticles: () => storage.listArticles(),
      loadRecord: (articleId, contentVersion) => storage.loadRecord(articleId, contentVersion),
      deleteArticle: (articleId, progressVersion) =>
        storage.deleteArticle(articleId, progressVersion),
      execute: async (command) => {
        const result = await storage.execute(command);
        if (loseAck) {
          loseAck = false;
          throw new Error('lost acknowledgement');
        }
        return result;
      },
    };

    await expect(saver(flaky)).rejects.toThrow('lost acknowledgement');
    await saver(flaky);

    const finalRecord = await storage.loadRecord(
      DEMO_EN_DOCUMENT.id,
      DEMO_EN_DOCUMENT.contentVersion,
    );
    expect(finalRecord?.learningSnapshot?.pausedAtUtc).toBeTruthy();
    expect(finalRecord?.learningSnapshot?.plan.budget.usedSeconds).toBe(60);
  });

  it('does not overwrite a newer untouched draft from another tab when saving', async () => {
    const storage = createMemoryLearnerStorage();
    let record = ensureLearnerRecord(DEMO_EN_DOCUMENT, null);
    const snapshot = initialLearningSnapshot(DEMO_EN_DOCUMENT, record.progressVersion);
    const firstTarget = snapshot.plan.orderedTargetIds.find((id) => id.endsWith(':recall-stub:p1'));
    const secondTarget = snapshot.plan.orderedTargetIds.find((id) =>
      id.endsWith(':recall-stub:p2'),
    );
    if (!firstTarget || !secondTarget) {
      throw new Error('missing targets');
    }
    const persisted = await storage.execute({
      kind: 'persist_record',
      operationId: 'op-bootstrap-draft-merge',
      instanceGeneration: record.instanceGeneration,
      progressVersion: record.progressVersion,
      record: { ...record, article: DEMO_EN_DOCUMENT, learningSnapshot: snapshot },
    });
    if (!persisted.ok) {
      throw new Error(persisted.conflict.message);
    }
    record = { ...record, progressVersion: persisted.value.progressVersion };

    const originalDraft = {
      questionInstanceId: `wireframe-recall:${firstTarget}`,
      consecutiveHints: 1,
      submission: {
        questionInstanceId: `wireframe-recall:${firstTarget}`,
        questionId: firstTarget,
        recallText: 'old answer',
      },
    };
    const retryId = 'cloze-retry-1';
    const oldRetry = {
      questionInstanceId: retryId,
      consecutiveHints: 0,
      blankDrafts: [{ blankId: 'b1', text: 'old', revealed: false }],
    };
    await storage.execute({
      kind: 'save_draft',
      operationId: 'op-seed-existing-draft',
      instanceGeneration: record.instanceGeneration,
      progressVersion: record.progressVersion,
      snapshot: {
        ...snapshot,
        progressVersion: record.progressVersion,
        targetDrafts: { [firstTarget]: originalDraft },
        clozeRetries: { [retryId]: oldRetry },
      },
    });
    const staleCaller = await storage.loadRecord(
      DEMO_EN_DOCUMENT.id,
      DEMO_EN_DOCUMENT.contentVersion,
    );
    if (!staleCaller?.learningSnapshot) {
      throw new Error('missing stale caller record');
    }

    await storage.execute({
      kind: 'save_draft',
      operationId: 'op-other-tab-draft',
      instanceGeneration: staleCaller.instanceGeneration,
      progressVersion: staleCaller.progressVersion,
      snapshot: {
        ...staleCaller.learningSnapshot,
        progressVersion: staleCaller.progressVersion,
        clozeRetries: {
          [retryId]: {
            ...oldRetry,
            blankDrafts: [{ blankId: 'b1', text: 'new', revealed: false }],
          },
        },
        targetDrafts: {
          ...staleCaller.learningSnapshot.targetDrafts,
          [firstTarget]: {
            ...originalDraft,
            submission: {
              ...originalDraft.submission,
              recallText: 'new answer from other tab',
            },
          },
        },
      },
    });

    await createPauseSave(
      staleCaller,
      {
        ...updateSnapshotTarget(staleCaller.learningSnapshot, secondTarget),
        targetDrafts: {
          ...staleCaller.learningSnapshot.targetDrafts,
          [secondTarget]: {
            questionInstanceId: 'p2',
            consecutiveHints: 0,
            submission: {
              questionInstanceId: 'p2',
              questionId: secondTarget,
              recallText: 'my edit',
            },
          },
        },
      },
      new Date().toISOString(),
    )(storage);

    const finalRecord = await storage.loadRecord(
      DEMO_EN_DOCUMENT.id,
      DEMO_EN_DOCUMENT.contentVersion,
    );
    expect(finalRecord?.learningSnapshot?.clozeRetries?.[retryId]?.blankDrafts?.[0]?.text).toBe(
      'new',
    );
    expect(finalRecord?.learningSnapshot?.targetDrafts[secondTarget]?.submission?.recallText).toBe(
      'my edit',
    );
    expect(finalRecord?.learningSnapshot?.targetDrafts[firstTarget]?.submission?.recallText).toBe(
      'new answer from other tab',
    );
  });
});
