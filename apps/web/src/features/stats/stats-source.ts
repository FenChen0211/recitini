import type { StatisticsPageSnapshot } from '@recitini/contracts';

/**
 * Single seam between the statistics page and its data source.
 * A5.1 wires the preview/test mock source; B5 replaces it with real aggregates
 * without touching the page.
 */
export interface StatisticsDataSource {
  readonly sample?: boolean;
  loadSnapshot(): Promise<StatisticsPageSnapshot>;
}

export function createEmptyStatisticsSnapshot(): StatisticsPageSnapshot {
  return {
    overview: {
      currentStreakDays: 0,
      articlesTouched: 0,
      distinctParagraphsRecalledIndependently: 0,
      totalEffectiveSeconds: 0,
    },
    trend: [],
    articles: [],
    homeQueues: {
      dueParagraphs: 0,
      weakParagraphs: 0,
    },
    paragraphCards: [],
  };
}

export function createEmptyStatisticsSource(): StatisticsDataSource {
  return {
    loadSnapshot: () => Promise.resolve(createEmptyStatisticsSnapshot()),
  };
}

/** Pure guard so production/self-hosted builds never opt into sample history. */
export function isStatisticsPreviewMode(mode: string, dev: boolean): boolean {
  return dev || mode === 'preview';
}

/** Resolves the preview mock source only in dev/preview/test; otherwise an empty source until B5. */
export async function resolveStatisticsSource(): Promise<StatisticsDataSource> {
  // Direct env constants let Vite remove the mock chunk from the self-hosted production build.
  if (import.meta.env.DEV || import.meta.env.MODE === 'preview') {
    const { createPreviewStatisticsSource } = await import('./mock-stats.js');
    return createPreviewStatisticsSource();
  }
  return createEmptyStatisticsSource();
}
