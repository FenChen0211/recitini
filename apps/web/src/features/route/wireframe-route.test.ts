import { describe, expect, it } from 'vitest';

import { ALIGNMENT_WIREFRAME_DOCUMENT } from './alignment-fixture.js';
import { addCompletedTarget } from './route-progress.js';
import { buildWireframeRoute, WireframeRouteKind } from './wireframe-route.js';

describe('buildWireframeRoute', () => {
  it('builds 10 steps for the three-paragraph demo passage', () => {
    const plan = buildWireframeRoute(ALIGNMENT_WIREFRAME_DOCUMENT);
    expect(plan.steps).toHaveLength(10);
    expect(plan.orderedTargetIds).toHaveLength(10);
    expect(plan.steps[0]?.kind).toBe(WireframeRouteKind.ParagraphOrder);
    expect(plan.steps.filter((s) => s.kind === WireframeRouteKind.SentenceOrder)).toHaveLength(3);
    expect(plan.steps.filter((s) => s.kind === WireframeRouteKind.ClozeStub)).toHaveLength(3);
    expect(plan.steps.filter((s) => s.kind === WireframeRouteKind.RecallStub)).toHaveLength(3);
  });
});

describe('addCompletedTarget', () => {
  it('does not duplicate when re-practicing a finished target', () => {
    const first = addCompletedTarget([], 't1');
    const second = addCompletedTarget(first, 't1');
    expect(second).toEqual(['t1']);
    expect(second).toHaveLength(1);
  });
});
