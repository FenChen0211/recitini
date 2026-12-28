import 'fake-indexeddb/auto';

import {
  LearningStage,
  PracticeMode,
  RecallFinalOutcome,
  RecallGradingMode,
  StorageConflictCode,
  createEmptyLearnerRecord,
  type LearnerSaveRecord,
  type LearnerStoragePort,
} from '@recitini/contracts';
import { describe, expect, it } from 'vitest';

import type { LearnerStorageBackend } from './backend.js';
import { LearnerStorageEngine } from './engine.js';
import { createIndexedDbLearnerStorage, createMemoryLearnerStorage } from './index.js';
import { createMemoryStorageBackend } from './memory-backend.js';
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

  it('rejects persist_record when command and record generations differ', async () => {
    const storage = create();
    const initial = createInitialRecord();
    const mismatched = { ...initial, instanceGeneration: 'gen-inside-record' };
    const result = await storage.execute({
      kind: 'persist_record',
      operationId: 'op-gen-mismatch',
      instanceGeneration: initial.instanceGeneration,
      progressVersion: initial.progressVersion,
      record: mismatched,
    });
    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.conflict.code).toBe(StorageConflictCode.PayloadMismatch);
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

  it('serializes concurrent save_draft commands on the same progress version', async () => {
    const storage = create();
    const initial = createInitialRecord();
    const persisted = await storage.execute({
      kind: 'persist_record',
      operationId: 'op-race-base',
      instanceGeneration: initial.instanceGeneration,
      progressVersion: initial.progressVersion,
      record: initial,
    });
    if (!persisted.ok) {
      throw new Error('setup failed');
    }

    const baseVersion = persisted.value.progressVersion;
    const draftA = createStageSixHalfDraftSnapshot(baseVersion);
    const draftB = {
      ...createStageSixHalfDraftSnapshot(baseVersion),
      queuePosition: 6,
    };

    const [first, second] = await Promise.all([
      storage.execute({
        kind: 'save_draft',
        operationId: 'op-race-a',
        instanceGeneration: initial.instanceGeneration,
        progressVersion: baseVersion,
        snapshot: draftA,
      }),
      storage.execute({
        kind: 'save_draft',
        operationId: 'op-race-b',
        instanceGeneration: initial.instanceGeneration,
        progressVersion: baseVersion,
        snapshot: draftB,
      }),
    ]);

    const outcomes = [first, second];
    const successes = outcomes.filter((item) => item.ok);
    const failures = outcomes.filter((item) => !item.ok);
    expect(successes).toHaveLength(1);
    expect(failures).toHaveLength(1);
    expect(failures[0]?.ok).toBe(false);
    expect(failures[0]?.conflict.code).toBe(StorageConflictCode.StaleProgress);

    const reloaded = await storage.loadRecord(FIXTURE_ARTICLE.id, FIXTURE_ARTICLE.contentVersion);
    expect(reloaded?.progressVersion).toBe('pv-2');
  });

  it('deletes every stored content version for the article', async () => {
    const storage = create();
    const articleV1 = { ...FIXTURE_ARTICLE, contentVersion: 'cv-v1' as const };
    const articleV2 = { ...FIXTURE_ARTICLE, contentVersion: 'cv-v2' as const };
    const recordV1 = createEmptyLearnerRecord(articleV1, 'gen-mv', 'pv-0');
    const recordV2 = createEmptyLearnerRecord(articleV2, 'gen-mv', 'pv-0');

    for (const entry of [
      { operationId: 'op-mv-a', record: recordV1 },
      { operationId: 'op-mv-b', record: recordV2 },
    ]) {
      const saved = await storage.execute({
        kind: 'persist_record',
        operationId: entry.operationId,
        instanceGeneration: entry.record.instanceGeneration,
        progressVersion: entry.record.progressVersion,
        record: entry.record,
      });
      if (!saved.ok) {
        throw new Error('setup failed');
      }
    }

    expect(await storage.listArticles()).toHaveLength(2);
    const removed = await storage.deleteArticle(FIXTURE_ARTICLE.id, 'pv-1');
    expect(removed.ok).toBe(true);
    expect(await storage.listArticles()).toHaveLength(0);
    expect(await storage.loadRecord(FIXTURE_ARTICLE.id, 'cv-v1')).toBeNull();
    expect(await storage.loadRecord(FIXTURE_ARTICLE.id, 'cv-v2')).toBeNull();
  });

  it('deletes all content versions when only the canonical record matches progress', async () => {
    const storage = create();
    const articleV1 = { ...FIXTURE_ARTICLE, contentVersion: 'cv-v1' as const };
    const articleV2 = { ...FIXTURE_ARTICLE, contentVersion: 'cv-v2' as const };
    const recordV1 = createEmptyLearnerRecord(articleV1, 'gen-canonical-del', 'pv-0');
    const recordV2 = createEmptyLearnerRecord(articleV2, 'gen-canonical-del', 'pv-0');

    let v2Progress: string | undefined;
    for (const entry of [
      { operationId: 'op-can-a', record: recordV1 },
      { operationId: 'op-can-b', record: recordV2 },
    ]) {
      const saved = await storage.execute({
        kind: 'persist_record',
        operationId: entry.operationId,
        instanceGeneration: entry.record.instanceGeneration,
        progressVersion: entry.record.progressVersion,
        record: entry.record,
      });
      if (!saved.ok) {
        throw new Error('setup failed');
      }
      if (entry.record.article.contentVersion === 'cv-v2') {
        v2Progress = saved.value.progressVersion;
      }
    }
    if (!v2Progress) {
      throw new Error('setup failed');
    }

    const draftOnV2 = await storage.execute({
      kind: 'save_draft',
      operationId: 'op-can-draft',
      instanceGeneration: recordV2.instanceGeneration,
      progressVersion: v2Progress,
      snapshot: {
        ...createStageSixHalfDraftSnapshot(v2Progress),
        contentVersion: 'cv-v2',
      },
    });
    if (!draftOnV2.ok) {
      throw new Error('draft setup failed');
    }

    const removed = await storage.deleteArticle(
      FIXTURE_ARTICLE.id,
      draftOnV2.value.progressVersion,
    );
    expect(removed.ok).toBe(true);
    expect(await storage.listArticles()).toHaveLength(0);
  });

  it('stores focus drafts separately from the guided learning snapshot', async () => {
    const storage = create();
    const initial = createInitialRecord();
    const persisted = await storage.execute({
      kind: 'persist_record',
      operationId: 'op-focus-base',
      instanceGeneration: initial.instanceGeneration,
      progressVersion: initial.progressVersion,
      record: initial,
    });
    if (!persisted.ok) {
      throw new Error('setup failed');
    }

    const guided = createStageSixHalfDraftSnapshot(persisted.value.progressVersion);
    const guidedSave = await storage.execute({
      kind: 'save_draft',
      operationId: 'op-guided',
      instanceGeneration: initial.instanceGeneration,
      progressVersion: persisted.value.progressVersion,
      snapshot: guided,
    });
    if (!guidedSave.ok) {
      throw new Error('guided draft failed');
    }

    const focusSnapshot = {
      ...guided,
      mode: PracticeMode.Focus,
      stage: LearningStage.Cloze,
      progressVersion: guidedSave.value.progressVersion,
      queuePosition: 99,
    };
    const focusSave = await storage.execute({
      kind: 'save_draft',
      operationId: 'op-focus',
      instanceGeneration: initial.instanceGeneration,
      progressVersion: guidedSave.value.progressVersion,
      snapshot: focusSnapshot,
    });
    expect(focusSave.ok).toBe(true);

    const reloaded = await storage.loadRecord(FIXTURE_ARTICLE.id, FIXTURE_ARTICLE.contentVersion);
    expect(reloaded?.learningSnapshot?.queuePosition).toBe(5);
    expect(reloaded?.focusSnapshot?.queuePosition).toBe(99);
    expect(reloaded?.focusSnapshot?.mode).toBe(PracticeMode.Focus);
  });
});

