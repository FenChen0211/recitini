import { RecallFinalOutcome } from '@recitini/contracts';
import { describe, expect, it } from 'vitest';

import { ALIGNMENT_WIREFRAME_DOCUMENT } from '../features/route/alignment-fixture.js';
import { buildRecallRoundResult, summarizeRecallDiff } from './recall-wireframe.js';

describe('summarizeRecallDiff', () => {
  it('keeps differences independent of interface language and preserves repeated text', () => {
    expect(summarizeRecallDiff('甲段第一句。甲段第二句。甲段第二句。', '乙段。')).toEqual([
      { kind: 'replaced', index: 0, expected: '甲段第一句。', actual: '乙段。' },
      { kind: 'missing', index: 1, expected: '甲段第二句。' },
      { kind: 'missing', index: 2, expected: '甲段第二句。' },
    ]);
    expect(summarizeRecallDiff('Same', 'Same extra')).toEqual([
      { kind: 'extra', index: 1, actual: 'extra' },
    ]);
    expect(summarizeRecallDiff('Same', 'Same')).toEqual([]);
  });
});

describe('buildRecallRoundResult', () => {
  it('marks forgot rounds as not verification eligible when hints were used', () => {
    const result = buildRecallRoundResult({
      roundId: 'round-1',
      article: ALIGNMENT_WIREFRAME_DOCUMENT,
      paragraphId: 'p1',
      localCalendarDay: '2026-12-29',
      startedAtUtc: '2026-12-29T00:00:00.000Z',
      firstActionAtUtc: '2026-12-29T00:00:01.000Z',
      hintsUsed: true,
      finalOutcome: RecallFinalOutcome.Forgot,
    });
    expect(result.verificationEligible).toBe(false);
    expect(result.finalOutcome).toBe(RecallFinalOutcome.Forgot);
  });
});
