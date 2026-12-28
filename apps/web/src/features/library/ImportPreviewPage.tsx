import { useEffect, useMemo } from 'react';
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
  const saving = session.phase === 'saving' || session.phase === 'saved';
  // Only the active preview may navigate after a successful write.
  useEffect(() => {
    if (session.phase === 'saved') {
      session.clear();
      void navigate({ pathname: '/', search: langSearch }, { replace: true });
    }
  }, [session, navigate, langSearch]);

  const article = useMemo(() => {
    if (!draft?.bodyText.trim()) {
      return null;
    }
    if (session.article) return session.article;
    const articleId = session.articleId ?? `article-${crypto.randomUUID()}`;
    return buildTextDocumentStub({
      id: articleId,
      contentVersion: 'cv-import-1',
      title: draft.title.trim() || t('preview.untitled'),
      bodyLanguage: draft.bodyLanguage,
      bodyText: draft.bodyText,
    });
  }, [draft, t, session.article, session.articleId]);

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

      {session.phase === 'failed' ? (
        <p role="alert" className="error">
          {t('preview.failed')}
        </p>
      ) : null}

      {session.phase === 'conflict' && (
        <p role="alert" className="error">
          {t('preview.conflict')}
        </p>
      )}
      <div className="row">
        <button
          className="button"
          type="button"
          disabled={saving}
          onClick={() => {
            void session.save(storage, article);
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
