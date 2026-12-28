import type {
  ContentVersion,
  IsoUtcInstant,
  LocalCalendarDay,
  ParagraphId,
  RecallRoundId,
  TextDocumentId,
} from './ids.js';
import type { BlankFirstResult } from './questions.js';

export const RecallGradingMode = {
  Auto: 'auto',
  SelfCheck: 'self_check',
} as const;

export type RecallGradingMode = (typeof RecallGradingMode)[keyof typeof RecallGradingMode];

export const GradeBucket = {
  Pass: 'pass',
  Fail: 'fail',
} as const;

export type GradeBucket = (typeof GradeBucket)[keyof typeof GradeBucket];

export const RecallFinalOutcome = {
  Independent: 'independent',
  NeedsPractice: 'needs_practice',
  Partial: 'partial',
  Forgot: 'forgot',
} as const;

export type RecallFinalOutcome = (typeof RecallFinalOutcome)[keyof typeof RecallFinalOutcome];

/** Confirmed end-of-round paragraph recall used by review scheduling (B3). */
export interface RecallResult {
  readonly roundId: RecallRoundId;
  readonly articleId: TextDocumentId;
  readonly contentVersion: ContentVersion;
  readonly paragraphId: ParagraphId;
  readonly completedOn: LocalCalendarDay;
  readonly gradingMode: RecallGradingMode;
  readonly firstSubmissionOutcome?: BlankFirstResult | GradeBucket;
  readonly hintsUsed: boolean;
  readonly testStartedAtUtc: IsoUtcInstant;
  readonly firstActionAtUtc?: IsoUtcInstant;
  readonly verificationEligible: boolean;
  readonly scheduleAdjusted: boolean;
  readonly finalOutcome: RecallFinalOutcome;
}
