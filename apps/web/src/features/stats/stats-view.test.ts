import { describe, expect, it } from 'vitest';

import { createMockStatisticsSnapshot } from './mock-stats.js';
import { createEmptyStatisticsSnapshot, isStatisticsPreviewMode } from './stats-source.js';
import {
  average,
  formatEffectiveDuration,
  formatPercent,
  heatmapStateClass,
  heatmapStateLabelKey,
  isEmptySnapshot,
  lastOutcomeLabelKey,
  trendBuckets,
  weakParagraphs,
} from './stats-view.js';

describe('statistics view helpers', () => {
  it('formats effective duration, percentages and empty values', () => {
    expect(formatEffectiveDuration(0)).toBe('0s');
    expect(formatEffectiveDuration(65)).toBe('1m 05s');
    expect(formatEffectiveDuration(14_880)).toBe('4h 08m');
    expect(formatPercent(0.856)).toBe('86%');
    expect(formatPercent(1.5)).toBe('100%');
    expect(formatPercent(undefined)).toBe('—');
  });

  it('keeps sample data in preview and test modes only', () => {
    expect(isStatisticsPreviewMode('production', false)).toBe(false);
    expect(isStatisticsPreviewMode('development', true)).toBe(true);
    expect(isStatisticsPreviewMode('preview', false)).toBe(true);
  });

  it('builds a 30-day mock snapshot with 5 weekly trend buckets', () => {
    const today = new Date(2026, 11, 29, 12);
    const snapshot = createMockStatisticsSnapshot(today);
    expect(snapshot.trend).toHaveLength(30);
    expect(snapshot.trend[snapshot.trend.length - 1]?.localDay).toBe('2026-12-29');
    expect(snapshot.articles).toHaveLength(2);
    expect(snapshot.paragraphCards.length).toBeGreaterThan(0);
    expect(isEmptySnapshot(snapshot)).toBe(false);
    const buckets = trendBuckets(snapshot.trend);
    expect(buckets).toHaveLength(5);
    expect(buckets.some((bucket) => bucket.accuracy !== undefined)).toBe(true);
    expect(buckets.some((bucket) => bucket.hintRate !== undefined)).toBe(true);
  });

  it('identifies empty snapshots and sorts weak paragraphs by discussion rate', () => {
    expect(isEmptySnapshot(createEmptyStatisticsSnapshot())).toBe(true);
    const snapshot = createMockStatisticsSnapshot(new Date(2026, 11, 29, 12));
    const weak = weakParagraphs(snapshot.paragraphCards, snapshot.articles);
    expect(weak.map((card) => card.paragraphId)).toEqual([
      'demo-zh-passage:p2',
      'demo-en-passage:p2',
    ]);
  });

  it('maps heatmap states and last outcomes to localized labels', () => {
    expect(heatmapStateLabelKey('unpracticed')).toBe('stats.heatUnpracticed');
    expect(heatmapStateLabelKey('practiced_pending_verification')).toBe('stats.heatPending');
    expect(heatmapStateLabelKey('independent')).toBe('stats.heatIndependent');
    expect(heatmapStateLabelKey('needs_practice')).toBe('stats.heatNeedsPractice');
    expect(heatmapStateLabelKey('forgot')).toBe('stats.heatForgot');
    expect(heatmapStateLabelKey('due')).toBe('stats.heatDue');
    expect(heatmapStateClass('forgot')).toContain('heat-forgot');
    expect(lastOutcomeLabelKey('independent')).toBe('stats.outcomeIndependent');
    expect(lastOutcomeLabelKey(undefined)).toBe('stats.outcomeNone');
  });

  it('averages defined values only', () => {
    expect(average([1, undefined, 3])).toBe(2);
    expect(average([undefined])).toBeUndefined();
  });

  it('reconciles heatmap cell state and card progress through a single interface', () => {
    const snapshot = createMockStatisticsSnapshot(new Date(2026, 11, 29, 12));
    expect(snapshot.homeQueues.dueParagraphs).toBe(2);
    expect(snapshot.articles[0]?.cells.map((cell) => cell.visualState)).toEqual([
      'independent',
      'needs_practice',
      'due',
    ]);
  });
});
