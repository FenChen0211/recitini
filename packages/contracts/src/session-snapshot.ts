import type {
  ContentVersion,
  LocalCalendarDay,
  ProgressVersion,
  QuestionInstanceId,
  TargetId,
  TextDocumentId,
} from './ids.js';
import type { PracticeMode, LearningStage, PracticePlan } from './practice.js';
import type {
  BlankFirstResult,
  QuestionFeedback,
  QuestionSpec,
  QuestionSubmission,
} from './questions.js';

export interface BlankDraftState {
  readonly blankId: string;
  readonly text: string;
  readonly revealed: boolean;
  readonly firstResult?: BlankFirstResult;
}

export interface TargetDraftState {
  readonly questionInstanceId: QuestionInstanceId;
  readonly submission?: QuestionSubmission;
  readonly blankDrafts?: readonly BlankDraftState[];
  readonly consecutiveHints: number;
  readonly feedback?: QuestionFeedback;
}

export interface SessionSnapshot {
  readonly articleId: TextDocumentId;
  readonly contentVersion: ContentVersion;
  readonly mode: PracticeMode;
  readonly stage: LearningStage;
  readonly plan: PracticePlan;
  readonly queuePosition: number;
  readonly currentTargetId: TargetId;
  readonly hintLevel: number;
  readonly activeQuestion?: QuestionSpec;
  readonly targetDrafts: Readonly<Record<TargetId, TargetDraftState>>;
  /** Re-practice evidence is separate from the original target's first answers. */
  readonly clozeRetries?: Readonly<Record<QuestionInstanceId, TargetDraftState>>;
  /** Only explicit unfinished retries may restore a draft on a completed target.
   * A null entry means the retry was paused before any input. */
  readonly unfinishedRetries?: Readonly<Record<TargetId, QuestionInstanceId | null>>;
  readonly completedTargetIds: readonly TargetId[];
  readonly progressVersion: ProgressVersion;
  readonly pausedAtUtc?: string;
  /** UTC time of the learner's last submission. Older snapshots may omit it. */
  readonly lastActivityAtUtc?: string;
  readonly localCalendarDay: LocalCalendarDay;
}
