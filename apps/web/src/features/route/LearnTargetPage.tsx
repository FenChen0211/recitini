import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import {
  RecallFinalOutcome,
  type RecallResult,
  type SessionSnapshot,
  type TargetDraftState,
} from '@recitini/contracts';

import { ClozeExercise } from '../practice/ClozeExercise.js';
import { RecallExercise } from '../practice/RecallExercise.js';
import { useLearnerStorage } from '../../app/StorageContext.js';
import { useUiLanguage } from '../../i18n/UiLanguageContext.js';
import { withUiLanguageSearch } from '../../i18n/resolve-ui-language.js';
import { buildWireframeClozeBlanks } from '../../session/cloze-wireframe.js';
import { commitRecallAndCompleteTarget } from '../../session/complete-recall-step.js';
import { mergeTargetDraft, reconcileTargetDraftEvidence } from './learning-snapshot.js';
import { createLearningSave, createTargetDraftSave } from './persist-learning.js';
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

  const { loading, failed, state, refreshQuiet } = useArticleLearning(articleId, contentVersion);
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
  const recallCommitRef = useRef<{ result: RecallResult; submittedAt: string } | null>(null);

  useLayoutEffect(() => {
    setCards(null);
    setClozeDraft(null);
    setForgotSaved(false);
    setMessage(null);
    setSaving(false);
    // Invalidate pending callbacks on navigation, including browser Back.
    return () => {
      exercise.current += 1;
      saveRef.current = null;
      recallCommitRef.current = null;
    };
  }, [articleId, contentVersion, targetId, storage]);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [forgotSaved, setForgotSaved] = useState(false);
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

  async function persistClozeEvidence(draft: TargetDraftState) {
    if (!state || !targetId) {
      return;
    }
    const activeExercise = exercise.current;
    const submittedAt = new Date().toISOString();
    try {
      const latest = await storage.loadRecord(state.article.id, state.article.contentVersion);
      const record = latest ?? state.record;
      const base = latest?.learningSnapshot ?? state.snapshot;
      const reconciledDraft = reconcileTargetDraftEvidence(base.targetDrafts[targetId], draft);
      const merged = mergeTargetDraft(base, targetId, reconciledDraft);
      await createTargetDraftSave(record, merged, targetId, submittedAt)(storage);
      if (activeExercise !== exercise.current) return;
      await refreshQuiet();
      if (activeExercise !== exercise.current) return;
      setClozeDraft((current) => reconcileTargetDraftEvidence(reconciledDraft, current ?? draft));
    } catch {
      if (activeExercise === exercise.current) setMessage(t('route.saveFailed'));
    }
  }

  async function finishRecallRound(result: RecallResult) {
    if (!state || !targetId || saving) {
      return;
    }
    const activeExercise = exercise.current;
    recallCommitRef.current ??= { result, submittedAt: new Date().toISOString() };
    const stable = recallCommitRef.current;
    setSaving(true);
    setMessage(null);
    try {
      await commitRecallAndCompleteTarget(
        storage,
        state.record,
        state.snapshot,
        targetId,
        stable.result,
        stable.submittedAt,
      );
      if (exercise.current === activeExercise) {
        if (stable.result.finalOutcome === RecallFinalOutcome.Forgot) {
          setForgotSaved(true);
          return;
        }
        void navigate({ pathname: routePath, search: langSearch });
      }
    } catch {
      if (exercise.current === activeExercise) {
        setMessage(t('route.saveFailed'));
      }
    } finally {
      if (exercise.current === activeExercise) {
        setSaving(false);
      }
    }
  }

  const isCloze = step.kind === WireframeRouteKind.ClozeStub && step.paragraphId;
  const isRecall = step.kind === WireframeRouteKind.RecallStub && step.paragraphId;

  const savedClozeDraft = targetId ? state.snapshot.targetDrafts[targetId] : undefined;
  const retry = state.snapshot.completedTargetIds.includes(targetId);
  const effectiveClozeDraft = clozeDraft ?? (retry ? undefined : savedClozeDraft);

  const clozeReady =
    isCloze && targetId && step.paragraphId
      ? buildWireframeClozeBlanks(state.article, step.paragraphId, targetId).every((blank) =>
          effectiveClozeDraft?.blankDrafts?.some(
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
          key={targetId}
          retry={retry}
          article={state.article}
          paragraphId={step.paragraphId}
          targetId={targetId}
          {...(!retry && state.snapshot.targetDrafts[targetId]
            ? { initialDraft: state.snapshot.targetDrafts[targetId] }
            : {})}
          disabled={saving}
          onDraftChange={setClozeDraft}
          onAttemptEvidence={(draft) => {
            void persistClozeEvidence(draft);
          }}
        />
        {message ? <p role="alert">{message}</p> : null}
        <div className="row">
          <button
            type="button"
            className="button"
            disabled={saving || !clozeReady}
            onClick={() => {
              if (!effectiveClozeDraft) {
                return;
              }
              const reconciled = reconcileTargetDraftEvidence(savedClozeDraft, effectiveClozeDraft);
              const merged = mergeTargetDraft(state.snapshot, targetId, reconciled);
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
    return (
      <main className="shell">
        <p className="eyebrow">
          {t('route.stepLabel', { n: step.stepNumber, total: state.routePlan.steps.length })}
        </p>
        <h1>{t(step.labelKey, step.labelParams)}</h1>
        <RecallExercise
          key={targetId}
          forgotSaved={forgotSaved}
          article={state.article}
          paragraphId={step.paragraphId}
          disabled={saving}
          onRoundCommitted={(result) => {
            void finishRecallRound(result);
          }}
        />
        {message ? <p role="alert">{message}</p> : null}
        <Link className="button secondary" to={{ pathname: routePath, search: langSearch }}>
          {t(forgotSaved ? 'route.backRoute' : 'route.skipNoProgress')}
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
