import { createEmptyLearnerRecord } from '@recitini/contracts';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import { useLearnerStorage } from '../../app/StorageContext.js';
import { useUiLanguage } from '../../i18n/UiLanguageContext.js';
import { withUiLanguageSearch } from '../../i18n/resolve-ui-language.js';
import type { DraftSession } from './import-draft.js';
import { buildTextDocumentStub, excerptForRange } from './segmentation-stub.js';

export function ImportPreviewPage({ session }: { session: DraftSession }) {
  const { draft } = session;
  const { t, language } = useUiLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const storage = useLearnerStorage();
  const langSearch = withUiLanguageSearch(location.search, language);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const saveAttemptRef = useRef(0);

  // Browser Back can leave the preview even while the edit link is disabled.
  useLayoutEffect(
    () => () => {
      saveAttemptRef.current += 1;
    },
    [],
  );

  const article = useMemo(() => {
    if (!draft?.bodyText.trim()) {
      return null;
    }
    const articleId = `article-${crypto.randomUUID()}`;
    return buildTextDocumentStub({
      id: articleId,
      contentVersion: 'cv-import-1',
      title: draft.title.trim() || t('preview.untitled'),
      bodyLanguage: draft.bodyLanguage,
      bodyText: draft.bodyText,
    });
  }, [draft, t]);

  if (!draft || !article) {
    return (
      <main className="shell">
        <p className="lede">{t('preview.noDraft')}</p>
        <Link className="button" to={{ pathname: '/import', search: langSearch }}>
          {t('import.title')}
        </Link>
      </main>
    );
  }

  return (
    <main className="shell">
      <h1>{t('preview.title')}</h1>
      <p className="lede">{t('preview.stubNote')}</p>

      <section className="panel">
        {article.paragraphs.map((paragraph) => (
          <article key={paragraph.id} className="segment-block">
            <h2>{t('preview.paragraph', { id: paragraph.id })}</h2>
            <ul className="list">
              {paragraph.sentenceIds.map((sentenceId) => {
                const sentence = article.sentences.find((item) => item.id === sentenceId);
                if (!sentence) {
                  return null;
                }
                return (
                  <li key={sentenceId}>
                    <span className="meta">{sentenceId}</span>
                    {excerptForRange(article.bodyText, sentence.range.start, sentence.range.end)}
                  </li>
                );
              })}
            </ul>
          </article>
        ))}
      </section>

      {error ? <p className="error">{error}</p> : null}

      <div className="row">
        <button
          className="button"
          type="button"
          disabled={saving}
          onClick={() => {
            void (async () => {
              const attempt = saveAttemptRef.current + 1;
              saveAttemptRef.current = attempt;
              setSaving(true);
              setError(null);
              try {
                const instanceGeneration = `gen-${crypto.randomUUID()}`;
                const record = createEmptyLearnerRecord(article, instanceGeneration, 'pv-0');
                const operationId = `op-import-${crypto.randomUUID()}`;
                const result = await storage.execute({
                  kind: 'persist_record',
                  operationId,
                  instanceGeneration,
                  progressVersion: record.progressVersion,
                  record,
                });
                if (attempt !== saveAttemptRef.current) return;
                if (!result.ok) {
                  setError(t('preview.failed'));
                  return;
                }
                session.clear();
                void navigate({ pathname: '/', search: langSearch });
              } catch {
                setError(t('preview.failed'));
              } finally {
                if (attempt === saveAttemptRef.current) {
                  setSaving(false);
                }
              }
            })();
          }}
        >
          {saving ? t('preview.saving') : t('preview.confirm')}
        </button>
        <Link
          className={saving ? 'button secondary disabled' : 'button secondary'}
          to={{ pathname: '/import', search: langSearch }}
          aria-disabled={saving}
          onClick={(event) => {
            if (saving) {
              event.preventDefault();
            }
          }}
        >
          {t('preview.backEdit')}
        </Link>
      </div>
    </main>
  );
}
