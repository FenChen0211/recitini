import type {
  ArticleMasterySummary,
  DailyTrendPoint,
  ParagraphCardStats,
  ParagraphHeatmapCell,
  StatisticsPageSnapshot,
} from '@recitini/contracts';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { useUiLanguage } from '../../i18n/UiLanguageContext.js';
import { withUiLanguageSearch } from '../../i18n/resolve-ui-language.js';
import {
  createEmptyStatisticsSnapshot,
  resolveStatisticsSource,
  type StatisticsDataSource,
} from './stats-source.js';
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

function calendarLevel(seconds: number): 0 | 1 | 2 | 3 {
  if (seconds <= 0) return 0;
  if (seconds < 600) return 1;
  if (seconds < 1200) return 2;
  return 3;
}

function trendAverage(
  trend: readonly DailyTrendPoint[],
  pick: (point: DailyTrendPoint) => number | undefined,
): number | undefined {
  return average(trend.map(pick));
}

function HeatmapCell({
  cell,
  label,
  t,
}: {
  cell: ParagraphHeatmapCell;
  label: string;
  t: ReturnType<typeof useUiLanguage>['t'];
}) {
  const stateText = t(heatmapStateLabelKey(cell.visualState));
  const badges = [
    cell.dueToday ? t('stats.dueBadge') : null,
    cell.weakLabel ? t('stats.weakBadge') : null,
  ].filter((badge): badge is string => badge !== null);
  const ariaLabel =
    badges.length > 0
      ? `${label} · ${stateText} · ${badges.join(' · ')}`
      : `${label} · ${stateText}`;
  return (
    <li className={heatmapStateClass(cell.visualState)} aria-label={ariaLabel}>
      <span className="heat-paragraph">{label}</span>
      <span className="heat-state">{stateText}</span>
      {badges.length > 0 ? <span className="heat-badges">{badges.join(' · ')}</span> : null}
    </li>
  );
}

function ArticleMasteryBlock({
  article,
  t,
}: {
  article: ArticleMasterySummary;
  t: ReturnType<typeof useUiLanguage>['t'];
}) {
  const label = (paragraphId: string) => t('stats.paragraphLabel', { id: paragraphId });
  return (
    <article className="card">
      <h3>{article.articleId}</h3>
      <p className="meta">
        {t('stats.articleProgress', {
          independent: article.independentParagraphs,
          total: article.totalParagraphs,
          weak: article.weakParagraphs,
        })}
      </p>
      {article.earliestDueOn ? (
        <p className="meta">{t('stats.articleDue', { day: article.earliestDueOn })}</p>
      ) : null}
      <ul className="heat-grid" aria-label={article.articleId}>
        {article.cells.map((cell) => (
          <HeatmapCell key={cell.paragraphId} cell={cell} label={label(cell.paragraphId)} t={t} />
        ))}
      </ul>
    </article>
  );
}

function WeakParagraphCard({
  card,
  t,
}: {
  card: ParagraphCardStats;
  t: ReturnType<typeof useUiLanguage>['t'];
}) {
  const paragraphId = card.paragraphId.slice(card.paragraphId.lastIndexOf(':') + 1);
  return (
    <li className="card">
      <h3>{t('stats.paragraphLabel', { id: paragraphId })}</h3>
      <p className="meta">
        {t('stats.cardPassRate', {
          passed: card.recentPassRate.passedRounds,
          graded: card.recentPassRate.gradedRounds,
        })}
      </p>
      <p className="meta">
        {t('stats.cardIndependentCount', { count: card.independentRecallCount })}
      </p>
      <p className="meta">
        {t('stats.cardLastOutcome', {
          outcome: t(lastOutcomeLabelKey(card.lastOutcome)),
        })}
      </p>
      <p className="meta">
        {t('stats.cardClozePractice', {
          rate: formatPercent(card.wordBlocks.practiceFirstCorrectRate),
          count: card.wordBlocks.practiceDenominator,
        })}
      </p>
      <p className="meta">
        {t('stats.cardDelayedTyping', {
          rate: formatPercent(card.wordBlocks.delayedTypingPassRate),
          count: card.wordBlocks.delayedTypingDenominator,
        })}
      </p>
      <p className="meta">
        {t('stats.cardVerified', {
          verified: card.wordBlocks.verifiedPositions,
          pending: card.wordBlocks.pendingVerificationPositions,
        })}
      </p>
    </li>
  );
}

