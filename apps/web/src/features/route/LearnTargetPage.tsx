import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { useLearnerStorage } from '../../app/StorageContext.js';
import { useUiLanguage } from '../../i18n/UiLanguageContext.js';
import { withUiLanguageSearch } from '../../i18n/resolve-ui-language.js';
import { completeSnapshotTarget, updateSnapshotTarget } from './learning-snapshot.js';
import { learningSaveOperationId, persistLearningSnapshot } from './persist-learning.js';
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

  const { loading, failed, state, reload } = useArticleLearning(articleId, contentVersion);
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
  const saveOperationIdRef = useRef<string | null>(null);

  useEffect(() => {
    setCards(null);
    setMessage(null);
    saveOperationIdRef.current = null;
  }, [targetId]);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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

  if (!state.record.learningSnapshot) {
    return (
      <main className="shell">
        <p className="meta">{t('route.preparing')}</p>
        <Link className="button secondary" to={{ pathname: routePath, search: langSearch }}>
          {t('route.backRoute')}
        </Link>
      </main>
    );
  }

  const isSort =
    step.kind === WireframeRouteKind.ParagraphOrder ||
    step.kind === WireframeRouteKind.SentenceOrder;

  async function finishStep(markComplete: boolean) {
    if (!state || !targetId) {
      return;
    }
    const activeState = state;
    const activeTarget = targetId;
    setSaving(true);
    setMessage(null);
    try {
      let snapshot = updateSnapshotTarget(activeState.snapshot, activeTarget);
      if (markComplete) {
        snapshot = completeSnapshotTarget(snapshot, activeTarget);
      }
      const operationId =
        saveOperationIdRef.current ??
        learningSaveOperationId(
          activeState.article.id,
          activeTarget,
          activeState.record.progressVersion,
        );
      saveOperationIdRef.current = operationId;
      await persistLearningSnapshot(storage, activeState.record, snapshot, operationId);
      reload();
      void navigate({ pathname: routePath, search: langSearch });
    } catch {
      setMessage(t('route.saveFailed'));
    } finally {
      setSaving(false);
    }
  }

  if (!isSort) {
    return (
      <main className="shell">
        <p className="eyebrow">{t('route.title')}</p>
        <h1>{t(step.labelKey, step.labelParams)}</h1>
        <p className="lede">{t('route.placeholderA3')}</p>
        <div className="row">
          <Link className="button secondary" to={{ pathname: routePath, search: langSearch }}>
            {t('route.skipNoProgress')}
          </Link>
          <Link className="button" to={{ pathname: '/', search: langSearch }}>
            {t('article.back')}
          </Link>
        </div>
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
            void finishStep(true).then(() => undefined);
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
