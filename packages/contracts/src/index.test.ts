import { describe, expect, it } from 'vitest';

import { CONTRACTS_VERSION, PracticeMode, type LearnerSaveRecord } from './index.js';

describe('@recitini/contracts', () => {
  it('exposes the first shared schema version', () => {
    expect(CONTRACTS_VERSION).toBe('0.1.1');
  });

  it('allows composing a minimal learner save record', () => {
    const record: LearnerSaveRecord = {
      formatVersion: CONTRACTS_VERSION,
      article: {
        id: 'doc-1',
        contentVersion: 'v1',
        title: 'Test',
        bodyLanguage: 'en',
        bodyText: 'Go.',
        segmentation: { profileId: 'builtin-en', version: '1' },
        paragraphs: [{ id: 'p1', range: { start: 0, end: 3 }, sentenceIds: ['s1'] }],
        sentences: [{ id: 's1', paragraphId: 'p1', range: { start: 0, end: 3 }, tokenIds: ['t1'] }],
        tokens: [
          {
            id: 't1',
            paragraphId: 'p1',
            sentenceId: 's1',
            range: { start: 0, end: 2 },
            text: 'Go',
          },
        ],
      },
      paragraphReviews: [],
      tokenFirstAttempts: [],
      recallResults: [],
      dailySummaries: [],
      mastery: { verifiedPositions: 0, pendingVerificationPositions: 0 },
      coverage: {
        contentVersion: 'v1',
        cursor: 0,
        rulesVersion: 'b2-0',
      },
      exposureEvents: [],
      instanceGeneration: 'gen-1',
      progressVersion: 'pv-1',
    };

    expect(record.coverage.contentVersion).toBe(record.article.contentVersion);
    for (const { range, text } of record.article.tokens) {
      expect(record.article.bodyText.slice(range.start, range.end)).toBe(text);
    }
    expect(PracticeMode.Guided).toBe('guided');
  });
});
