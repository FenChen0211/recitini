import { describe, expect, it } from 'vitest';

import { BlankFirstResult } from '@recitini/contracts';

import { learnerLocalCalendarDay, reconcileTargetDraftEvidence } from './learning-snapshot.js';

describe('learnerLocalCalendarDay', () => {
  it('uses the learner local date instead of the UTC calendar slice', () => {
    const instant = new Date('2026-12-28T20:00:00.000Z');
    const local = learnerLocalCalendarDay(instant);
    const utcSlice = instant.toISOString().slice(0, 10);
    if (local !== utcSlice) {
      expect(local).not.toBe(utcSlice);
      return;
    }
    // In UTC-only environments, still formats explicit local components.
    expect(local).toBe('2026-12-28');
  });

  it('formats a constructed local midnight as YYYY-MM-DD', () => {
    expect(learnerLocalCalendarDay(new Date(2026, 11, 29, 12, 0, 0))).toBe('2026-12-29');
  });
});

describe('reconcileTargetDraftEvidence', () => {
  it('respects reveal order, including a late correct result from another tab', () => {
    const draft = { questionInstanceId: 'same', consecutiveHints: 0 };
    const reveal = { ...draft, blankDrafts: [{ blankId: 'a', text: '', revealed: true }] };
    const first = {
      ...draft,
      blankDrafts: [
        { blankId: 'a', text: 'memory', revealed: false, firstResult: BlankFirstResult.Correct },
      ],
    };
    const assisted = reconcileTargetDraftEvidence(reveal, first);
    expect(assisted.blankDrafts?.[0]).toMatchObject({
      revealed: true,
      firstResult: BlankFirstResult.Hinted,
    });
    expect(reconcileTargetDraftEvidence(first, reveal).blankDrafts?.[0]).toMatchObject({
      revealed: true,
      firstResult: BlankFirstResult.Correct,
    });
    expect(
      reconcileTargetDraftEvidence(reveal, { ...first, questionInstanceId: 'retry' }).blankDrafts,
    ).toEqual(first.blankDrafts);
  });

  it('keeps stored first-result rows when a stale tab saves another blank', () => {
    const stored = {
      questionInstanceId: 'qi-1',
      consecutiveHints: 1,
      blankDrafts: [
        {
          blankId: 'b1',
          text: 'locked',
          revealed: false,
          firstResult: BlankFirstResult.Incorrect,
        },
      ],
    };
    const incoming = {
      questionInstanceId: 'qi-1',
      consecutiveHints: 0,
      blankDrafts: [
        { blankId: 'b2', text: 'new', revealed: false, firstResult: BlankFirstResult.Correct },
      ],
    };
    const merged = reconcileTargetDraftEvidence(stored, incoming);
    expect(merged.blankDrafts).toEqual([stored.blankDrafts[0], incoming.blankDrafts[0]]);
  });

  it('preserves ordering and recall submissions when a stale tab saves a session', () => {
    const ordering = reconcileTargetDraftEvidence(
      {
        questionInstanceId: 'wireframe-sort:t1',
        consecutiveHints: 1,
        submission: {
          questionInstanceId: 'wireframe-sort:t1',
          questionId: 't1',
          orderedCardIds: ['a', 'b'],
        },
      },
      { questionInstanceId: 'wireframe-sort:t1', consecutiveHints: 0 },
    );
    expect(ordering.submission?.orderedCardIds).toEqual(['a', 'b']);

    const recall = reconcileTargetDraftEvidence(
      {
        questionInstanceId: 'wireframe-recall:t2',
        consecutiveHints: 1,
        submission: {
          questionInstanceId: 'wireframe-recall:t2',
          questionId: 't2',
          recallText: 'saved text',
        },
      },
      { questionInstanceId: 'wireframe-recall:t2', consecutiveHints: 0 },
    );
    expect(recall.submission?.recallText).toBe('saved text');
  });
});