export function StatsPage({ source }: { source?: StatisticsDataSource }) {
  const { language, setLanguage, t } = useUiLanguage();
  const location = useLocation();
  const [snapshot, setSnapshot] = useState<StatisticsPageSnapshot | null>(null);
  const [sample, setSample] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const langSearch = withUiLanguageSearch(location.search, language);

  useEffect(() => {
    const lifecycle = { active: true };
    setLoading(true);
    setFailed(false);
    void (async () => {
      try {
        const resolved = source ?? (await resolveStatisticsSource());
        const loaded = await resolved.loadSnapshot();
        if (!lifecycle.active) {
          return;
        }
        setSample(Boolean(resolved.sample));
        setSnapshot(loaded);
        setLoading(false);
      } catch {
        if (lifecycle.active) {
          setFailed(true);
          setLoading(false);
        }
      }
    })();
    return () => {
      lifecycle.active = false;
    };
  }, [source, attempt]);

  const effectiveSnapshot = snapshot ?? createEmptyStatisticsSnapshot();
  const empty = useMemo(() => isEmptySnapshot(effectiveSnapshot), [effectiveSnapshot]);
  const buckets = useMemo(() => trendBuckets(effectiveSnapshot.trend), [effectiveSnapshot.trend]);
  const accuracyAverage = trendAverage(
    effectiveSnapshot.trend,
    (point) => point.firstIndependentPassRate,
  );
  const hintAverage = trendAverage(effectiveSnapshot.trend, (point) => point.hintUsageRate);
  const weak = useMemo(
    () => weakParagraphs(effectiveSnapshot.paragraphCards, effectiveSnapshot.articles),
    [effectiveSnapshot.paragraphCards, effectiveSnapshot.articles],
  );
  const maxBucketSeconds = Math.max(1, ...buckets.map((bucket) => bucket.effectiveSeconds));

  return (
    <main className="shell stats-shell">
      <header className="toolbar">
        <p className="eyebrow">{t('app.name')}</p>
        <div className="lang-toggle" role="group" aria-label={t('home.language')}>
          <button
            type="button"
            className={language === 'zh' ? 'active' : undefined}
            onClick={() => {
              setLanguage('zh');
            }}
          >
            {t('home.languageZh')}
          </button>
          <button
            type="button"
            className={language === 'en' ? 'active' : undefined}
            onClick={() => {
              setLanguage('en');
            }}
          >
            {t('home.languageEn')}
          </button>
        </div>
      </header>

      <h1>{t('stats.title')}</h1>
      <div className="row">
        <Link className="button secondary" to={{ pathname: '/', search: langSearch }}>
          {t('stats.backHome')}
        </Link>
      </div>

      {sample ? <p className="meta">{t('stats.sampleNotice')}</p> : null}

      {loading ? (
        <p role="status">{t('stats.loading')}</p>
      ) : failed ? (
        <div>
          <p role="alert">{t('stats.failed')}</p>
          <button
            type="button"
            onClick={() => {
              setAttempt((n) => n + 1);
            }}
          >
            {t('stats.retry')}
          </button>
        </div>
      ) : empty ? (
        <section className="panel stats-empty">
          <h2>{t('stats.emptyTitle')}</h2>
          <p className="lede">{t('stats.emptyLead')}</p>
        </section>
      ) : (
        <>
          <section className="panel stats-overview">
            <h2>{t('stats.overviewHeading')}</h2>
            <dl className="stats-metrics">
              <div className="stats-metric">
                <dt>{t('stats.streakLabel')}</dt>
                <dd>
                  {t('stats.streakValue', { days: effectiveSnapshot.overview.currentStreakDays })}
                </dd>
              </div>
              <div className="stats-metric">
                <dt>{t('stats.effectiveTimeLabel')}</dt>
                <dd>{formatEffectiveDuration(effectiveSnapshot.overview.totalEffectiveSeconds)}</dd>
              </div>
              <div className="stats-metric">
                <dt>{t('stats.independentLabel')}</dt>
                <dd>{effectiveSnapshot.overview.distinctParagraphsRecalledIndependently}</dd>
              </div>
              <div className="stats-metric">
                <dt>{t('stats.articlesTouchedLabel')}</dt>
                <dd>{effectiveSnapshot.overview.articlesTouched}</dd>
              </div>
            </dl>
            <p className="meta">
              {t('stats.queuesDue', { count: effectiveSnapshot.homeQueues.dueParagraphs })} ·{' '}
              {t('stats.queuesWeak', { count: effectiveSnapshot.homeQueues.weakParagraphs })}
            </p>
          </section>

          <section className="panel stats-calendar">
            <h2>{t('stats.calendarHeading')}</h2>
            <p className="meta">{t('stats.calendarLegend')}</p>
            <ol className="calendar-grid">
              {effectiveSnapshot.trend.map((point) => {
                const level = calendarLevel(point.effectiveSeconds);
                const duration = formatEffectiveDuration(point.effectiveSeconds);
                const dayLabel =
                  level === 0
                    ? t('stats.calendarDayIdle', { day: point.localDay })
                    : t('stats.calendarDayLabel', { day: point.localDay, duration });
                return (
                  <li
                    key={point.localDay}
                    className={`calendar-day calendar-level-${String(level)}`}
                    aria-label={dayLabel}
                    title={dayLabel}
                  >
                    <span className="calendar-day-number">{point.localDay.slice(-2)}</span>
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="panel stats-trend">
            <h2>{t('stats.trendHeading')}</h2>
            <p className="meta">
              {t('stats.trendLead')} · {t('stats.accuracyAverage')} {formatPercent(accuracyAverage)}
            </p>
            {buckets.length === 0 ? (
              <p className="meta">{t('stats.trendEmpty')}</p>
            ) : (
              <ul className="trend-list">
                {buckets.map((bucket) => (
                  <li
                    key={bucket.label}
                    className="trend-item"
                    aria-label={t('stats.trendAccuracyAria', {
                      week: bucket.label,
                      rate: formatPercent(bucket.accuracy),
                    })}
                  >
                    <span className="trend-week">{bucket.label}</span>
                    <span className="trend-bar-track">
                      <span
                        className="trend-bar-fill trend-bar-accuracy"
                        style={{ height: `${String(Math.round((bucket.accuracy ?? 0) * 100))}%` }}
                      />
                    </span>
                    <span className="trend-value">{formatPercent(bucket.accuracy)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel stats-hint">
            <h2>{t('stats.hintHeading')}</h2>
            <p className="meta">
              {t('stats.hintLead')} · {t('stats.hintAverage')} {formatPercent(hintAverage)}
            </p>
            {buckets.length === 0 ? (
              <p className="meta">{t('stats.trendEmpty')}</p>
            ) : (
              <ul className="trend-list">
                {buckets.map((bucket) => (
                  <li
                    key={bucket.label}
                    className="trend-item"
                    aria-label={t('stats.hintAria', {
                      week: bucket.label,
                      rate: formatPercent(bucket.hintRate),
                    })}
                  >
                    <span className="trend-week">{bucket.label}</span>
                    <span className="trend-bar-track">
                      <span
                        className="trend-bar-fill trend-bar-hint"
                        style={{ height: `${String(Math.round((bucket.hintRate ?? 0) * 100))}%` }}
                      />
                    </span>
                    <span className="trend-value">{formatPercent(bucket.hintRate)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="meta">
              {t('stats.weeklySeconds', {
                duration: formatEffectiveDuration(
                  buckets.reduce((sum, bucket) => sum + bucket.effectiveSeconds, 0),
                ),
                max: formatEffectiveDuration(maxBucketSeconds),
              })}
            </p>
          </section>

          <section className="panel stats-articles">
            <h2>{t('stats.articlesHeading')}</h2>
            {effectiveSnapshot.articles.length === 0 ? (
              <p className="meta">{t('stats.trendEmpty')}</p>
            ) : (
              effectiveSnapshot.articles.map((article) => (
                <ArticleMasteryBlock key={article.articleId} article={article} t={t} />
              ))
            )}
          </section>

          <section className="panel stats-heatmap">
            <h2>{t('stats.heatmapHeading')}</h2>
            <p className="meta">{t('stats.heatmapLead')}</p>
            <ul className="heat-legend">
              {(
                [
                  'unpracticed',
                  'practiced_pending_verification',
                  'independent',
                  'needs_practice',
                  'forgot',
                  'due',
                ] as const
              ).map((state) => (
                <li key={state} className={heatmapStateClass(state)}>
                  {t(heatmapStateLabelKey(state))}
                </li>
              ))}
            </ul>
            <h3>{t('stats.weakHeading')}</h3>
            {weak.length === 0 ? (
              <p className="meta">{t('stats.weakEmpty')}</p>
            ) : (
              <ul className="weak-list">
                {weak.map((card) => (
                  <WeakParagraphCard key={card.paragraphId} card={card} t={t} />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}
