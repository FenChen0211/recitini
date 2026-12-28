import type { LibraryArticleSummary } from '@recitini/contracts';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { useLearnerStorage } from '../../app/StorageContext.js';
import { useUiLanguage } from '../../i18n/UiLanguageContext.js';
import { withUiLanguageSearch } from '../../i18n/resolve-ui-language.js';
import { DEMO_EN_DOCUMENT, DEMO_ZH_DOCUMENT } from './demo-articles.js';

export function HomePage() {
  const storage = useLearnerStorage();
  const { language, setLanguage, t } = useUiLanguage();
  const location = useLocation();
  const [articles, setArticles] = useState<readonly LibraryArticleSummary[]>([]);

  useEffect(() => {
    let active = true;
    void storage.listArticles().then((items) => {
      if (active) {
        setArticles(items);
      }
    });
    return () => {
      active = false;
    };
  }, [storage]);

  const primaryDemo = language === 'en' ? DEMO_EN_DOCUMENT : DEMO_ZH_DOCUMENT;
  const secondaryDemo = language === 'en' ? DEMO_ZH_DOCUMENT : DEMO_EN_DOCUMENT;
  const langSearch = withUiLanguageSearch(location.search, language);
  const paragraphTwoSearch = (() => {
    const params = new URLSearchParams(
      langSearch.startsWith('?') ? langSearch.slice(1) : langSearch,
    );
    params.set('paragraph', 'p2');
    return `?${params.toString()}`;
  })();

  return (
    <main className="shell">
      <header className="toolbar">
        <p className="eyebrow">{t('app.name')}</p>
        <div className="lang-toggle" role="group" aria-label="UI language">
          <button
            type="button"
            className={language === 'zh' ? 'active' : undefined}
            onClick={() => {
              setLanguage('zh');
            }}
          >
            {t('home.languageZh')}
          </button>
          <button
            type="button"
            className={language === 'en' ? 'active' : undefined}
            onClick={() => {
              setLanguage('en');
            }}
          >
            {t('home.languageEn')}
          </button>
        </div>
      </header>

      <h1>{t('home.title')}</h1>

      <section className="panel">
        <h2>{t('home.demoBadge')}</h2>
        <article className="card card-primary">
          <h3>{primaryDemo.title}</h3>
          <p className="meta">
            {t('home.paragraphMeta', {
              count: primaryDemo.paragraphs.length,
              lang: primaryDemo.bodyLanguage,
            })}
          </p>
          <Link
            className="button"
            to={{ pathname: `/articles/${primaryDemo.id}`, search: paragraphTwoSearch }}
          >
            {t('home.openParagraph', { n: 2 })}
          </Link>
        </article>
        <article className="card">
          <h3>{secondaryDemo.title}</h3>
          <p className="meta">
            {t('home.paragraphMeta', {
              count: secondaryDemo.paragraphs.length,
              lang: secondaryDemo.bodyLanguage,
            })}
          </p>
          <Link
            className="button secondary"
            to={{ pathname: `/articles/${secondaryDemo.id}`, search: langSearch }}
          >
            {secondaryDemo.title}
          </Link>
        </article>
      </section>

      <section className="panel">
        <div className="row">
          <h2>{t('home.library')}</h2>
          <Link className="button" to={{ pathname: '/import', search: langSearch }}>
            {t('home.import')}
          </Link>
        </div>
        {articles.length === 0 ? (
          <p className="lede">{t('home.emptyLibrary')}</p>
        ) : (
          <ul className="list">
            {articles.map((article) => (
              <li key={`${article.id}:${article.contentVersion}`}>
                <Link
                  to={{
                    pathname: `/articles/${article.id}`,
                    search: withUiLanguageSearch(
                      `?cv=${encodeURIComponent(article.contentVersion)}`,
                      language,
                    ),
                  }}
                >
                  {article.title}
                </Link>
                <span className="meta">
                  {article.paragraphCount} p · {article.progressVersion}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
