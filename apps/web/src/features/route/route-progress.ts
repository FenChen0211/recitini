import type { TargetId } from '@recitini/contracts';

import type { WireframeRoutePlan } from './wireframe-route.js';

export function uniqueCompletedTargets(completed: readonly TargetId[]): readonly TargetId[] {
  const seen = new Set<TargetId>();
  const out: TargetId[] = [];
  for (const id of completed) {
    if (seen.has(id)) {
      continue;
    }
    seen.add(id);
    out.push(id);
  }
  return out;
}

/** Mark a target complete without duplicating entries when re-practicing. */
export function addCompletedTarget(
  completed: readonly TargetId[],
  targetId: TargetId,
): readonly TargetId[] {
  if (completed.includes(targetId)) {
    return completed;
  }
  return [...completed, targetId];
}

export function firstIncompleteTargetId(
  plan: WireframeRoutePlan,
  completed: readonly TargetId[],
): TargetId | undefined {
  const done = new Set(completed);
  return plan.orderedTargetIds.find((id) => !done.has(id));
}

export function queueIndexForTargetIds(
  orderedTargetIds: readonly TargetId[],
  targetId: TargetId,
): number {
  const index = orderedTargetIds.indexOf(targetId);
  return index >= 0 ? index : 0;
}

export function queueIndexForTarget(plan: WireframeRoutePlan, targetId: TargetId): number {
  return queueIndexForTargetIds(plan.orderedTargetIds, targetId);
}

export function completedCount(completed: readonly TargetId[], plan: WireframeRoutePlan): number {
  const allowed = new Set(plan.orderedTargetIds);
  return uniqueCompletedTargets(completed).filter((id) => allowed.has(id)).length;
}
