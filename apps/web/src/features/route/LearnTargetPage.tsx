import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { RecallFinalOutcome, type SessionSnapshot, type TargetDraftState } from '@recitini/contracts';

import { ClozeExercise } from '../practice/ClozeExercise.js';
import { RecallExercise } from '../practice/RecallExercise.js';
import { useLearnerStorage } from '../../app/StorageContext.js';
import { useUiLanguage } from '../../i18n/UiLanguageContext.js';
import { withUiLanguageSearch } from '../../i18n/resolve-ui-language.js';
import { buildWireframeClozeBlanks } from '../../session/cloze-wireframe.js';
import { commitRecallAndCompleteTarget } from '../../session/complete-recall-step.js';
import { buildRecallRoundResult } from '../../session/recall-wireframe.js';
import { mergeTargetDraft } from './learning-snapshot.js';
import { createLearningSave } from './persist-learning.js';
import {
  isOrderCorrect,
  moveCard,
  paragraphSortCards,
  sentenceSortCards,
  type SortCard,
} from './sort-cards.js';
import { useArticleLearning } from './use-article-learning.js';
import { findWireframeStep, WireframeRouteKind } from './wireframe-route.js';

export function LearnTargetPage() {
  const { articleId, targetId: rawTargetId } = useParams<{ articleId: string; targetId: string }>();
  const targetId = rawTargetId ? decodeURIComponent(rawTargetId) : undefined;
  const [searchParams] = useSearchParams();
  const contentVersion = searchParams.get('cv') ?? undefined;
  const storage = useLearnerStorage();
  const navigate = useNavigate();
  const { t, language } = useUiLanguage();
  const langSearch = withUiLanguageSearch(
    contentVersion ? `?cv=${encodeURIComponent(contentVersion)}` : '',
    language,
  );
  const routePath = articleId ? `/articles/${articleId}/learn` : '/';

  const { loading, failed, state } = useArticleLearning(articleId, contentVersion);
  const step = state && targetId ? findWireframeStep(state.routePlan, targetId) : undefined;

  const canonicalIds = useMemo(() => {
    if (!state || !step) {
      return [] as string[];
    }
    if (step.kind === WireframeRouteKind.ParagraphOrder) {
      return state.article.paragraphs.map((p) => p.id);
    }
    if (step.kind === WireframeRouteKind.SentenceOrder && step.paragraphId) {
      const paragraph = state.article.paragraphs.find((p) => p.id === step.paragraphId);
      return paragraph?.sentenceIds ?? [];
    }
    return [];
  }, [state, step]);

  const initialCards = useMemo(() => {
    if (!state || !step || !targetId) {
      return [] as SortCard[];
    }
    if (step.kind === WireframeRouteKind.ParagraphOrder) {
      return paragraphSortCards(state.article, targetId);
    }
    if (step.kind === WireframeRouteKind.SentenceOrder && step.paragraphId) {
      return sentenceSortCards(state.article, step.paragraphId, targetId);
    }
    return [];
  }, [state, step, targetId]);

  const [cards, setCards] = useState<SortCard[] | null>(null);
  const exercise = useRef(0);
  const saveRef = useRef<ReturnType<typeof createLearningSave> | null>(null);

  useLayoutEffect(() => {
    setCards(null);
    setMessage(null);
    setSaving(false);
    // Invalidate pending callbacks on navigation, including browser Back.
    return () => {
      exercise.current += 1;
      saveRef.current = null;
    };
  }, [articleId, contentVersion, targetId, storage]);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [clozeDraft, setClozeDraft] = useState<TargetDraftState | null>(null);

  const displayCards = cards ?? initialCards;

  if (loading) {
    return (
      <main className="shell">
        <p className="meta">…</p>
      </main>
    );
  }

  if (failed || !state || !articleId || !targetId || !step) {
    return (
      <main className="shell">
        <p className="lede">{t('route.loadFailed')}</p>
        <Link className="button" to={{ pathname: routePath, search: langSearch }}>
          {t('route.backRoute')}
        </Link>
      </main>
    );
  }

  const isSort =
    step.kind === WireframeRouteKind.ParagraphOrder ||
    step.kind === WireframeRouteKind.SentenceOrder;

  async function finishStep(snapshotOverride?: SessionSnapshot) {
    if (!state || !targetId || saving) return;
    const activeExercise = exercise.current;
    const snapshot = snapshotOverride ?? state.snapshot;
    saveRef.current ??= createLearningSave(
      state.record,
      snapshot,
      targetId,
      new Date().toISOString(),
    );
    setSaving(true);
    setMessage(null);
    try {
      await saveRef.current(storage);
      if (exercise.current === activeExercise) {
        void navigate({ pathname: routePath, search: langSearch });
      }
    } catch {
      if (exercise.current === activeExercise) setMessage(t('route.saveFailed'));
    } finally {
      if (exercise.current === activeExercise) setSaving(false);
    }
  }

  const isCloze = step.kind === WireframeRouteKind.ClozeStub && step.paragraphId;
  const isRecall = step.kind === WireframeRouteKind.RecallStub && step.paragraphId;

  const clozeReady =
    isCloze && state && targetId && step.paragraphId
      ? buildWireframeClozeBlanks(state.article, step.paragraphId, targetId).every((blank) =>
          clozeDraft?.blankDrafts?.some(
            (item) => item.blankId === blank.blankId && item.firstResult,
          ),
        )
      : false;

  if (isCloze && step.paragraphId) {
    return (
      <main className="shell">
        <p className="eyebrow">
          {t('route.stepLabel', { n: step.stepNumber, total: state.routePlan.steps.length })}
        </p>
        <h1>{t(step.labelKey, step.labelParams)}</h1>
        <ClozeExercise
          article={state.article}
          paragraphId={step.paragraphId}
          targetId={targetId}
          {...(state.snapshot.targetDrafts[targetId]
            ? { initialDraft: state.snapshot.targetDrafts[targetId] }
            : {})}
          disabled={saving}
          onDraftChange={setClozeDraft}
        />
        {message ? <p role="alert">{message}</p> : null}
        <div className="row">
          <button
            type="button"
            className="button"
            disabled={saving || !clozeReady}
            onClick={() => {
              if (!clozeDraft) {
                return;
              }
              const merged = mergeTargetDraft(state.snapshot, targetId, clozeDraft);
              void finishStep(merged);
            }}
          >
            {saving ? t('route.saving') : t('practice.completeStep')}
          </button>
          <Link className="button secondary" to={{ pathname: routePath, search: langSearch }}>
            {t('route.skipNoProgress')}
          </Link>
        </div>
      </main>
    );
  }

  if (isRecall && step.paragraphId) {
    const paragraphId = step.paragraphId;
    const startedAt = new Date().toISOString();
    return (
      <main className="shell">
        <p className="eyebrow">
          {t('route.stepLabel', { n: step.stepNumber, total: state.routePlan.steps.length })}
        </p>
        <h1>{t(step.labelKey, step.labelParams)}</h1>
        <RecallExercise
          article={state.article}
          paragraphId={paragraphId}
          disabled={saving}
          onForgotConfirmed={(roundId) => {
            const result = buildRecallRoundResult({
              roundId,
              article: state.article,
              paragraphId,
              localCalendarDay: startedAt.slice(0, 10),
              startedAtUtc: startedAt,
              firstActionAtUtc: startedAt,
              hintsUsed: false,
              finalOutcome: RecallFinalOutcome.Forgot,
            });
            void (async () => {
              setSaving(true);
              try {
                await commitRecallAndCompleteTarget(
                  storage,
                  state.record,
                  state.snapshot,
                  targetId,
                  result,
                  startedAt,
                );
                void navigate({ pathname: routePath, search: langSearch });
              } catch {
                setMessage(t('route.saveFailed'));
              } finally {
                setSaving(false);
              }
            })();
          }}
          onSelfGraded={({ roundId, outcome, hintsUsed, firstSubmission }) => {
            const result = buildRecallRoundResult({
              roundId,
              article: state.article,
              paragraphId,
              localCalendarDay: startedAt.slice(0, 10),
              startedAtUtc: startedAt,
              firstActionAtUtc: startedAt,
              hintsUsed,
              finalOutcome: outcome,
              ...(firstSubmission !== undefined ? { firstSubmissionOutcome: firstSubmission } : {}),
            });
            void (async () => {
              setSaving(true);
              try {
                await commitRecallAndCompleteTarget(
                  storage,
                  state.record,
                  state.snapshot,
                  targetId,
                  result,
                  startedAt,
                );
                void navigate({ pathname: routePath, search: langSearch });
              } catch {
                setMessage(t('route.saveFailed'));
              } finally {
                setSaving(false);
              }
            })();
          }}
        />
        {message ? <p role="alert">{message}</p> : null}
        <Link className="button secondary" to={{ pathname: routePath, search: langSearch }}>
          {t('route.skipNoProgress')}
        </Link>
      </main>
    );
  }

  return (
    <main className="shell">
      <p className="eyebrow">
        {t('route.stepLabel', { n: step.stepNumber, total: state.routePlan.steps.length })}
      </p>
      <h1>{t(step.labelKey, step.labelParams)}</h1>
      <p className="lede">{t('route.sortLead')}</p>

      <section className="panel">
        <ol className="sort-list">
          {displayCards.map((card, index) => (
            <li key={card.id} className="sort-card">
              <span className="meta">{t('route.cardLabel', { n: index + 1 })}</span>
              <p>{card.text}</p>
              <div className="row">
                <button
                  type="button"
                  disabled={index === 0 || saving}
                  onClick={() => {
                    setCards(moveCard(displayCards, index, -1));
                  }}
                >
                  {t('route.moveUp')}
                </button>
                <button
                  type="button"
                  disabled={index === displayCards.length - 1 || saving}
                  onClick={() => {
                    setCards(moveCard(displayCards, index, 1));
                  }}
                >
                  {t('route.moveDown')}
                </button>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {message ? <p role="alert">{message}</p> : null}

      <div className="row">
        <button
          type="button"
          className="button"
          disabled={saving}
          onClick={() => {
            if (!isOrderCorrect(displayCards, canonicalIds)) {
              setMessage(t('route.sortWrong'));
              return;
            }
            void finishStep();
          }}
        >
          {saving ? t('route.saving') : t('route.submitSort')}
        </button>
        <Link className="button secondary" to={{ pathname: routePath, search: langSearch }}>
          {t('route.skipNoProgress')}
        </Link>
      </div>

      {state.snapshot.completedTargetIds.includes(targetId) ? (
        <p className="meta">{t('route.retryNote')}</p>
      ) : null}
    </main>
  );
}
