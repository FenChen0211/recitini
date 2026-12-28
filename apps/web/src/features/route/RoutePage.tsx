import { useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';

import { useLearnerStorage } from '../../app/StorageContext.js';
import { useUiLanguage } from '../../i18n/UiLanguageContext.js';
import { withUiLanguageSearch } from '../../i18n/resolve-ui-language.js';
import { initialLearningSnapshot } from './learning-snapshot.js';
import { persistLearningSnapshot } from './persist-learning.js';
import { completedCount, firstIncompleteTargetId } from './route-progress.js';
import { useArticleLearning } from './use-article-learning.js';
import { WireframeRouteKind } from './wireframe-route.js';

export function RoutePage() {
  const { articleId } = useParams<{ articleId: string }>();
  const [searchParams] = useSearchParams();
  const contentVersion = searchParams.get('cv') ?? undefined;
  const storage = useLearnerStorage();
  const { t, language } = useUiLanguage();
  const langSearch = withUiLanguageSearch(
    contentVersion ? `?cv=${encodeURIComponent(contentVersion)}` : '',
    language,
  );
  const learnSearch = () => langSearch;

  const { loading, failed, state, reload } = useArticleLearning(articleId, contentVersion);

  useEffect(() => {
    if (!state || state.record.learningSnapshot) {
      return;
    }
    let active = true;
    const snapshot = initialLearningSnapshot(state.article, state.record.progressVersion);
    void persistLearningSnapshot(storage, state.record, snapshot)
      .then(() => {
        if (active) {
          reload();
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [state, storage, reload]);

  if (loading) {
    return (
      <main className="shell">
        <p className="meta">…</p>
      </main>
    );
  }

  if (failed || !state || !articleId) {
    return (
      <main className="shell">
        <p className="lede">{t('route.loadFailed')}</p>
        <Link className="button" to={{ pathname: '/', search: langSearch }}>
          {t('article.back')}
        </Link>
      </main>
    );
  }

  const { article, snapshot, routePlan } = state;
  const done = completedCount(snapshot.completedTargetIds, routePlan);
  const total = routePlan.steps.length;
  const nextTarget =
    firstIncompleteTargetId(routePlan, snapshot.completedTargetIds) ?? snapshot.currentTargetId;
  const nextStep = routePlan.steps.find((s) => s.targetId === nextTarget)?.stepNumber ?? done + 1;

  return (
    <main className="shell">
      <p className="eyebrow">{t('route.title')}</p>
      <h1>{article.title}</h1>
      <p className="lede">{t('route.progress', { done, total, step: nextStep })}</p>

      <div className="row">
        <Link
          className="button"
          to={{
            pathname: `/articles/${articleId}/learn/${encodeURIComponent(nextTarget)}`,
            search: learnSearch(),
          }}
        >
          {t('route.continue')}
        </Link>
        <Link
          className="button secondary"
          to={{ pathname: `/articles/${articleId}`, search: langSearch }}
        >
          {t('route.backArticle')}
        </Link>
      </div>

      <section className="panel route-map">
        <h2>{t('route.mapHeading')}</h2>
        <ol className="route-list">
          {routePlan.steps.map((step) => {
            const complete = snapshot.completedTargetIds.includes(step.targetId);
            const current = step.targetId === snapshot.currentTargetId;
            const sortable =
              step.kind === WireframeRouteKind.ParagraphOrder ||
              step.kind === WireframeRouteKind.SentenceOrder;
            return (
              <li
                key={step.targetId}
                className={
                  complete
                    ? 'route-node route-node-done'
                    : current
                      ? 'route-node route-node-current'
                      : 'route-node'
                }
              >
                <div>
                  <span className="meta">
                    {t('route.stepLabel', { n: step.stepNumber, total })}
                    {sortable ? ` · ${t('route.sortBadge')}` : ` · ${t('route.a3Badge')}`}
                  </span>
                  <p>{t(step.labelKey, step.labelParams)}</p>
                </div>
                <Link
                  className="button secondary"
                  to={{
                    pathname: `/articles/${articleId}/learn/${encodeURIComponent(step.targetId)}`,
                    search: learnSearch(),
                  }}
                >
                  {complete ? t('route.retry') : t('route.jump')}
                </Link>
              </li>
            );
          })}
        </ol>
      </section>
    </main>
  );
}
