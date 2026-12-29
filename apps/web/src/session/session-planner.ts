import {
  QuestionType,
  type PerQuestionTypeEstimate,
  type PracticePlan,
  type SessionBudget,
  type SessionSnapshot,
  type TargetId,
} from '@recitini/contracts';

/** Preset round budgets from DEVELOPMENT_PLAN (seconds). `null` = unlimited elsewhere via SessionBudget. */
export const BUDGET_PRESET_SECONDS = [180, 300, 600, 900] as const;

export type BudgetPresetSeconds = (typeof BUDGET_PRESET_SECONDS)[number];

export const DEFAULT_QUESTION_ESTIMATE_SECONDS: Readonly<Record<QuestionType, number>> = {
  [QuestionType.ParagraphOrder]: 30,
  [QuestionType.SentenceOrder]: 40,
  [QuestionType.Cloze]: 40,
  [QuestionType.ProgressiveReveal]: 90,
  [QuestionType.FullParagraphRecall]: 90,
};

export interface SessionRoundPlan {
  readonly queueTargetIds: readonly TargetId[];
  readonly expectedQuestionCount: number;
  readonly expectedTotalSeconds: number;
  readonly firstQuestionMayExceedBudget: boolean;
}

export interface BuildRoundQueueInput {
  readonly orderedTargetIds: readonly TargetId[];
  readonly completedTargetIds: readonly TargetId[];
  readonly budget: SessionBudget;
  readonly perTypeEstimates: readonly PerQuestionTypeEstimate[];
  /** True only for the first planned question of a new timed round. */
  readonly allowFirstQuestionOverBudget?: boolean;
}

/** Map wireframe target IDs to planner question types (until B2 attaches richer metadata). */
export function questionTypeForTarget(targetId: TargetId): QuestionType {
  if (targetId.endsWith(':paragraph-order')) {
    return QuestionType.ParagraphOrder;
  }
  if (targetId.includes(':sentence-order:')) {
    return QuestionType.SentenceOrder;
  }
  if (targetId.includes(':cloze-stub:')) {
    return QuestionType.Cloze;
  }
  if (targetId.includes(':recall-stub:')) {
    return QuestionType.FullParagraphRecall;
  }
  return QuestionType.Cloze;
}

export function estimateMap(
  perTypeEstimates: readonly PerQuestionTypeEstimate[],
): Readonly<Partial<Record<QuestionType, number>>> {
  const map: Partial<Record<QuestionType, number>> = {
    ...DEFAULT_QUESTION_ESTIMATE_SECONDS,
  };
  for (const row of perTypeEstimates) {
    map[row.questionType] = row.estimatedSeconds;
  }
  return map;
}

export function estimatedSecondsForTarget(
  targetId: TargetId,
  perTypeEstimates: readonly PerQuestionTypeEstimate[],
): number {
  const type = questionTypeForTarget(targetId);
  const map = estimateMap(perTypeEstimates);
  return map[type] ?? DEFAULT_QUESTION_ESTIMATE_SECONDS[type];
}

export function remainingBudgetSeconds(budget: SessionBudget): number | null {
  if (budget.budgetSeconds === null) {
    return null;
  }
  return Math.max(0, budget.budgetSeconds - budget.usedSeconds);
}

/** Pure prefix selection: fixed route order, stop when the next unit does not fit the remaining budget. */
export function buildRoundQueue(input: BuildRoundQueueInput): SessionRoundPlan {
  const completed = new Set(input.completedTargetIds);
  const pending = input.orderedTargetIds.filter((id) => !completed.has(id));

  if (input.budget.budgetSeconds === null) {
    const expectedTotalSeconds = pending.reduce(
      (sum, id) => sum + estimatedSecondsForTarget(id, input.perTypeEstimates),
      0,
    );
    return {
      queueTargetIds: pending,
      expectedQuestionCount: pending.length,
      expectedTotalSeconds,
      firstQuestionMayExceedBudget: false,
    };
  }

  const remaining = remainingBudgetSeconds(input.budget) ?? 0;
  const queue: TargetId[] = [];
  let expectedTotalSeconds = 0;
  let firstQuestionMayExceedBudget = false;
  let isFirst = input.allowFirstQuestionOverBudget === true;

  for (const targetId of pending) {
    const estimate = estimatedSecondsForTarget(targetId, input.perTypeEstimates);
    if (queue.length === 0 && isFirst && estimate > remaining) {
      queue.push(targetId);
      expectedTotalSeconds += estimate;
      firstQuestionMayExceedBudget = true;
      isFirst = false;
      break;
    }
    isFirst = false;
    if (expectedTotalSeconds + estimate > remaining) {
      break;
    }
    queue.push(targetId);
    expectedTotalSeconds += estimate;
  }

  return {
    queueTargetIds: queue,
    expectedQuestionCount: queue.length,
    expectedTotalSeconds,
    firstQuestionMayExceedBudget,
  };
}

export function applyActiveSeconds(budget: SessionBudget, seconds: number): SessionBudget {
  if (seconds <= 0) {
    return budget;
  }
  return {
    ...budget,
    usedSeconds: budget.usedSeconds + seconds,
  };
}

export function withBudgetPreset(plan: PracticePlan, budgetSeconds: number | null): PracticePlan {
  return {
    ...plan,
    budget: {
      budgetSeconds,
      usedSeconds: plan.budget.usedSeconds,
    },
    firstQuestionMayExceedBudget: budgetSeconds !== null,
    expectedQuestionCount: plan.orderedTargetIds.length,
    expectedTotalSeconds: plan.expectedTotalSeconds,
  };
}

export function attachRoundForecast(
  plan: PracticePlan,
  completedTargetIds: readonly TargetId[],
): PracticePlan {
  const round = buildRoundQueue({
    orderedTargetIds: plan.orderedTargetIds,
    completedTargetIds,
    budget: plan.budget,
    perTypeEstimates: plan.perTypeEstimates,
    allowFirstQuestionOverBudget: plan.firstQuestionMayExceedBudget,
  });
  return {
    ...plan,
    expectedQuestionCount: round.expectedQuestionCount,
    expectedTotalSeconds: round.expectedTotalSeconds,
    firstQuestionMayExceedBudget: round.firstQuestionMayExceedBudget,
  };
}

export function markPaused(snapshot: SessionSnapshot, pausedAtUtc: string): SessionSnapshot {
  return {
    ...snapshot,
    pausedAtUtc,
  };
}

export function clearPaused(snapshot: SessionSnapshot): SessionSnapshot {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- omit optional pause marker
  const { pausedAtUtc, ...rest } = snapshot;
  return rest;
}

export function isPaused(snapshot: SessionSnapshot): boolean {
  return snapshot.pausedAtUtc !== undefined;
}
