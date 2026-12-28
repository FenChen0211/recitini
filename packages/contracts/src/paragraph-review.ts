import type {
  ContentVersion,
  IsoUtcInstant,
  LocalCalendarDay,
  ParagraphId,
} from './ids.js';
import type { GradeBucket, RecallFinalOutcome } from './recall.js';

export type ReviewTier = 1 | 2 | 3 | 4 | 5;

export interface AutoGradedRecallSample {
  readonly roundId: string;
  readonly completedOn: LocalCalendarDay;
  readonly firstAttempt: GradeBucket;
  readonly hintsUsed: boolean;
}

/** Per-paragraph Leitner schedule shared by API and preview adapters. */
export interface ParagraphReview {
  readonly contentVersion: ContentVersion;
  readonly paragraphId: ParagraphId;
  readonly scheduleVersion: string;
  readonly tier: ReviewTier;
  readonly lastPracticeOn?: LocalCalendarDay;
  readonly dueOn: LocalCalendarDay;
  readonly lastRoundOutcome?: RecallFinalOutcome;
  readonly recentAutoAttempts: readonly AutoGradedRecallSample[];
  readonly lastFormalSettlementOn?: LocalCalendarDay;
  readonly cycleId: string;
  readonly earliestPromotionAtUtc?: IsoUtcInstant;
  readonly cycleHintOrErrorCommitted: boolean;
  readonly stateVersion: string;
}