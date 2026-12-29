import {
  BlankFirstResult,
  LearningStage,
  PracticeMode,
  QuestionType,
  createEmptyLearnerRecord,
  type BlankDraftState,
  type LearnerSaveRecord,
  type ProgressVersion,
  type SessionSnapshot,
  type TargetDraftState,
  type TargetId,
  type TextDocument,
} from '@recitini/contracts';

import {
  addCompletedTarget,
  firstIncompleteTargetId,
  queueIndexForTargetIds,
  uniqueCompletedTargets,
} from './route-progress.js';
import { DEFAULT_QUESTION_ESTIMATE_SECONDS } from '../../session/session-planner.js';
import { buildWireframeRoute, type WireframeRoutePlan } from './wireframe-route.js';

const PLAN_VERSION = 'wireframe-route-v1';

export function learnerLocalCalendarDay(date: Date = new Date()): string {
  const year = String(date.getFullYear());
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Merge per-blank cloze rows without erasing confirmed first-result evidence from storage. */
export function reconcileTargetDraftEvidence(
  stored: TargetDraftState | undefined,
  incoming: TargetDraftState,
): TargetDraftState {
  if (stored && stored.questionInstanceId !== incoming.questionInstanceId) return incoming;
  const rows = new Map<string, BlankDraftState>();
  for (const row of stored?.blankDrafts ?? []) {
    rows.set(row.blankId, row);
  }
  for (const row of incoming.blankDrafts ?? []) {
    const previous = rows.get(row.blankId);
    if (previous?.firstResult) {
      rows.set(row.blankId, {
        blankId: row.blankId,
        text: previous.text,
        revealed: previous.revealed || row.revealed,
        firstResult: previous.firstResult,
      });
      continue;
    }
    // A different tab may have revealed the answer before this first submission.
    if (previous?.revealed && row.firstResult === BlankFirstResult.Correct) {
      rows.set(row.blankId, { ...row, revealed: true, firstResult: BlankFirstResult.Hinted });
    } else {
      rows.set(row.blankId, previous?.revealed ? { ...row, revealed: true } : row);
    }
  }
  const submission = incoming.submission ?? stored?.submission;
  const feedback = incoming.feedback ?? stored?.feedback;
  return {
    questionInstanceId: stored?.questionInstanceId ?? incoming.questionInstanceId,
    consecutiveHints: Math.max(stored?.consecutiveHints ?? 0, incoming.consecutiveHints),
    ...(rows.size > 0 || incoming.blankDrafts !== undefined || stored?.blankDrafts !== undefined
      ? { blankDrafts: [...rows.values()] }
      : {}),
    ...(submission !== undefined ? { submission } : {}),
    ...(feedback !== undefined ? { feedback } : {}),
  };
}

export function routePlanForArticle(article: TextDocument): WireframeRoutePlan {
  return buildWireframeRoute(article);
}

export function initialLearningSnapshot(
  article: TextDocument,
  progressVersion: ProgressVersion,
): SessionSnapshot {
  const plan = routePlanForArticle(article);
  const firstTarget = plan.orderedTargetIds[0];
  if (!firstTarget) {
    throw new Error('Route has no targets');
  }
  return {
    articleId: article.id,
    contentVersion: article.contentVersion,
    mode: PracticeMode.Guided,
    stage: LearningStage.ParagraphOrder,
    plan: {
      planVersion: PLAN_VERSION,
      firstTimeSetup: 'completed',
      mode: PracticeMode.Guided,
      stage: LearningStage.ParagraphOrder,
      scopeParagraphIds: article.paragraphs.map((p) => p.id),
      budget: { budgetSeconds: null, usedSeconds: 0 },
      perTypeEstimates: [
        {
          questionType: QuestionType.ParagraphOrder,
          estimatedSeconds: DEFAULT_QUESTION_ESTIMATE_SECONDS[QuestionType.ParagraphOrder],
        },
        {
          questionType: QuestionType.SentenceOrder,
          estimatedSeconds: DEFAULT_QUESTION_ESTIMATE_SECONDS[QuestionType.SentenceOrder],
        },
        {
          questionType: QuestionType.Cloze,
          estimatedSeconds: DEFAULT_QUESTION_ESTIMATE_SECONDS[QuestionType.Cloze],
        },
        {
          questionType: QuestionType.FullParagraphRecall,
          estimatedSeconds: DEFAULT_QUESTION_ESTIMATE_SECONDS[QuestionType.FullParagraphRecall],
        },
      ],
      orderedTargetIds: plan.orderedTargetIds,
      route: plan.route,
      expectedQuestionCount: plan.orderedTargetIds.length,
      expectedTotalSeconds: plan.orderedTargetIds.length * 30,
      firstQuestionMayExceedBudget: true,
      localCalendarDay: learnerLocalCalendarDay(),
    },
    queuePosition: 0,
    currentTargetId: firstTarget,
    hintLevel: 0,
    targetDrafts: {},
    completedTargetIds: [],
    progressVersion,
    localCalendarDay: learnerLocalCalendarDay(),
  };
}

export function snapshotFromRecord(
  record: LearnerSaveRecord,
  article: TextDocument,
): SessionSnapshot {
  if (record.learningSnapshot?.contentVersion === article.contentVersion) {
    return {
      ...record.learningSnapshot,
      completedTargetIds: uniqueCompletedTargets(record.learningSnapshot.completedTargetIds),
    };
  }
  return initialLearningSnapshot(article, record.progressVersion);
}

export function ensureLearnerRecord(
  article: TextDocument,
  existing: LearnerSaveRecord | null,
): LearnerSaveRecord {
  if (existing?.article.contentVersion === article.contentVersion) {
    return existing;
  }
  return createEmptyLearnerRecord(article, `gen-${article.id}`, 'pv-0');
}

export function updateSnapshotTarget(
  snapshot: SessionSnapshot,
  targetId: TargetId,
): SessionSnapshot {
  const index = queueIndexForTargetIds(snapshot.plan.orderedTargetIds, targetId);
  const node = snapshot.plan.route.find((item) => item.targetId === targetId);
  return {
    ...snapshot,
    queuePosition: index,
    currentTargetId: targetId,
    stage: node?.stage ?? snapshot.stage,
  };
}

export function mergeTargetDraft(
  snapshot: SessionSnapshot,
  targetId: TargetId,
  draft: TargetDraftState,
): SessionSnapshot {
  const original = snapshot.targetDrafts[targetId];
  if (original && original.questionInstanceId !== draft.questionInstanceId) {
    const id = draft.questionInstanceId;
    return {
      ...snapshot,
      clozeRetries: {
        ...snapshot.clozeRetries,
        [id]: reconcileTargetDraftEvidence(snapshot.clozeRetries?.[id], draft),
      },
    };
  }
  return {
    ...snapshot,
    targetDrafts: {
      ...snapshot.targetDrafts,
      [targetId]: draft,
    },
  };
}

export function completeSnapshotTarget(
  snapshot: SessionSnapshot,
  targetId: TargetId,
): SessionSnapshot {
  const planShape = {
    steps: [],
    route: snapshot.plan.route,
    orderedTargetIds: snapshot.plan.orderedTargetIds,
  };
  const unfinishedRetries = Object.fromEntries(
    Object.entries(snapshot.unfinishedRetries ?? {}).filter(([id]) => id !== targetId),
  );
  const completedTargetIds = addCompletedTarget(snapshot.completedTargetIds, targetId);
  const next = firstIncompleteTargetId(planShape, completedTargetIds) ?? targetId;
  const nextIndex = queueIndexForTargetIds(snapshot.plan.orderedTargetIds, next);
  const node = snapshot.plan.route.find((item) => item.targetId === next);
  return {
    ...snapshot,
    ...(snapshot.unfinishedRetries && { unfinishedRetries }),
    completedTargetIds,
    currentTargetId: next,
    queuePosition: nextIndex,
    stage: node?.stage ?? snapshot.stage,
  };
}
