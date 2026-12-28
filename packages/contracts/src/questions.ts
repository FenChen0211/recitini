import type {
  ContentVersion,
  LocalCalendarDay,
  ParagraphId,
  QuestionId,
  QuestionInstanceId,
  SentenceId,
  TargetId,
  TextDocumentId,
  TokenSpanId,
} from './ids.js';
import type { LearningStage, QuestionType } from './practice.js';
import type { SourceRange } from './text-document.js';

export const InputMethod = {
  Type: 'type',
  Tap: 'tap',
  Voice: 'voice',
} as const;

export type InputMethod = (typeof InputMethod)[keyof typeof InputMethod];

export const BlankFirstResult = {
  Correct: 'correct',
  Hinted: 'hinted',
  Incorrect: 'incorrect',
  Forgot: 'forgot',
} as const;

export type BlankFirstResult = (typeof BlankFirstResult)[keyof typeof BlankFirstResult];

export interface TokenPositionKey {
  readonly contentVersion: ContentVersion;
  readonly paragraphId: ParagraphId;
  readonly range: SourceRange;
}

export interface ClozeBlankSpec {
  readonly blankId: string;
  readonly position: TokenPositionKey;
  readonly expectedTokenIds: readonly TokenSpanId[];
}

export interface SortCardSpec {
  readonly cardId: string;
  readonly label: string;
  readonly paragraphId?: ParagraphId;
  readonly sentenceId?: SentenceId;
}

/** Engine output: immutable identity and rendering payload for one exercise. */
export interface QuestionSpec {
  readonly questionId: QuestionId;
  readonly questionInstanceId: QuestionInstanceId;
  readonly questionType: QuestionType;
  readonly stage: LearningStage;
  readonly targetId: TargetId;
  readonly contentVersion: ContentVersion;
  readonly paragraphIds: readonly ParagraphId[];
  readonly sentenceIds: readonly SentenceId[];
  readonly sortCards?: readonly SortCardSpec[];
  readonly clozeBlanks?: readonly ClozeBlankSpec[];
  readonly revealLevel?: number;
  readonly randomSeed: string;
}

export interface QuestionGenerationRequest {
  readonly articleId: TextDocumentId;
  readonly contentVersion: ContentVersion;
  readonly stage: LearningStage;
  readonly targetId: TargetId;
  readonly hintLevel: number;
  readonly tokenPerformanceSummaryVersion: string;
  readonly candidateRulesVersion: string;
  readonly localCalendarDay: LocalCalendarDay;
  readonly issuedAtUtc: string;
  readonly completedQuestionCount: number;
  readonly coverageCursor: number;
  readonly recentTargetIds: readonly TargetId[];
  readonly randomSeed: string;
  readonly manualMarksVersion: string;
}

export interface BlankAnswerSubmission {
  readonly blankId: string;
  readonly text: string;
  readonly inputMethod: InputMethod;
}

export interface QuestionSubmission {
  readonly questionInstanceId: QuestionInstanceId;
  readonly questionId: QuestionId;
  readonly orderedCardIds?: readonly string[];
  readonly blankAnswers?: readonly BlankAnswerSubmission[];
  readonly recallText?: string;
}

export interface AnswerDifference {
  readonly kind: 'missing' | 'extra' | 'replaced';
  readonly expectedRange?: SourceRange;
  readonly actualRange?: SourceRange;
  readonly label: string;
}

export const GradeOutcome = {
  Pass: 'pass',
  NeedsReview: 'needs_review',
  Fail: 'fail',
} as const;

export type GradeOutcome = (typeof GradeOutcome)[keyof typeof GradeOutcome];

export interface QuestionFeedback {
  readonly questionInstanceId: QuestionInstanceId;
  readonly outcome: GradeOutcome;
  readonly differences?: readonly AnswerDifference[];
  readonly perBlankResults?: Readonly<Record<string, BlankFirstResult>>;
}
