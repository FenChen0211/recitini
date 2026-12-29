import { QuestionType } from '@recitini/contracts';
import { describe, expect, it } from 'vitest';

import { initialLearningSnapshot } from '../features/route/learning-snapshot.js';
import { ALIGNMENT_WIREFRAME_DOCUMENT } from '../features/route/alignment-fixture.js';
import {
  beginTimedRound,
  formatRemainingClock,
  resolveContinueTargetId,
  restartTimedRound,
  sessionRoundView,
} from './session-round.js';

describe('sessionRoundView', () => {
  const estimates = [
    { questionType: QuestionType.ParagraphOrder, estimatedSeconds: 30 },
    { questionType: QuestionType.SentenceOrder, estimatedSeconds: 40 },
    { questionType: QuestionType.Cloze, estimatedSeconds: 40 },
    { questionType: QuestionType.FullParagraphRecall, estimatedSeconds: 90 },
  ];

  it('ends a timed round when the budget cannot fit another target', () => {
    const base = initialLearningSnapshot(ALIGNMENT_WIREFRAME_DOCUMENT, 'pv-test');
    const started = beginTimedRound(
      {
        ...base,
        plan: { ...base.plan, perTypeEstimates: estimates },
      },
      300,
    );
    const view = sessionRoundView(started);
    expect(view.timedSession).toBe(true);
    expect(view.roundQuestionCount).toBeGreaterThan(0);
  });

  it('formats fractional seconds as whole-clock values', () => {
    expect(formatRemainingClock(298.8770000000001)).toBe('4:58');
  });

  it('reuses the last preset when starting another round', () => {
    const base = initialLearningSnapshot(ALIGNMENT_WIREFRAME_DOCUMENT, 'pv-test');
    const timed = beginTimedRound(base, 600);
    const again = restartTimedRound({
      ...timed,
      plan: {
        ...timed.plan,
        budget: { budgetSeconds: 600, usedSeconds: 600 },
      },
    });
    expect(again.plan.budget.budgetSeconds).toBe(600);
    expect(again.plan.budget.usedSeconds).toBe(0);
    expect(again.plan.firstQuestionMayExceedBudget).toBe(false);
  });

  it('resumes a paused question even when it falls outside the forecast queue', () => {
    const base = initialLearningSnapshot(ALIGNMENT_WIREFRAME_DOCUMENT, 'pv-test');
    const timed = beginTimedRound(
      {
        ...base,
        plan: { ...base.plan, perTypeEstimates: estimates },
      },
      30,
    );
    const view = sessionRoundView(timed);
    const outside = timed.plan.orderedTargetIds.find((id) => !view.roundQueue.includes(id));
    if (!outside) {
      throw new Error('expected an outside-queue target');
    }
    const paused = {
      ...timed,
      currentTargetId: outside,
      pausedAtUtc: '2026-12-29T10:00:00.000Z',
    };
    expect(resolveContinueTargetId(paused)).toBe(outside);
  });
});
