import 'fake-indexeddb/auto';

import {
  RecallFinalOutcome,
  RecallGradingMode,
  StorageConflictCode,
  createEmptyLearnerRecord,
  type LearnerSaveRecord,
  type LearnerStoragePort,
} from '@recitini/contracts';
import { describe, expect, it } from 'vitest';

import { createIndexedDbLearnerStorage, createMemoryLearnerStorage } from './index.js';
import {
  FIXTURE_ARTICLE,
  createInitialRecord,
  createStageSixHalfDraftSnapshot,
} from './test-fixtures.js';

const adapters: { name: string; create: () => LearnerStoragePort; isolatedDb?: string }[] = [
  { name: 'memory', create: createMemoryLearnerStorage },
  {
    name: 'indexeddb',
    create: () => createIndexedDbLearnerStorage(`recitini-test-${crypto.randomUUID()}`),
  },
];

describe.each(adapters)('LearnerStoragePort ($name)', ({ create }) => {
  it('persists an article and restores a stage-six half-filled draft', async () => {
    const storage = create();
    const initial = createInitialRecord();

    const persisted = await storage.execute({
      kind: 'persist_record',
      operationId: 'op-persist-1',
      instanceGeneration: initial.instanceGeneration,
      progressVersion: initial.progressVersion,
      record: initial,
    });
    expect(persisted.ok).toBe(true);
    if (!persisted.ok) {
      return;
    }

    const draft = createStageSixHalfDraftSnapshot(persisted.value.progressVersion);
    const savedDraft = await storage.execute({
      kind: 'save_draft',
      operationId: 'op-draft-1',
      instanceGeneration: initial.instanceGeneration,
      progressVersion: persisted.value.progressVersion,
      snapshot: draft,
    });
    expect(savedDraft.ok).toBe(true);

    const reloaded = await storage.loadRecord(FIXTURE_ARTICLE.id, FIXTURE_ARTICLE.contentVersion);
    expect(reloaded?.learningSnapshot?.queuePosition).toBe(5);
    expect(reloaded?.learningSnapshot?.currentTargetId).toBe('target-cloze-step-6');
    expect(reloaded?.learningSnapshot?.targetDrafts['target-cloze-step-6']?.blankDrafts).toEqual([
      { blankId: 'b1', text: '答案', revealed: false, firstResult: 'correct' },
      { blankId: 'b2', text: '半', revealed: false },
    ]);
  });

  it('deduplicates operations by operationId', async () => {
    const storage = create();
    const initial = createInitialRecord();

    const first = await storage.execute({
      kind: 'persist_record',
      operationId: 'op-same',
      instanceGeneration: initial.instanceGeneration,
      progressVersion: initial.progressVersion,
      record: initial,
    });
    const second = await storage.execute({
      kind: 'persist_record',
      operationId: 'op-same',
      instanceGeneration: initial.instanceGeneration,
      progressVersion: initial.progressVersion,
      record: initial,
    });
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) {
      return;
    }
    expect(second.value).toEqual(first.value);
  });

  it('rejects save_draft before the article exists', async () => {
    const storage = create();
    const result = await storage.execute({
      kind: 'save_draft',
      operationId: 'op-draft-early',
      instanceGeneration: 'gen-x',
      progressVersion: 'pv-0',
      snapshot: createStageSixHalfDraftSnapshot('pv-0'),
    });
    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.conflict.code).toBe(StorageConflictCode.ArticleNotFound);
  });

  it('appends recall results without touching paragraph reviews', async () => {
    const storage = create();
    const initial = createInitialRecord();
    const persisted = await storage.execute({
      kind: 'persist_record',
      operationId: 'op-base',
      instanceGeneration: initial.instanceGeneration,
      progressVersion: initial.progressVersion,
      record: initial,
    });
    if (!persisted.ok) {
      throw new Error('setup failed');
    }

    const recall = await storage.execute({
      kind: 'commit_recall',
      operationId: 'op-recall-1',
      instanceGeneration: initial.instanceGeneration,
      progressVersion: persisted.value.progressVersion,
      roundId: 'round-1',
      result: {
        roundId: 'round-1',
        articleId: FIXTURE_ARTICLE.id,
        contentVersion: FIXTURE_ARTICLE.contentVersion,
        paragraphId: 'p2',
        completedOn: '2026-12-28',
        gradingMode: RecallGradingMode.Auto,
        hintsUsed: false,
        testStartedAtUtc: '2026-12-28T10:00:00.000Z',
        verificationEligible: true,
        scheduleAdjusted: false,
        finalOutcome: RecallFinalOutcome.Independent,
      },
    });
    expect(recall.ok).toBe(true);

    const reloaded = await storage.loadRecord(FIXTURE_ARTICLE.id, FIXTURE_ARTICLE.contentVersion);
    expect(reloaded?.recallResults).toHaveLength(1);
    expect(reloaded?.paragraphReviews).toHaveLength(0);
  });

  it('lists and deletes articles', async () => {
    const storage = create();
    const record = createEmptyLearnerRecord(
      FIXTURE_ARTICLE,
      'gen-del',
      'pv-0',
    ) satisfies LearnerSaveRecord;
    const saved = await storage.execute({
      kind: 'persist_record',
      operationId: 'op-del',
      instanceGeneration: record.instanceGeneration,
      progressVersion: record.progressVersion,
      record,
    });
    if (!saved.ok) {
      throw new Error('setup failed');
    }

    expect(await storage.listArticles()).toHaveLength(1);
    const removed = await storage.deleteArticle(FIXTURE_ARTICLE.id, saved.value.progressVersion);
    expect(removed.ok).toBe(true);
    expect(await storage.listArticles()).toHaveLength(0);
  });
});
