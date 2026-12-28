import { StrictMode } from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';

import { UiLanguageProvider } from '../../i18n/UiLanguageContext.js';
import { clearImportDraft, writeImportDraft } from './import-draft.js';
import { ImportPage } from './ImportPage.js';

describe('ImportPage', () => {
  afterEach(() => {
    clearImportDraft();
  });

  it('keeps session draft under StrictMode remount', () => {
    writeImportDraft({ title: 't', bodyText: 'saved body', bodyLanguage: 'en' });

    render(
      <StrictMode>
        <MemoryRouter initialEntries={['/import?lang=en']}>
          <UiLanguageProvider>
            <ImportPage />
          </UiLanguageProvider>
        </MemoryRouter>
      </StrictMode>,
    );

    expect(screen.getByDisplayValue('saved body')).toBeTruthy();
  });
});
