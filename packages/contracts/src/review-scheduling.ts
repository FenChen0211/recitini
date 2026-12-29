import type { IsoUtcInstant, LocalCalendarDay, OperationId } from './ids.js';
import type { ParagraphReview, ReviewTier } from './paragraph-review.js';
import type { RecallFinalOutcome, RecallResult } from './recall.js';

/** Leitner day intervals for paragraph recall (plan §6). Index 0 → tier 1. */
export const LEITNER_INTERVAL_DAYS: readonly [1, 3, 7, 14, 30] = [1, 3, 7, 14, 30];

/** Engine rule bundle for review settlement (B3); bump when algorithm changes. */
export const B3_REVIEW_RULES_VERSION = 'b3-0' as const;

export const ReviewScheduleVersion = B3_REVIEW_RULES_VERSION;
export type ReviewScheduleVersion = typeof B3_REVIEW_RULES_VERSION;

export const PromotionBlockedReason = {
  NotDue: 'not_due',
  HintsInCycle: 'hints_in_cycle',
  NotVerificationEligible: 'not_verification_eligible',
  AlreadyPromotedThisCycle: 'already_promoted_this_cycle',
  WaitingForEarliestPromotion: 'waiting_for_earliest_promotion',
  PracticeOnly: 'practice_only',
} as const;

export type PromotionBlockedReason =
  (typeof PromotionBlockedReason)[keyof typeof PromotionBlockedReason];

/**
 * B3 input: pure function over prior schedule, confirmed {@link RecallResult}, and clocks supplied by the app.
 * B3 must not read the system clock or storage.
 */
export interface ReviewSettlementRequest {
  readonly rulesVersion: typeof B3_REVIEW_RULES_VERSION;
  readonly operationId: OperationId;
  readonly localToday: LocalCalendarDay;
  readonly settledAtUtc: IsoUtcInstant;
  /** Omit when the paragraph has never entered the review plan. */
  readonly previousReview?: ParagraphReview;
  readonly recallResult: RecallResult;
  /** §5 original-text recovery eligibility frozen when the test starts. */
  readonly originalTextRecoveryEligible: boolean;
}

export interface ReviewSettlementFeedback {
  readonly finalOutcome: RecallFinalOutcome | 'pending_verification';
  readonly tier: ReviewTier;
  readonly dueOn: LocalCalendarDay;
  readonly weakSegment: boolean;
  readonly promotionBlockedReason?: PromotionBlockedReason;
  /** i18n key for the learner-facing line on the completion sheet. */
  readonly messageKey: string;
  readonly messageParams?: Readonly<Record<string, string | number>>;
}

/** B3 output: updated paragraph review row plus whether the calendar changed. */
export interface ReviewSettlementResult {
  readonly rulesVersion: typeof B3_REVIEW_RULES_VERSION;
  readonly operationId: OperationId;
  readonly rescheduled: boolean;
  readonly review: ParagraphReview;
  readonly feedback: ReviewSettlementFeedback;
}
