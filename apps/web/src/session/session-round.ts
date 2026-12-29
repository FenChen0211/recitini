import type { SessionBudget, SessionSnapshot, TargetId } from '@recitini/contracts';

import { firstIncompleteTargetId } from '../features/route/route-progress.js';
import {
  applyActiveSeconds,
  attachRoundForecast,
  buildRoundQueue,
  remainingBudgetSeconds,
  withBudgetPreset,
} from './session-planner.js';

export interface SessionRoundView {
  readonly budget: SessionBudget;
  readonly remainingSeconds: number | null;
  readonly roundQueue: readonly TargetId[];
  readonly roundQuestionCount: number;
  readonly articleComplete: boolean;
  /** True when a timed round has no queued targets left while the article still has steps pending. */
  readonly roundEnded: boolean;
  readonly timedSession: boolean;
  readonly paused: boolean;
}

function planShape(snapshot: SessionSnapshot) {
  return {
    steps: [],
    route: snapshot.plan.route,
    orderedTargetIds: snapshot.plan.orderedTargetIds,
  };
}

export function sessionRoundView(snapshot: SessionSnapshot): SessionRoundView {
  const plan = planShape(snapshot);
  const articleComplete = firstIncompleteTargetId(plan, snapshot.completedTargetIds) === undefined;
  const round = buildRoundQueue({
    orderedTargetIds: snapshot.plan.orderedTargetIds,
    completedTargetIds: snapshot.completedTargetIds,
    budget: snapshot.plan.budget,
    perTypeEstimates: snapshot.plan.perTypeEstimates,
    allowFirstQuestionOverBudget: snapshot.plan.firstQuestionMayExceedBudget,
  });
  const timedSession = snapshot.plan.budget.budgetSeconds !== null;
  const roundEnded = timedSession && !articleComplete && round.queueTargetIds.length === 0;
  return {
    budget: snapshot.plan.budget,
    remainingSeconds: remainingBudgetSeconds(snapshot.plan.budget),
    roundQueue: round.queueTargetIds,
    roundQuestionCount: round.expectedQuestionCount,
    articleComplete,
    roundEnded,
    timedSession,
    paused: snapshot.pausedAtUtc !== undefined,
  };
}

export function resolveContinueTargetId(snapshot: SessionSnapshot): TargetId {
  const view = sessionRoundView(snapshot);
  if (snapshot.unfinishedRetries?.[snapshot.currentTargetId] !== undefined)
    return snapshot.currentTargetId;
  if (view.paused && !snapshot.completedTargetIds.includes(snapshot.currentTargetId)) {
    return snapshot.currentTargetId;
  }
  if (view.roundQueue.includes(snapshot.currentTargetId)) {
    return snapshot.currentTargetId;
  }
  const inRound = view.roundQueue[0];
  if (inRound) {
    return inRound;
  }
  return (
    firstIncompleteTargetId(planShape(snapshot), snapshot.completedTargetIds) ??
    snapshot.currentTargetId
  );
}

export function applyQuestionDuration(
  snapshot: SessionSnapshot,
  activeSeconds: number,
): SessionSnapshot {
  const rounded = Math.max(0, Math.round(activeSeconds));
  const budget = applyActiveSeconds(snapshot.plan.budget, rounded);
  const plan = attachRoundForecast(
    {
      ...snapshot.plan,
      budget,
      firstQuestionMayExceedBudget: false,
    },
    snapshot.completedTargetIds,
  );
  return { ...snapshot, plan };
}

export function beginTimedRound(snapshot: SessionSnapshot, budgetSeconds: number): SessionSnapshot {
  const plan = attachRoundForecast(
    withBudgetPreset(
      {
        ...snapshot.plan,
        budget: { budgetSeconds, usedSeconds: 0 },
        firstQuestionMayExceedBudget: true,
      },
      budgetSeconds,
    ),
    snapshot.completedTargetIds,
  );
  const view = sessionRoundView({ ...snapshot, plan });
  const next =
    view.roundQueue[0] ??
    firstIncompleteTargetId(planShape({ ...snapshot, plan }), snapshot.completedTargetIds) ??
    snapshot.currentTargetId;
  return {
    ...snapshot,
    plan,
    currentTargetId: next,
    queuePosition: snapshot.plan.orderedTargetIds.indexOf(next),
  };
}

export function beginUnlimitedRound(snapshot: SessionSnapshot): SessionSnapshot {
  const next =
    firstIncompleteTargetId(planShape(snapshot), snapshot.completedTargetIds) ??
    snapshot.currentTargetId;
  const queuePosition = snapshot.plan.orderedTargetIds.indexOf(next);
  if (
    snapshot.plan.budget.budgetSeconds === null &&
    snapshot.plan.budget.usedSeconds === 0 &&
    snapshot.pausedAtUtc === undefined &&
    snapshot.currentTargetId === next &&
    snapshot.queuePosition === queuePosition
  ) {
    return snapshot;
  }
  const plan = attachRoundForecast(
    {
      ...snapshot.plan,
      budget: { budgetSeconds: null, usedSeconds: 0 },
      firstQuestionMayExceedBudget: false,
    },
    snapshot.completedTargetIds,
  );
  return {
    ...snapshot,
    plan,
    currentTargetId: next,
    queuePosition,
  };
}

/** Start another timed round, reusing the last preset from the plan. */
export function restartTimedRound(snapshot: SessionSnapshot): SessionSnapshot {
  const budgetSeconds = snapshot.plan.budget.budgetSeconds;
  if (budgetSeconds === null) {
    return beginUnlimitedRound(snapshot);
  }
  return beginTimedRound(snapshot, budgetSeconds);
}

export function formatRemainingClock(seconds: number | null): string {
  if (seconds === null) {
    return '∞';
  }
  const clamped = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(minutes)}:${String(secs).padStart(2, '0')}`;
}

export function nextTargetAfterComplete(snapshot: SessionSnapshot): TargetId | undefined {
  const view = sessionRoundView(snapshot);
  if (view.articleComplete) {
    return undefined;
  }
  if (view.roundEnded) {
    return undefined;
  }
  return view.roundQueue[0];
}
