import { QuestionType } from '@recitini/contracts';
import { describe, expect, it } from 'vitest';

import { ALIGNMENT_WIREFRAME_DOCUMENT } from '../features/route/alignment-fixture.js';
import { buildWireframeRoute } from '../features/route/wireframe-route.js';
import {
  applyActiveSeconds,
  buildRoundQueue,
  estimatedSecondsForTarget,
  questionTypeForTarget,
  remainingBudgetSeconds,
} from './session-planner.js';

describe('questionTypeForTarget', () => {
  it('classifies wireframe target id suffixes', () => {
    expect(questionTypeForTarget('a:paragraph-order')).toBe(QuestionType.ParagraphOrder);
    expect(questionTypeForTarget('a:sentence-order:p1')).toBe(QuestionType.SentenceOrder);
    expect(questionTypeForTarget('a:cloze-stub:p1')).toBe(QuestionType.Cloze);
    expect(questionTypeForTarget('a:recall-stub:p1')).toBe(QuestionType.FullParagraphRecall);
  });
});

describe('buildRoundQueue', () => {
  const routePlan = buildWireframeRoute(ALIGNMENT_WIREFRAME_DOCUMENT);
  const estimates = [
    { questionType: QuestionType.ParagraphOrder, estimatedSeconds: 30 },
    { questionType: QuestionType.SentenceOrder, estimatedSeconds: 40 },
    { questionType: QuestionType.Cloze, estimatedSeconds: 40 },
    { questionType: QuestionType.FullParagraphRecall, estimatedSeconds: 90 },
  ];

  it('returns all pending targets when the budget is unlimited', () => {
    const round = buildRoundQueue({
      orderedTargetIds: routePlan.orderedTargetIds,
      completedTargetIds: [],
      budget: { budgetSeconds: null, usedSeconds: 0 },
      perTypeEstimates: estimates,
    });
    expect(round.queueTargetIds).toEqual(routePlan.orderedTargetIds);
    expect(round.expectedQuestionCount).toBe(routePlan.orderedTargetIds.length);
  });

  it('takes a contiguous prefix that fits the remaining timed budget', () => {
    const first = routePlan.orderedTargetIds[0];
    if (!first) throw new Error('missing target');
    const firstEstimate = estimatedSecondsForTarget(first, estimates);
    const second = routePlan.orderedTargetIds[1];
    if (!second) throw new Error('missing second');
    const secondEstimate = estimatedSecondsForTarget(second, estimates);
    const budgetSeconds = firstEstimate + secondEstimate - 5;

    const round = buildRoundQueue({
      orderedTargetIds: routePlan.orderedTargetIds,
      completedTargetIds: [],
      budget: { budgetSeconds, usedSeconds: 0 },
      perTypeEstimates: estimates,
    });
    expect(round.queueTargetIds).toEqual([first]);
    expect(round.expectedTotalSeconds).toBe(firstEstimate);
  });

  it('allows only the first question of a round to exceed the budget when flagged', () => {
    const first = routePlan.orderedTargetIds.find((id) => id.includes('recall-stub'));
    if (!first) throw new Error('missing recall');
    const round = buildRoundQueue({
      orderedTargetIds: [first],
      completedTargetIds: [],
      budget: { budgetSeconds: 60, usedSeconds: 0 },
      perTypeEstimates: estimates,
      allowFirstQuestionOverBudget: true,
    });
    expect(round.queueTargetIds).toEqual([first]);
    expect(round.firstQuestionMayExceedBudget).toBe(true);
    expect(round.expectedTotalSeconds).toBe(90);
  });

  it('skips completed targets when building the prefix', () => {
    const [first, second, ...rest] = routePlan.orderedTargetIds;
    if (!first || !second) throw new Error('route too short');
    const round = buildRoundQueue({
      orderedTargetIds: routePlan.orderedTargetIds,
      completedTargetIds: [first],
      budget: { budgetSeconds: null, usedSeconds: 0 },
      perTypeEstimates: estimates,
    });
    expect(round.queueTargetIds[0]).toBe(second);
    expect(round.queueTargetIds).toEqual([second, ...rest]);
  });
});

describe('applyActiveSeconds', () => {
  it('accumulates used seconds for resume math', () => {
    const next = applyActiveSeconds({ budgetSeconds: 300, usedSeconds: 120 }, 45);
    expect(next.usedSeconds).toBe(165);
    expect(remainingBudgetSeconds(next)).toBe(135);
  });
});
