import type { LocalCalendarDay, ParagraphId, TargetId } from './ids.js';

export const LearningStage = {
  ParagraphOrder: 1,
  SentenceOrder: 2,
  Cloze: 3,
  ProgressiveRecall: 4,
} as const;

export type LearningStage = (typeof LearningStage)[keyof typeof LearningStage];

export const PracticeMode = {
  Guided: 'guided',
  Focus: 'focus',
  TestMe: 'test_me',
  Cram: 'cram',
  Free: 'free',
} as const;

export type PracticeMode = (typeof PracticeMode)[keyof typeof PracticeMode];

export const FirstTimeSetupPath = {
  FromScratch: 'from_scratch',
  MarkKnown: 'mark_known',
  TestMe: 'test_me',
} as const;

export type FirstTimeSetupPath = (typeof FirstTimeSetupPath)[keyof typeof FirstTimeSetupPath];

export type FirstTimeSetupStatus = 'pending' | 'completed';

export type ProgressPlanVersion = string;

export interface SessionBudget {
  /** `null` means unlimited time for the round. */
  readonly budgetSeconds: number | null;
  readonly usedSeconds: number;
}

export interface PerQuestionTypeEstimate {
  readonly questionType: QuestionType;
  readonly estimatedSeconds: number;
}

export interface RouteNodeRef {
  readonly nodeId: string;
  readonly targetId: TargetId;
  readonly stage: LearningStage;
  readonly labelKey: string;
}

/** Planner output: what to practice in order for the current round. */
export interface PracticePlan {
  readonly planVersion: ProgressPlanVersion;
  readonly firstTimeSetup: FirstTimeSetupStatus;
  readonly setupPath?: FirstTimeSetupPath;
  readonly mode: PracticeMode;
  readonly stage: LearningStage;
  readonly scopeParagraphIds: readonly ParagraphId[];
  readonly budget: SessionBudget;
  readonly perTypeEstimates: readonly PerQuestionTypeEstimate[];
  readonly orderedTargetIds: readonly TargetId[];
  readonly route: readonly RouteNodeRef[];
  readonly expectedQuestionCount: number;
  readonly expectedTotalSeconds: number;
  readonly firstQuestionMayExceedBudget: boolean;
  readonly localCalendarDay: LocalCalendarDay;
}

export const QuestionType = {
  ParagraphOrder: 'paragraph_order',
  SentenceOrder: 'sentence_order',
  Cloze: 'cloze',
  ProgressiveReveal: 'progressive_reveal',
  FullParagraphRecall: 'full_paragraph_recall',
} as const;

export type QuestionType = (typeof QuestionType)[keyof typeof QuestionType];