describe('LearnerStorageEngine memory isolation', () => {
  it('does not mutate stored records when callers edit loaded objects', async () => {
    const storage = createMemoryLearnerStorage();
    const initial = createInitialRecord();
    const persisted = await storage.execute({
      kind: 'persist_record',
      operationId: 'op-clone',
      instanceGeneration: initial.instanceGeneration,
      progressVersion: initial.progressVersion,
      record: initial,
    });
    if (!persisted.ok) {
      throw new Error('setup failed');
    }

    const loaded = await storage.loadRecord(FIXTURE_ARTICLE.id, FIXTURE_ARTICLE.contentVersion);
    if (!loaded) {
      throw new Error('load failed');
    }
    Object.assign(loaded.article, { title: 'mutated in place' });

    const reloaded = await storage.loadRecord(FIXTURE_ARTICLE.id, FIXTURE_ARTICLE.contentVersion);
    expect(reloaded?.article.title).toBe(FIXTURE_ARTICLE.title);
  });

  it('rejects concurrent reuse of the same operationId on different articles', async () => {
    const storage = createMemoryLearnerStorage();
    const articleA = createInitialRecord();
    const articleB = createEmptyLearnerRecord(
      { ...FIXTURE_ARTICLE, id: 'article-other', contentVersion: 'cv-other' },
      'gen-other',
      'pv-0',
    );

    const [first, second] = await Promise.all([
      storage.execute({
        kind: 'persist_record',
        operationId: 'op-cross-article',
        instanceGeneration: articleA.instanceGeneration,
        progressVersion: articleA.progressVersion,
        record: articleA,
      }),
      storage.execute({
        kind: 'persist_record',
        operationId: 'op-cross-article',
        instanceGeneration: articleB.instanceGeneration,
        progressVersion: articleB.progressVersion,
        record: articleB,
      }),
    ]);

    const outcomes = [first, second];
    expect(outcomes.filter((item) => item.ok)).toHaveLength(1);
    const rejected = outcomes.find((item) => !item.ok);
    expect(rejected?.conflict.code).toBe(StorageConflictCode.PayloadMismatch);
  });
});

describe('LearnerStorageEngine atomic commit (memory)', () => {
  it('allows retry after a failed atomic commit without stale_progress', async () => {
    let commitAttempts = 0;
    const base = createMemoryStorageBackend();
    const backend: LearnerStorageBackend = {
      ...base,
      async commitAtomic(write) {
        commitAttempts += 1;
        if (commitAttempts === 1) {
          throw new Error('simulated durable write failure');
        }
        await base.commitAtomic(write);
      },
    };
    const storage = new LearnerStorageEngine(backend);
    const initial = createInitialRecord();

    await expect(
      storage.execute({
        kind: 'persist_record',
        operationId: 'op-retry',
        instanceGeneration: initial.instanceGeneration,
        progressVersion: initial.progressVersion,
        record: initial,
      }),
    ).rejects.toThrow('simulated durable write failure');

    const retried = await storage.execute({
      kind: 'persist_record',
      operationId: 'op-retry',
      instanceGeneration: initial.instanceGeneration,
      progressVersion: initial.progressVersion,
      record: initial,
    });
    expect(retried.ok).toBe(true);
    if (!retried.ok) {
      return;
    }
    expect(
      await storage.loadRecord(FIXTURE_ARTICLE.id, FIXTURE_ARTICLE.contentVersion),
    ).not.toBeNull();
  });
});
