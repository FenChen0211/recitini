import type {
  DailyTrendPoint,
  LocalCalendarDay,
  StatisticsPageSnapshot,
} from '@recitini/contracts';
import { RecallFinalOutcome } from '@recitini/contracts';

import { createEmptyStatisticsSnapshot, type StatisticsDataSource } from './stats-source.js';

const DEMO_EN_ID = 'demo-en-passage';
const DEMO_ZH_ID = 'demo-zh-passage';

/** Local calendar day shifted from `today` without going through UTC. */
function localDayOffset(today: Date, dayOffset: number): LocalCalendarDay {
  const shifted = new Date(today.getFullYear(), today.getMonth(), today.getDate() + dayOffset);
  const year = String(shifted.getFullYear());
  const month = String(shifted.getMonth() + 1).padStart(2, '0');
  const day = String(shifted.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function buildTrend(today: Date): DailyTrendPoint[] {
  const points: DailyTrendPoint[] = [];
  for (let offset = -29; offset <= 0; offset += 1) {
    const index = offset + 29;
    const active = index !== 4 && index !== 9 && index !== 16 && index !== 23;
    const day = localDayOffset(today, offset);
    if (!active) {
      points.push({
        localDay: day,
        independentParagraphs: 0,
        effectiveSeconds: 0,
      });
      continue;
    }
    points.push({
      localDay: day,
      firstIndependentPassRate: Math.min(0.95, 0.52 + index * 0.012),
      hintUsageRate: Math.max(0.12, 0.48 - index * 0.009),
      independentParagraphs: index % 4 === 0 ? 2 : 1,
      effectiveSeconds: 420 + (index % 7) * 180,
    });
  }
  return points;
}

/** Preview/test-only sample analytics. Never imported by the self-hosted build. */
export function createMockStatisticsSnapshot(today: Date = new Date()): StatisticsPageSnapshot {
  const daysAgo = (offset: number) => localDayOffset(today, offset);
  return {
    overview: {
      currentStreakDays: 6,
      articlesTouched: 2,
      distinctParagraphsRecalledIndependently: 7,
      totalEffectiveSeconds: 14_880,
    },
    trend: buildTrend(today),
    articles: [
      {
        articleId: DEMO_EN_ID,
        independentParagraphs: 2,
        totalParagraphs: 3,
        weakParagraphs: 1,
        earliestDueOn: daysAgo(0),
        cells: [
          {
            paragraphId: 'p1',
            visualState: 'independent',
            dueToday: false,
            weakLabel: false,
          },
          {
            paragraphId: 'p2',
            visualState: 'needs_practice',
            dueToday: true,
            weakLabel: true,
          },
          {
            paragraphId: 'p3',
            visualState: 'due',
            dueToday: true,
            weakLabel: false,
          },
        ],
      },
      {
        articleId: DEMO_ZH_ID,
        independentParagraphs: 1,
        totalParagraphs: 3,
        weakParagraphs: 1,
        earliestDueOn: daysAgo(-2),
        cells: [
          {
            paragraphId: 'p1',
            visualState: 'independent',
            dueToday: false,
            weakLabel: false,
          },
          {
            paragraphId: 'p2',
            visualState: 'forgot',
            dueToday: false,
            weakLabel: true,
          },
          {
            paragraphId: 'p3',
            visualState: 'practiced_pending_verification',
            dueToday: false,
            weakLabel: false,
          },
        ],
      },
    ],
    homeQueues: {
      dueParagraphs: 2,
      weakParagraphs: 2,
    },
    paragraphCards: [
      {
        paragraphId: 'demo-en-passage:p1',
        progress: { practicedParagraphs: 1, totalParagraphs: 1 },
        recentPassRate: { passedRounds: 4, gradedRounds: 5 },
        independentRecallCount: 3,
        lastOutcome: RecallFinalOutcome.Independent,
        dueOn: daysAgo(-5),
        wordBlocks: {
          practiceFirstCorrectRate: 0.86,
          practiceDenominator: 12,
          delayedTypingPassRate: 0.75,
          delayedTypingDenominator: 4,
          verifiedPositions: 8,
          pendingVerificationPositions: 2,
        },
      },
      {
        paragraphId: 'demo-en-passage:p2',
        progress: { practicedParagraphs: 1, totalParagraphs: 1 },
        recentPassRate: { passedRounds: 1, gradedRounds: 4 },
        independentRecallCount: 1,
        lastOutcome: RecallFinalOutcome.NeedsPractice,
        dueOn: daysAgo(0),
        wordBlocks: {
          practiceFirstCorrectRate: 0.54,
          practiceDenominator: 11,
          delayedTypingPassRate: 0.33,
          delayedTypingDenominator: 3,
          verifiedPositions: 4,
          pendingVerificationPositions: 5,
        },
      },
      {
        paragraphId: 'demo-en-passage:p3',
        progress: { practicedParagraphs: 1, totalParagraphs: 1 },
        recentPassRate: { passedRounds: 2, gradedRounds: 4 },
        independentRecallCount: 2,
        lastOutcome: RecallFinalOutcome.Partial,
        dueOn: daysAgo(0),
        wordBlocks: {
          practiceFirstCorrectRate: 0.7,
          practiceDenominator: 10,
          delayedTypingPassRate: 0.5,
          delayedTypingDenominator: 2,
          verifiedPositions: 6,
          pendingVerificationPositions: 3,
        },
      },
      {
        paragraphId: 'demo-zh-passage:p1',
        progress: { practicedParagraphs: 1, totalParagraphs: 1 },
        recentPassRate: { passedRounds: 3, gradedRounds: 4 },
        independentRecallCount: 2,
        lastOutcome: RecallFinalOutcome.Independent,
        dueOn: daysAgo(-3),
        wordBlocks: {
          practiceFirstCorrectRate: 0.9,
          practiceDenominator: 10,
          delayedTypingPassRate: 0.67,
          delayedTypingDenominator: 3,
          verifiedPositions: 7,
          pendingVerificationPositions: 1,
        },
      },
      {
        paragraphId: 'demo-zh-passage:p2',
        progress: { practicedParagraphs: 1, totalParagraphs: 1 },
        recentPassRate: { passedRounds: 0, gradedRounds: 3 },
        independentRecallCount: 0,
        lastOutcome: RecallFinalOutcome.Forgot,
        dueOn: daysAgo(-1),
        wordBlocks: {
          practiceFirstCorrectRate: 0.4,
          practiceDenominator: 10,
          delayedTypingPassRate: 0.33,
          delayedTypingDenominator: 3,
          verifiedPositions: 3,
          pendingVerificationPositions: 6,
        },
      },
      {
        paragraphId: 'demo-zh-passage:p3',
        progress: { practicedParagraphs: 1, totalParagraphs: 1 },
        recentPassRate: { passedRounds: 2, gradedRounds: 3 },
        independentRecallCount: 1,
        lastOutcome: RecallFinalOutcome.Partial,
        dueOn: daysAgo(-2),
        wordBlocks: {
          practiceFirstCorrectRate: 0.64,
          practiceDenominator: 11,
          delayedTypingPassRate: 0.5,
          delayedTypingDenominator: 2,
          verifiedPositions: 5,
          pendingVerificationPositions: 4,
        },
      },
    ],
  };
}

export function createMockStatisticsSource(
  empty = false,
  today: Date = new Date(),
): StatisticsDataSource {
  return {
    sample: true,
    loadSnapshot: () =>
      Promise.resolve(
        empty ? createEmptyStatisticsSnapshot() : createMockStatisticsSnapshot(today),
      ),
  };
}

/** A5.1 preview/test-only source; preview builds may opt into the empty state for QA. */
export function createPreviewStatisticsSource(today: Date = new Date()): StatisticsDataSource {
  const params = new URLSearchParams(window.location.search);
  return createMockStatisticsSource(params.get('statsEmpty') === '1', today);
}
