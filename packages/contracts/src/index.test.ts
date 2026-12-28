import { describe, expect, it } from 'vitest';

import {
  ALIGNMENT_EXPECTED_ROUTE_TARGETS,
  ALIGNMENT_SAMPLE,
  CONTRACTS_VERSION,
  PracticeMode,
  type LearnerSaveRecord,
} from './index.js';

describe('@recitini/contracts', () => {
  it('exposes the first shared schema version', () => {
    expect(CONTRACTS_VERSION).toBe('0.1.0');
  });

  it('keeps alignment sample paragraph and sentence counts', () => {
    expect(ALIGNMENT_SAMPLE.paragraphs).toHaveLength(3);
    expect(ALIGNMENT_SAMPLE.sentences).toHaveLength(6);
    const sentenceParagraphs = new Set(ALIGNMENT_SAMPLE.sentences.map((s) => s.paragraphId));
    expect(sentenceParagraphs.size).toBe(3);
  });

  it('documents the ten-step route target ids for guided mode', () => {
    expect(ALIGNMENT_EXPECTED_ROUTE_TARGETS).toHaveLength(10);
  });

  it('allows composing a minimal learner save record', () => {
    const record: LearnerSaveRecord = {
      formatVersion: CONTRACTS_VERSION,
      article: ALIGNMENT_SAMPLE,
      paragraphReviews: [],
      tokenFirstAttempts: [],
      dailySummaries: [],
      mastery: { verifiedPositions: 0, pendingVerificationPositions: 0 },
      coverage: {
        contentVersion: ALIGNMENT_SAMPLE.contentVersion,
        cursor: 0,
        rulesVersion: 'b2-0',
      },
      exposureEvents: [],
      instanceGeneration: 'gen-1',
      progressVersion: 'pv-1',
    };

    expect(record.article.id).toBe(ALIGNMENT_SAMPLE.id);
    expect(PracticeMode.Guided).toBe('guided');
  });
});
