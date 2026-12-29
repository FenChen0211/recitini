import { describe, expect, it } from 'vitest';
import { B2_CLOZE_RULES_VERSION, B3_REVIEW_RULES_VERSION, LEITNER_INTERVAL_DAYS } from './index.js';
import {
  B2_MAIN_SAMPLE_FIXTURE,
  B2_SPOT_CHECK_FIXTURES as spot,
  B3_ACCEPTANCE_FIXTURES as cases,
  B3_STORAGE_FIXTURES,
} from './fixtures/index.js';

describe('engine handoff', () => {
  it('pins the rules independently from learner storage', () => {
    expect(B2_CLOZE_RULES_VERSION).toBe('b2-0');
    expect(B3_REVIEW_RULES_VERSION).toBe('b3-0');
    expect(LEITNER_INTERVAL_DAYS).toEqual([1, 3, 7, 14, 30]);
  });
  it('isolates the strict roll threshold from protection and repetition', () => {
    const low = spot.roll009TriggersA.request;
    expect(spot.roll010KeepsBC.request).toEqual({
      ...low,
      deterministicTest: { ...low.deterministicTest, spotCheckRoll: 0.1 },
    });
    expect(low.deterministicTest?.spotCheckRoll).toBe(0.09);
    expect(low.recentQuestionTargetSets).toEqual([]);
    expect(B2_MAIN_SAMPLE_FIXTURE.request.recentQuestionTargetSets).toHaveLength(2);
    for (const sample of [B2_MAIN_SAMPLE_FIXTURE, ...Object.values(spot)]) {
      const triggered = sample === spot.roll009TriggersA;
      expect(sample.expected.spotCheckApplied).toBe(triggered);
      expect(sample.expected.selectedTargets.map((t) => t.targetId)).toEqual([
        triggered ? 'fixture-cloze:tok-a' : 'fixture-cloze:tok-b',
        'fixture-cloze:tok-c',
      ]);
      expect(sample.expected.blankCountActual).toBe(2);
    }
  });
  it('keeps feedback consistent with the schedule and prevents accidental round reuse', () => {
    const rows = Object.values(cases);
    expect(new Set(rows.map((row) => row.request.recallResult.roundId)).size).toBe(rows.length);
    for (const { request, expected } of rows) {
      const { tier, dueOn } = expected.feedback;
      expect(expected.review).toMatchObject({ tier, dueOn });
      if (!expected.rescheduled) expect(request.previousReview).toMatchObject({ tier, dueOn });
      expect(request.recallResult.testStartedAtUtc < request.settledAtUtc).toBe(true);
    }
    expect(cases.sameDayIndependentAfterHints.expected.feedback).toMatchObject({
      weakSegment: false,
      dueOn: '2026-03-04',
    });
    expect(cases.justRead.expected.feedback).toMatchObject({
      weakSegment: true,
      dueOn: '2026-03-01',
    });
    expect(cases.recovered.expected.feedback.tier).toBe(3);
    expect(cases.overdueAtCap.expected.feedback.dueOn).toBe('2026-03-31');
    const { requests } = B3_STORAGE_FIXTURES.networkRetryIdempotent;
    expect(requests).toEqual([
      cases.sameDayIndependentAfterHints.request,
      cases.sameDayIndependentAfterHints.request,
    ]);
  });
});
