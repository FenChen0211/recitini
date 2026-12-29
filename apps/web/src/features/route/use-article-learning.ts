import { useCallback, useEffect, useState } from 'react';

import type { LearnerSaveRecord, TextDocument } from '@recitini/contracts';

import { useLearnerStorage } from '../../app/StorageContext.js';
import { loadArticleForLibrary } from '../library/load-article.js';
import { ensureLearnerRecord, snapshotFromRecord } from './learning-snapshot.js';
import { routePlanForArticle } from './learning-snapshot.js';

export interface ArticleLearningState {
  readonly article: TextDocument;
  readonly record: LearnerSaveRecord;
  readonly snapshot: ReturnType<typeof snapshotFromRecord>;
  readonly routePlan: ReturnType<typeof routePlanForArticle>;
  readonly reload: () => void;
}

export function useArticleLearning(
  articleId: string | undefined,
  contentVersion: string | undefined,
): {
  loading: boolean;
  failed: boolean;
  state: ArticleLearningState | null;
  reload: () => void;
  refreshQuiet: () => Promise<void>;
} {
  const storage = useLearnerStorage();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [state, setState] = useState<ArticleLearningState | null>(null);
  const [attempt, setAttempt] = useState(0);

  const reload = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  const refreshQuiet = useCallback(async () => {
    const current = state;
    if (!articleId || !current) {
      return;
    }
    const latest = await storage.loadRecord(current.article.id, current.article.contentVersion);
    if (!latest) {
      return;
    }
    const snapshot = snapshotFromRecord(latest, current.article);
    setState({
      article: current.article,
      record: latest,
      snapshot,
      routePlan: routePlanForArticle(current.article),
      reload,
    });
  }, [articleId, reload, state, storage]);

  useEffect(() => {
    if (!articleId) {
      setLoading(false);
      setState(null);
      return;
    }
    const lifecycle = { active: true };
    setLoading(true);
    setFailed(false);
    void (async () => {
      try {
        const article = await loadArticleForLibrary(storage, articleId, contentVersion);
        if (!article) {
          if (lifecycle.active) {
            setState(null);
            setLoading(false);
          }
          return;
        }
        const existing = await storage.loadRecord(article.id, article.contentVersion);
        let record = existing ?? ensureLearnerRecord(article, null);
        if (!existing) {
          const persisted = await storage.execute({
            kind: 'persist_record',
            operationId: `op-bootstrap-${article.id}`,
            instanceGeneration: record.instanceGeneration,
            progressVersion: record.progressVersion,
            record,
          });
          if (!persisted.ok) {
            throw new Error(persisted.conflict.message);
          }
          record = {
            ...record,
            progressVersion: persisted.value.progressVersion,
          };
        }
        const snapshot = snapshotFromRecord(record, article);
        const routePlan = routePlanForArticle(article);
        if (lifecycle.active) {
          setState({ article, record, snapshot, routePlan, reload });
          setLoading(false);
        }
      } catch {
        if (lifecycle.active) {
          setFailed(true);
          setLoading(false);
          setState(null);
        }
      }
    })();
    return () => {
      lifecycle.active = false;
    };
  }, [articleId, contentVersion, storage, attempt, reload]);

  return { loading, failed, state, reload, refreshQuiet };
}
