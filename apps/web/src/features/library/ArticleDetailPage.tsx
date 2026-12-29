import type { TextDocument } from '@recitini/contracts';
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';

import { useLearnerStorage } from '../../app/StorageContext.js';
import { useUiLanguage } from '../../i18n/UiLanguageContext.js';
import { withUiLanguageSearch } from '../../i18n/resolve-ui-language.js';
import { loadArticleForLibrary } from './load-article.js';
import { excerptForRange } from './segmentation-stub.js';

export function ArticleDetailPage() {
  const { articleId } = useParams<{ articleId: string }>();
  const [searchParams] = useSearchParams();
  const storage = useLearnerStorage();
  const { t, language } = useUiLanguage();
  const [article, setArticle] = useState<TextDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);

  const paragraphFocus = searchParams.get('paragraph') ?? undefined;
  const contentVersion = searchParams.get('cv') ?? undefined;
  const langSearch = withUiLanguageSearch(
    paragraphFocus ? `?paragraph=${encodeURIComponent(paragraphFocus)}` : '',
    language,
  );

  useEffect(() => {
    if (!articleId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadFailed(false);
    let active = true;
    void loadArticleForLibrary(storage, articleId, contentVersion)
      .then((doc) => {
        if (active) {
          setArticle(doc);
          setLoading(false);
          setLoadFailed(false);
        }
      })
      .catch(() => {
        if (active) {
          setArticle(null);
          setLoading(false);
          setLoadFailed(true);
        }
      });
    return () => {
      active = false;
    };
  }, [articleId, contentVersion, storage]);

  if (loading) {
    return (
      <main className="shell">
        <p className="meta">…</p>
      </main>
    );
  }

  if (loadFailed || !article) {
    return (
      <main className="shell">
        <p className="lede">{loadFailed ? t('article.loadFailed') : t('article.notFound')}</p>
        <Link className="button" to={{ pathname: '/', search: langSearch }}>
          {t('article.back')}
        </Link>
      </main>
    );
  }

  return (
    <main className="shell">
      <p className="eyebrow">{t('article.title')}</p>
      <h1>{article.title}</h1>
      {paragraphFocus ? (
        <p className="lede">{t('article.focusParagraph', { id: paragraphFocus })}</p>
      ) : null}

      <p className="meta">
        {showOriginal ? t('article.bodyVisibleNote') : t('article.bodyHiddenNote')}
      </p>
      <button
        type="button"
        className="button secondary"
        onClick={() => {
          setShowOriginal((value) => !value);
        }}
      >
        {showOriginal ? t('article.hideOriginal') : t('article.showOriginal')}
      </button>

      <section className="panel">
        {article.paragraphs.map((paragraph) => {
          const focused = paragraphFocus === paragraph.id;
          return (
            <article
              key={paragraph.id}
              className={focused ? 'segment-block segment-block-focus' : 'segment-block'}
            >
              <h2>{paragraph.id}</h2>
              {showOriginal ? (
                <p>
                  {excerptForRange(article.bodyText, paragraph.range.start, paragraph.range.end)}
                </p>
              ) : (
                <div className="body-placeholder" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>
              )}
            </article>
          );
        })}
      </section>

      <div className="row">
        <Link
          className="button"
          to={{
            pathname: `/articles/${article.id}/learn`,
            search: withUiLanguageSearch(
              contentVersion ? `?cv=${encodeURIComponent(contentVersion)}` : '',
              language,
            ),
          }}
        >
          {t('article.startLearning')}
        </Link>
        <Link className="button secondary" to={{ pathname: '/', search: langSearch }}>
          {t('article.back')}
        </Link>
      </div>
    </main>
  );
}
