import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
import {
  applyQuestionDuration,
  formatRemainingClock,
  sessionRoundView,
} from '../../session/session-round.js';
import { learnNavigationAfterComplete } from './after-target-complete.js';
import {
  completeSnapshotTarget,
  mergeTargetDraft,
  reconcileTargetDraftEvidence,
  snapshotFromRecord,
  updateSnapshotTarget,
} from './learning-snapshot.js';
import {
  createLearningSave,
  createPauseSave,
  createResumeSave,
  createTargetDraftSave,
} from './persist-learning.js';
import {
  applySortOrder,
  isOrderCorrect,
  moveCard,
  paragraphSortCards,
  recallDraftFromText,
  sentenceSortCards,
  sortDraftFromCards,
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
  const pauseSaveRef = useRef<ReturnType<typeof createPauseSave> | null>(null);
  const recallCommitRef = useRef<{
    result: RecallResult;
    submittedAt: string;
    elapsed: number;
  } | null>(null);
  const questionStartedAt = useRef(Date.now());
  const [clockTick, setClockTick] = useState(0);

  const elapsedSeconds = useCallback(() => {
    return Math.max(0, (Date.now() - questionStartedAt.current) / 1000);
  }, []);

  useLayoutEffect(() => {
    questionStartedAt.current = Date.now();
    setCards(null);
    setClozeDraft(null);
    setRecallText(null);
    setForgotSaved(false);
    setPausePending(false);
    setResumeFailed(false);
    setCompletionPending(false);
    setMessage(null);
    setSaving(false);
    // Invalidate pending callbacks on navigation, including browser Back.
    return () => {
      exercise.current += 1;
      saveRef.current = null;
      pauseSaveRef.current = null;
      recallCommitRef.current = null;
    };
  }, [articleId, contentVersion, targetId, storage]);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [resumeFailed, setResumeFailed] = useState(false);
  const [pausePending, setPausePending] = useState(false);
  const [completionPending, setCompletionPending] = useState(false);
  const editingLocked = saving || pausePending;
  const [forgotSaved, setForgotSaved] = useState(false);
  const [clozeDraft, setClozeDraft] = useState<TargetDraftState | null>(null);
  const [recallText, setRecallText] = useState<string | null>(null);

  useEffect(() => {
    if (!state?.snapshot.pausedAtUtc || resumeFailed || loading) {
      return;
    }
    const submittedAt = new Date().toISOString();
    let active = true;
    void createResumeSave(
      state.record,
      state.snapshot,
      submittedAt,
    )(storage)
      .then(async () => {
        if (active) await refreshQuiet();
      })
      .catch(() => {
        if (active) setResumeFailed(true);
      });
    return () => {
      active = false;
    };
  }, [state, storage, refreshQuiet, resumeFailed, loading]);

  useEffect(() => {
    if (
      completionPending ||
      pausePending ||
      forgotSaved ||
      !state ||
      state.snapshot.plan.budget.budgetSeconds === null
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setClockTick((n) => n + 1);
    }, 1000);
    return () => {
      window.clearInterval(id);
    };
  }, [state, forgotSaved, pausePending, completionPending]);

  const retry = state && targetId ? state.snapshot.completedTargetIds.includes(targetId) : false;
  const retryId = state && targetId ? state.snapshot.unfinishedRetries?.[targetId] : undefined;
  const original = state && targetId ? state.snapshot.targetDrafts[targetId] : undefined;
  const savedDraft = !retry
    ? original
    : retryId
      ? (state?.snapshot.clozeRetries?.[retryId] ??
        (original?.questionInstanceId === retryId ? original : undefined))
      : undefined;
  const savedSortOrder = savedDraft?.submission?.orderedCardIds;
  const displayCards = cards ?? applySortOrder(initialCards, savedSortOrder);
  const savedRecallText = savedDraft?.submission?.recallText;

  const sessionView = state ? sessionRoundView(state.snapshot) : null;
  const displayRemainingSeconds = useMemo(() => {
    if (!state || state.snapshot.plan.budget.budgetSeconds === null) {
      return null;
    }
    const remaining = sessionView?.remainingSeconds ?? 0;
    if (forgotSaved) return remaining;
    return Math.max(0, remaining - elapsedSeconds() - clockTick * 0);
  }, [clockTick, elapsedSeconds, forgotSaved, sessionView?.remainingSeconds, state]);

  async function navigateAfterComplete(fallbackSnapshot: SessionSnapshot) {
    if (!state) {
      return;
    }
    await refreshQuiet();
    const latest = await storage.loadRecord(state.article.id, state.article.contentVersion);
    const snapshot = latest !== null ? snapshotFromRecord(latest, state.article) : fallbackSnapshot;
    const nav = learnNavigationAfterComplete(snapshot);
    if (nav.kind === 'next_target' && nav.targetId) {
      const nextTargetId = nav.targetId;
      void navigate({
        pathname: `/articles/${state.article.id}/learn/${encodeURIComponent(nextTargetId)}`,
        search: langSearch,
      });
      return;
    }
    void navigate(
      { pathname: routePath, search: langSearch },
      {
        state:
          nav.kind === 'route_round_done'
            ? { roundEnded: true }
            : nav.kind === 'route_article_done'
              ? { articleComplete: true }
              : undefined,
      },
    );
  }

  const sessionToolbar =
    state && sessionView ? (
      <div className="row session-toolbar">
        {!completionPending &&
        !pausePending &&
        sessionView.timedSession &&
        displayRemainingSeconds !== null ? (
          <p className="meta" role="status">
            {t('session.timeOnQuestion', {
              clock: formatRemainingClock(displayRemainingSeconds),
            })}
          </p>
        ) : null}
        <button
          type="button"
          className="button secondary"
          disabled={saving || completionPending}
          onClick={() => {
            void saveAndExit();
          }}
        >
          {t('session.saveAndExit')}
        </button>
      </div>
    ) : null;

  // Finish the resume write before the exercise can issue evidence and completion writes.
  if (resumeFailed && state?.snapshot.pausedAtUtc) {
    return (
      <main className="shell">
        <p role="alert">{t('route.saveFailed')}</p>
        <button
          className="button"
          type="button"
          onClick={() => {
            setResumeFailed(false);
          }}
        >
          {t('home.retry')}
        </button>
      </main>
    );
  }
  if (loading || state?.snapshot.pausedAtUtc) {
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
    const base = snapshotOverride ?? state.snapshot;
    const submittedAt = new Date().toISOString();
    const elapsed = elapsedSeconds();
    saveRef.current ??= createLearningSave(state.record, base, targetId, submittedAt, elapsed);
    setSaving(true);
    setMessage(null);
    try {
      await saveRef.current(storage);
      if (exercise.current === activeExercise) {
        const fallback = applyQuestionDuration(
          completeSnapshotTarget(updateSnapshotTarget(base, targetId), targetId),
          elapsed,
        );
        await navigateAfterComplete(fallback);
      }
    } catch {
      if (exercise.current === activeExercise) {
        setCompletionPending(true);
        setMessage(t('route.saveFailed'));
      }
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
    recallCommitRef.current ??= {
      result,
      submittedAt: new Date().toISOString(),
      elapsed: elapsedSeconds(),
    };
    const stable = recallCommitRef.current;
    setSaving(true);
    setMessage(null);
    try {
      const elapsed = stable.elapsed;
      await commitRecallAndCompleteTarget(
        storage,
        state.record,
        state.snapshot,
        targetId,
        stable.result,
        stable.submittedAt,
        elapsed,
      );
      if (exercise.current === activeExercise) {
        const fallback = applyQuestionDuration(
          completeSnapshotTarget(updateSnapshotTarget(state.snapshot, targetId), targetId),
          elapsed,
        );
        if (stable.result.finalOutcome === RecallFinalOutcome.Forgot) {
          await refreshQuiet();
          if (exercise.current !== activeExercise) return;
          pauseSaveRef.current = null;
          setCompletionPending(false);
          setForgotSaved(true);
          return;
        }
        await navigateAfterComplete(fallback);
      }
    } catch {
      if (exercise.current === activeExercise) {
        setCompletionPending(true);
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

  const savedClozeDraft = savedDraft;
  const effectiveClozeDraft = clozeDraft ?? savedDraft;

  async function saveAndExit() {
    if (!state || !targetId || !step || saving) {
      return;
    }
    const activeExercise = exercise.current;
    setSaving(true);
    setMessage(null);
    try {
      if (!pauseSaveRef.current) {
        const submittedAt = new Date().toISOString();
        // The revealed answer is already settled. Keep its next target and charged duration.
        let snapshot = forgotSaved
          ? state.snapshot
          : updateSnapshotTarget(state.snapshot, targetId);
        if (isCloze && effectiveClozeDraft) {
          const reconciled = reconcileTargetDraftEvidence(
            state.snapshot.targetDrafts[targetId],
            effectiveClozeDraft,
          );
          snapshot = mergeTargetDraft(snapshot, targetId, reconciled);
        } else if (
          (step.kind === WireframeRouteKind.ParagraphOrder ||
            step.kind === WireframeRouteKind.SentenceOrder) &&
          displayCards.length > 0
        ) {
          snapshot = mergeTargetDraft(
            snapshot,
            targetId,
            sortDraftFromCards(targetId, displayCards),
          );
        } else if (isRecall && !forgotSaved) {
          const text = recallText ?? savedRecallText ?? '';
          if (retry || recallText !== null || (savedRecallText ?? '').trim().length > 0) {
            snapshot = mergeTargetDraft(snapshot, targetId, recallDraftFromText(targetId, text));
          }
        }
        if (retry && !forgotSaved) {
          const draft = isCloze ? effectiveClozeDraft : snapshot.targetDrafts[targetId];
          snapshot = {
            ...snapshot,
            unfinishedRetries: {
              ...snapshot.unfinishedRetries,
              [targetId]: draft?.questionInstanceId ?? null,
            },
          };
        }
        if (!forgotSaved && snapshot.plan.budget.budgetSeconds !== null) {
          snapshot = applyQuestionDuration(snapshot, elapsedSeconds());
        }
        pauseSaveRef.current = createPauseSave(state.record, snapshot, submittedAt);
        setPausePending(true);
      }
      await pauseSaveRef.current(storage);
      if (exercise.current === activeExercise) {
        void navigate({ pathname: '/', search: withUiLanguageSearch('', language) });
      }
    } catch {
      if (exercise.current === activeExercise) {
        setMessage(t('session.pauseFailed'));
      }
    } finally {
      if (exercise.current === activeExercise) {
        setSaving(false);
      }
    }
  }

  // Until the original write is acknowledged, a pause could charge its elapsed
  // time twice. Only offer a replay of the frozen completion.
  if (completionPending) {
    return (
      <main className="shell">
        {sessionToolbar}
        <h1>{t(step.labelKey, step.labelParams)}</h1>
        {message ? <p role="alert">{message}</p> : null}
        <button
          type="button"
          className="button"
          disabled={saving}
          onClick={() => {
            const pending = recallCommitRef.current;
            if (pending) void finishRecallRound(pending.result);
            else void finishStep();
          }}
        >
          {isRecall
            ? t('home.retry')
            : isCloze
              ? t('practice.completeStep')
              : t('route.submitSort')}
        </button>
        <Link className="button secondary" to={{ pathname: routePath, search: langSearch }}>
          {t('route.backRoute')}
        </Link>
      </main>
    );
  }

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
        {sessionToolbar}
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
          {...(savedDraft ? { initialDraft: savedDraft } : {})}
          disabled={editingLocked}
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
            disabled={editingLocked || !clozeReady}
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
        {sessionToolbar}
        <p className="eyebrow">
          {t('route.stepLabel', { n: step.stepNumber, total: state.routePlan.steps.length })}
        </p>
        <h1>{t(step.labelKey, step.labelParams)}</h1>
        <RecallExercise
          key={targetId}
          forgotSaved={forgotSaved}
          article={state.article}
          paragraphId={step.paragraphId}
          disabled={editingLocked}
          {...(savedRecallText ? { initialText: savedRecallText } : {})}
          onTextChange={setRecallText}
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
      {sessionToolbar}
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
                  disabled={index === 0 || editingLocked}
                  onClick={() => {
                    setCards(moveCard(displayCards, index, -1));
                  }}
                >
                  {t('route.moveUp')}
                </button>
                <button
                  type="button"
                  disabled={index === displayCards.length - 1 || editingLocked}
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
          disabled={editingLocked}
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
