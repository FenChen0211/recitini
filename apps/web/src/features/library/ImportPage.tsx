import { Link, useLocation, useNavigate } from 'react-router-dom';

import { useUiLanguage } from '../../i18n/UiLanguageContext.js';
import { withUiLanguageSearch } from '../../i18n/resolve-ui-language.js';
import type { DraftSession } from './import-draft.js';

export function ImportPage({ session }: { session: DraftSession }) {
  const { t, language } = useUiLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const langSearch = withUiLanguageSearch(location.search, language);

  const draft = session.draft ?? { title: '', bodyText: '', bodyLanguage: 'zh' };
  const { title, bodyText, bodyLanguage } = draft;

  return (
    <main className="shell">
      <p className="eyebrow">{t('app.name')}</p>
      <h1>{t('import.title')}</h1>
      <p className="lede">{t('import.lead')}</p>

      {session.unsaved && <p role="alert">{t('import.unsaved')}</p>}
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
              session.update({ ...draft, title: event.target.value });
            }}
          />
        </label>
        <label>
          {t('import.bodyLanguage')}
          <select
            value={bodyLanguage}
            onChange={(event) => {
              session.update({ ...draft, bodyLanguage: event.target.value });
            }}
          >
            <option value="zh">{t('import.zh')}</option>
            <option value="en">{t('import.en')}</option>
            <option value="und">{t('import.und')}</option>
          </select>
        </label>
        <label>
          {t('import.bodyLabel')}
          <textarea
            rows={12}
            value={bodyText}
            onChange={(event) => {
              session.update({ ...draft, bodyText: event.target.value });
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
