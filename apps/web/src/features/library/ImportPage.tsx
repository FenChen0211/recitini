import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import { useUiLanguage } from '../../i18n/UiLanguageContext.js';
import { withUiLanguageSearch } from '../../i18n/resolve-ui-language.js';
import { readImportDraft, writeImportDraft } from './import-draft.js';

export function ImportPage() {
  const { t, language } = useUiLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const langSearch = withUiLanguageSearch(location.search, language);

  const [title, setTitle] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [bodyLanguage, setBodyLanguage] = useState('zh');

  useEffect(() => {
    const saved = readImportDraft();
    if (saved) {
      setTitle(saved.title);
      setBodyText(saved.bodyText);
      setBodyLanguage(saved.bodyLanguage);
    }
  }, []);

  useEffect(() => {
    writeImportDraft({ title, bodyText, bodyLanguage });
  }, [title, bodyText, bodyLanguage]);

  return (
    <main className="shell">
      <p className="eyebrow">{t('app.name')}</p>
      <h1>{t('import.title')}</h1>
      <p className="lede">{t('import.lead')}</p>

      <form
        className="panel form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!bodyText.trim()) {
            return;
          }
          void navigate({ pathname: '/import/preview', search: langSearch });
        }}
      >
        <label>
          {t('import.titleLabel')}
          <input
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
            }}
          />
        </label>
        <label>
          {t('import.bodyLanguage')}
          <select
            value={bodyLanguage}
            onChange={(event) => {
              setBodyLanguage(event.target.value);
            }}
          >
            <option value="zh">zh</option>
            <option value="en">en</option>
            <option value="und">und</option>
          </select>
        </label>
        <label>
          {t('import.bodyLabel')}
          <textarea
            rows={12}
            value={bodyText}
            onChange={(event) => {
              setBodyText(event.target.value);
            }}
            required
          />
        </label>
        <div className="row">
          <button className="button" type="submit">
            {t('import.preview')}
          </button>
          <Link className="button secondary" to={{ pathname: '/', search: langSearch }}>
            {t('import.back')}
          </Link>
        </div>
      </form>
    </main>
  );
}
