import {
  LearningStage,
  type RouteNodeRef,
  type TargetId,
  type TextDocument,
} from '@recitini/contracts';

/** Wireframe route step kinds for A2 (sorting only; cloze/recall are placeholders until A3). */
export const WireframeRouteKind = {
  ParagraphOrder: 'paragraph_order',
  SentenceOrder: 'sentence_order',
  ClozeStub: 'cloze_stub',
  RecallStub: 'recall_stub',
} as const;

export type WireframeRouteKind = (typeof WireframeRouteKind)[keyof typeof WireframeRouteKind];

export interface WireframeRouteStep {
  readonly nodeId: string;
  readonly targetId: TargetId;
  readonly stage: LearningStage;
  readonly kind: WireframeRouteKind;
  readonly labelKey:
    | 'route.stepParagraphOrder'
    | 'route.stepSentenceOrder'
    | 'route.stepCloze'
    | 'route.stepRecall';
  readonly labelParams: Readonly<Record<string, string | number>>;
  readonly paragraphId?: string;
  readonly stepNumber: number;
}

export interface WireframeRoutePlan {
  readonly steps: readonly WireframeRouteStep[];
  readonly route: readonly RouteNodeRef[];
  readonly orderedTargetIds: readonly TargetId[];
}

export function buildWireframeRoute(article: TextDocument): WireframeRoutePlan {
  const steps: WireframeRouteStep[] = [];
  let stepNumber = 0;

  stepNumber += 1;
  const paragraphTarget = targetIdForParagraphOrder(article.id);
  steps.push({
    nodeId: `node-${String(stepNumber)}`,
    targetId: paragraphTarget,
    stage: LearningStage.ParagraphOrder,
    kind: WireframeRouteKind.ParagraphOrder,
    labelKey: 'route.stepParagraphOrder',
    labelParams: { step: stepNumber },
    stepNumber,
  });

  for (const paragraph of article.paragraphs) {
    if (paragraph.sentenceIds.length < 2) {
      continue;
    }
    stepNumber += 1;
    steps.push({
      nodeId: `node-${String(stepNumber)}`,
      targetId: targetIdForSentenceOrder(article.id, paragraph.id),
      stage: LearningStage.SentenceOrder,
      kind: WireframeRouteKind.SentenceOrder,
      labelKey: 'route.stepSentenceOrder',
      labelParams: { step: stepNumber, paragraphId: paragraph.id },
      paragraphId: paragraph.id,
      stepNumber,
    });
  }

  for (const paragraph of article.paragraphs) {
    stepNumber += 1;
    steps.push({
      nodeId: `node-${String(stepNumber)}`,
      targetId: targetIdForClozeStub(article.id, paragraph.id),
      stage: LearningStage.Cloze,
      kind: WireframeRouteKind.ClozeStub,
      labelKey: 'route.stepCloze',
      labelParams: { step: stepNumber, paragraphId: paragraph.id },
      paragraphId: paragraph.id,
      stepNumber,
    });
  }

  for (const paragraph of article.paragraphs) {
    stepNumber += 1;
    steps.push({
      nodeId: `node-${String(stepNumber)}`,
      targetId: targetIdForRecallStub(article.id, paragraph.id),
      stage: LearningStage.ProgressiveRecall,
      kind: WireframeRouteKind.RecallStub,
      labelKey: 'route.stepRecall',
      labelParams: { step: stepNumber, paragraphId: paragraph.id },
      paragraphId: paragraph.id,
      stepNumber,
    });
  }

  const orderedTargetIds = steps.map((step) => step.targetId);
  const route: RouteNodeRef[] = steps.map((step) => ({
    nodeId: step.nodeId,
    targetId: step.targetId,
    stage: step.stage,
    labelKey: step.labelKey,
  }));

  return { steps, route, orderedTargetIds };
}

export function targetIdForParagraphOrder(articleId: string): TargetId {
  return `${articleId}:paragraph-order`;
}

export function targetIdForSentenceOrder(articleId: string, paragraphId: string): TargetId {
  return `${articleId}:sentence-order:${paragraphId}`;
}

function targetIdForClozeStub(articleId: string, paragraphId: string): TargetId {
  return `${articleId}:cloze-stub:${paragraphId}`;
}

function targetIdForRecallStub(articleId: string, paragraphId: string): TargetId {
  return `${articleId}:recall-stub:${paragraphId}`;
}

export function findWireframeStep(
  plan: WireframeRoutePlan,
  targetId: TargetId,
): WireframeRouteStep | undefined {
  return plan.steps.find((step) => step.targetId === targetId);
}