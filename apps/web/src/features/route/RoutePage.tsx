import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { useLearnerStorage } from '../../app/StorageContext.js';
import { useUiLanguage } from '../../i18n/UiLanguageContext.js';
import { withUiLanguageSearch } from '../../i18n/resolve-ui-language.js';
import { BUDGET_PRESET_SECONDS, clearPaused } from '../../session/session-planner.js';
import {
  beginTimedRound,
  beginUnlimitedRound,
  formatRemainingClock,
  restartTimedRound,
  resolveContinueTargetId,
  sessionRoundView,
} from '../../session/session-round.js';
import { completedCount } from './route-progress.js';
import { createResumeSave, createSnapshotSave } from './persist-learning.js';
import { useArticleLearning } from './use-article-learning.js';
import { WireframeRouteKind } from './wireframe-route.js';

interface RouteLocationState {
  readonly roundEnded?: boolean;
  readonly articleComplete?: boolean;
}

export function RoutePage() {
  const { articleId } = useParams<{ articleId: string }>();
  const [searchParams] = useSearchParams();
  const contentVersion = searchParams.get('cv') ?? undefined;
  const location = useLocation();
  const routeState = (location.state ?? {}) as RouteLocationState;
  const storage = useLearnerStorage();
  const navigate = useNavigate();
  const { t, language } = useUiLanguage();
  const langSearch = withUiLanguageSearch(
    contentVersion ? `?cv=${encodeURIComponent(contentVersion)}` : '',
    language,
  );
  const learnSearch = () => langSearch;

  const { loading, failed, state, reload } = useArticleLearning(articleId, contentVersion);
  const [budgetChoice, setBudgetChoice] = useState<number | null>(null);
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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

  const { article, snapshot, routePlan, record } = state;
  const view = sessionRoundView(snapshot);
  const done = completedCount(snapshot.completedTargetIds, routePlan);
  const total = routePlan.steps.length;
  const continueTarget = resolveContinueTargetId(snapshot);
  const continueStep =
    routePlan.steps.find((s) => s.targetId === continueTarget)?.stepNumber ?? done + 1;
  const selectedBudget = budgetChoice ?? snapshot.plan.budget.budgetSeconds;

  const learnPath = (targetId: string) => ({
    pathname: `/articles/${articleId}/learn/${encodeURIComponent(targetId)}`,
    search: learnSearch(),
  });

  async function persistSession(nextSnapshot: typeof snapshot, submittedAt: string) {
    await createSnapshotSave(record, nextSnapshot, submittedAt, 'new-round')(storage);
    reload();
  }

  async function startSession(budgetSeconds: number | null) {
    setBusy(true);
    setSessionMessage(null);
    const submittedAt = new Date().toISOString();
    try {
      const next =
        budgetSeconds === null
          ? beginUnlimitedRound(snapshot)
          : beginTimedRound(snapshot, budgetSeconds);
      const cleared = next.pausedAtUtc ? clearPaused(next) : next;
      if (cleared !== snapshot) {
        await persistSession(cleared, submittedAt);
      }
      const target = resolveContinueTargetId(cleared);
      void navigate(learnPath(target));
    } catch {
      setSessionMessage(t('route.saveFailed'));
    } finally {
      setBusy(false);
    }
  }

  async function resumeSession() {
    setBusy(true);
    setSessionMessage(null);
    const submittedAt = new Date().toISOString();
    try {
      await createResumeSave(record, snapshot, submittedAt)(storage);
      reload();
      void navigate(learnPath(continueTarget));
    } catch {
      setSessionMessage(t('route.saveFailed'));
    } finally {
      setBusy(false);
    }
  }

  async function startAnotherRound() {
    setBusy(true);
    setSessionMessage(null);
    const submittedAt = new Date().toISOString();
    try {
      const next = restartTimedRound(snapshot);
      await persistSession(next, submittedAt);
      const target = resolveContinueTargetId(next);
      void navigate(learnPath(target));
    } catch {
      setSessionMessage(t('route.saveFailed'));
    } finally {
      setBusy(false);
    }
  }

  const showBudgetPicker = !view.articleComplete && (!view.timedSession || view.roundEnded);

  return (
    <main className="shell">
      <p className="eyebrow">{t('route.title')}</p>
      <h1>{article.title}</h1>
      <p className="lede">{t('route.progress', { done, total, step: continueStep })}</p>

      {view.timedSession ? (
        <p className="meta" role="status">
          {t('session.remaining', {
            clock: formatRemainingClock(view.remainingSeconds),
            count: view.roundQuestionCount,
          })}
        </p>
      ) : null}

      {routeState.articleComplete || view.articleComplete ? (
        <section className="panel">
          <p className="lede">{t('session.articleComplete')}</p>
        </section>
      ) : null}

      {routeState.roundEnded || view.roundEnded ? (
        <section className="panel">
          <p className="lede">{t('session.roundEnded')}</p>
          <div className="row">
            <button
              type="button"
              className="button"
              disabled={busy}
              onClick={() => void startAnotherRound()}
            >
              {t('session.anotherRound')}
            </button>
          </div>
        </section>
      ) : null}

      {view.paused ? (
        <section className="panel">
          <p className="lede">{t('session.pausedNote')}</p>
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={() => void resumeSession()}
          >
            {t('session.resume')}
          </button>
        </section>
      ) : null}

      {!view.articleComplete && !view.paused && !view.roundEnded ? (
        <section className="panel">
          <h2>{t('session.budgetHeading')}</h2>
          {showBudgetPicker ? (
            <div className="row" role="group" aria-label={t('session.budgetHeading')}>
              {BUDGET_PRESET_SECONDS.map((seconds) => (
                <button
                  key={seconds}
                  type="button"
                  className={selectedBudget === seconds ? 'button active' : 'button secondary'}
                  disabled={busy}
                  onClick={() => {
                    setBudgetChoice(seconds);
                  }}
                >
                  {t('session.minutes', { n: seconds / 60 })}
                </button>
              ))}
              <button
                type="button"
                className={selectedBudget === null ? 'button active' : 'button secondary'}
                disabled={busy}
                onClick={() => {
                  setBudgetChoice(null);
                }}
              >
                {t('session.unlimited')}
              </button>
            </div>
          ) : (
            <p className="meta">{t('session.continueTimedNote')}</p>
          )}
          <div className="row">
            {view.timedSession && view.roundQuestionCount > 0 ? (
              <button
                type="button"
                className="button"
                disabled={busy}
                onClick={() => void navigate(learnPath(continueTarget))}
              >
                {t('session.continueRound')}
              </button>
            ) : (
              <button
                type="button"
                className="button"
                disabled={busy}
                onClick={() => void startSession(selectedBudget)}
              >
                {t('session.start')}
              </button>
            )}
          </div>
        </section>
      ) : null}

      <div className="row">
        {!view.articleComplete && !view.paused && !view.roundEnded ? (
          <button
            type="button"
            className="button secondary"
            disabled={busy}
            onClick={() => {
              const fresh =
                snapshot.plan.budget.usedSeconds === 0 && snapshot.completedTargetIds.length === 0;
              if (fresh && !view.timedSession) {
                void startSession(null);
                return;
              }
              void navigate(learnPath(continueTarget));
            }}
          >
            {t('route.continue')}
          </button>
        ) : null}
        <Link
          className="button secondary"
          to={{ pathname: `/articles/${articleId}`, search: langSearch }}
        >
          {t('route.backArticle')}
        </Link>
      </div>

      {sessionMessage ? <p role="alert">{sessionMessage}</p> : null}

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
                    {sortable ? ` · ${t('route.sortBadge')}` : ` · ${t('route.practiceBadge')}`}
                  </span>
                  <p>{t(step.labelKey, step.labelParams)}</p>
                </div>
                <Link className="button secondary" to={learnPath(step.targetId)}>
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
