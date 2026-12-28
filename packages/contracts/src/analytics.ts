import type { LocalCalendarDay, ParagraphId, TextDocumentId } from './ids.js';
import type { RecallFinalOutcome } from './recall.js';

export interface ParagraphPracticeProgress {
  readonly practicedParagraphs: number;
  readonly totalParagraphs: number;
}

export interface ParagraphRecentPassRate {
  readonly passedRounds: number;
  readonly gradedRounds: number;
}

export interface ParagraphHeatmapCell {
  readonly paragraphId: ParagraphId;
  readonly visualState:
    | 'unpracticed'
    | 'practiced_pending_verification'
    | 'independent'
    | 'needs_practice'
    | 'forgot'
    | 'due';
  readonly dueToday: boolean;
  readonly weakLabel: boolean;
}

export interface ArticleMasterySummary {
  readonly articleId: TextDocumentId;
  readonly independentParagraphs: number;
  readonly totalParagraphs: number;
  readonly weakParagraphs: number;
  readonly earliestDueOn?: LocalCalendarDay;
  readonly cells: readonly ParagraphHeatmapCell[];
}

export interface LearningOverviewStats {
  readonly currentStreakDays: number;
  readonly articlesTouched: number;
  readonly distinctParagraphsRecalledIndependently: number;
  readonly totalEffectiveSeconds: number;
}

export interface DailyTrendPoint {
  readonly localDay: LocalCalendarDay;
  readonly firstIndependentPassRate?: number;
  readonly hintUsageRate?: number;
  readonly independentParagraphs: number;
  readonly effectiveSeconds: number;
}

export interface WordBlockStatsSlice {
  readonly practiceFirstCorrectRate?: number;
  readonly practiceDenominator: number;
  readonly delayedTypingPassRate?: number;
  readonly delayedTypingDenominator: number;
  readonly verifiedPositions: number;
  readonly pendingVerificationPositions: number;
}

export interface HomeQueueCounts {
  readonly dueParagraphs: number;
  readonly weakParagraphs: number;
}

export interface ParagraphCardStats {
  readonly paragraphId: ParagraphId;
  readonly progress: ParagraphPracticeProgress;
  readonly recentPassRate: ParagraphRecentPassRate;
  readonly independentRecallCount: number;
  readonly lastOutcome?: RecallFinalOutcome;
  readonly dueOn?: LocalCalendarDay;
  readonly wordBlocks: WordBlockStatsSlice;
}

export interface StatisticsPageSnapshot {
  readonly overview: LearningOverviewStats;
  readonly trend: readonly DailyTrendPoint[];
  readonly articles: readonly ArticleMasterySummary[];
  readonly homeQueues: HomeQueueCounts;
  readonly paragraphCards: readonly ParagraphCardStats[];
}
