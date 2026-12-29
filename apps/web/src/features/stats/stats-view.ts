import type {
  ArticleMasterySummary,
  DailyTrendPoint,
  ParagraphCardStats,
  ParagraphHeatmapCell,
  StatisticsPageSnapshot,
} from '@recitini/contracts';

export type HeatmapVisualState = ParagraphHeatmapCell['visualState'];

export function formatEffectiveDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${String(hours)}h ${String(minutes).padStart(2, '0')}m`;
  }
  if (minutes > 0) {
    return `${String(minutes)}m ${String(seconds).padStart(2, '0')}s`;
  }
  return `${String(seconds)}s`;
}

export function formatPercent(rate: number | undefined): string {
  if (rate === undefined || !Number.isFinite(rate)) {
    return '—';
  }
  return `${String(Math.round(Math.max(0, Math.min(1, rate)) * 100))}%`;
}

export function average(values: readonly (number | undefined)[]): number | undefined {
  const usable = values.filter((value): value is number => value !== undefined);
  if (usable.length === 0) {
    return undefined;
  }
  return usable.reduce((sum, value) => sum + value, 0) / usable.length;
}

/** Weekly buckets for lightweight inline bars (oldest first, 30-day window). */
export function trendBuckets(trend: readonly DailyTrendPoint[]): readonly {
  readonly label: string;
  readonly accuracy?: number;
  readonly hintRate?: number;
  readonly effectiveSeconds: number;
}[] {
  const buckets: {
    readonly points: DailyTrendPoint[];
  }[] = [];
  for (let start = 0; start < trend.length; start += 7) {
    buckets.push({ points: trend.slice(start, start + 7) });
  }
  return buckets.map((bucket, index) => {
    const accuracy = average(bucket.points.map((point) => point.firstIndependentPassRate));
    const hintRate = average(bucket.points.map((point) => point.hintUsageRate));
    return {
      label: `W${String(index + 1)}`,
      ...(accuracy !== undefined ? { accuracy } : {}),
      ...(hintRate !== undefined ? { hintRate } : {}),
      effectiveSeconds: bucket.points.reduce((sum, point) => sum + point.effectiveSeconds, 0),
    };
  });
}

export function isEmptySnapshot(snapshot: StatisticsPageSnapshot): boolean {
  return (
    snapshot.overview.currentStreakDays === 0 &&
    snapshot.overview.articlesTouched === 0 &&
    snapshot.overview.distinctParagraphsRecalledIndependently === 0 &&
    snapshot.overview.totalEffectiveSeconds === 0 &&
    snapshot.homeQueues.dueParagraphs === 0 &&
    snapshot.homeQueues.weakParagraphs === 0 &&
    snapshot.trend.every((point) => point.effectiveSeconds === 0) &&
    snapshot.articles.length === 0 &&
    snapshot.paragraphCards.length === 0
  );
}

export function weakParagraphs(
  cards: readonly ParagraphCardStats[],
  articles: readonly ArticleMasterySummary[],
): readonly ParagraphCardStats[] {
  const weakPairs: { readonly articleId: string; readonly paragraphId: string }[] = [];
  for (const article of articles) {
    for (const cell of article.cells) {
      if (
        cell.weakLabel ||
        cell.visualState === 'forgot' ||
        cell.visualState === 'needs_practice'
      ) {
        weakPairs.push({ articleId: article.articleId, paragraphId: cell.paragraphId });
      }
    }
  }
  return cards
    .filter((card) =>
      weakPairs.some(
        (pair) =>
          card.paragraphId === pair.paragraphId ||
          card.paragraphId === `${pair.articleId}:${pair.paragraphId}`,
      ),
    )
    .sort((left, right) => {
      const leftRate = left.recentPassRate.gradedRounds
        ? left.recentPassRate.passedRounds / left.recentPassRate.gradedRounds
        : 0;
      const rightRate = right.recentPassRate.gradedRounds
        ? right.recentPassRate.passedRounds / right.recentPassRate.gradedRounds
        : 0;
      return leftRate - rightRate;
    });
}

export function heatmapStateLabelKey(
  state: HeatmapVisualState,
):
  | 'stats.heatUnpracticed'
  | 'stats.heatPending'
  | 'stats.heatIndependent'
  | 'stats.heatNeedsPractice'
  | 'stats.heatForgot'
  | 'stats.heatDue' {
  switch (state) {
    case 'unpracticed':
      return 'stats.heatUnpracticed';
    case 'practiced_pending_verification':
      return 'stats.heatPending';
    case 'independent':
      return 'stats.heatIndependent';
    case 'needs_practice':
      return 'stats.heatNeedsPractice';
    case 'forgot':
      return 'stats.heatForgot';
    case 'due':
      return 'stats.heatDue';
  }
}

export function heatmapStateClass(state: HeatmapVisualState): string {
  switch (state) {
    case 'unpracticed':
      return 'heat-cell heat-unpracticed';
    case 'practiced_pending_verification':
      return 'heat-cell heat-pending';
    case 'independent':
      return 'heat-cell heat-independent';
    case 'needs_practice':
      return 'heat-cell heat-needs-practice';
    case 'forgot':
      return 'heat-cell heat-forgot';
    case 'due':
      return 'heat-cell heat-due';
  }
}

export function lastOutcomeLabelKey(
  outcome: ParagraphCardStats['lastOutcome'],
):
  | 'stats.outcomeIndependent'
  | 'stats.outcomeNeedsPractice'
  | 'stats.outcomePartial'
  | 'stats.outcomeForgot'
  | 'stats.outcomeNone' {
  switch (outcome) {
    case 'independent':
      return 'stats.outcomeIndependent';
    case 'needs_practice':
      return 'stats.outcomeNeedsPractice';
    case 'partial':
      return 'stats.outcomePartial';
    case 'forgot':
      return 'stats.outcomeForgot';
    default:
      return 'stats.outcomeNone';
  }
}
