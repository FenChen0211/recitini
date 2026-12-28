import { render, screen, waitFor } from '@testing-library/react';
import { StorageConflictCode, type LearnerStoragePort } from '@recitini/contracts';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { StorageProvider } from '../../app/StorageContext.js';
import { UiLanguageProvider } from '../../i18n/UiLanguageContext.js';
import { ArticleDetailPage } from './ArticleDetailPage.js';

function renderArticleRoute(storage: LearnerStoragePort, path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <UiLanguageProvider>
        <StorageProvider storage={storage}>
          <Routes>
            <Route path="/articles/:articleId" element={<ArticleDetailPage />} />
          </Routes>
        </StorageProvider>
      </UiLanguageProvider>
    </MemoryRouter>,
  );
}

describe('ArticleDetailPage', () => {
  it('leaves loading state when storage read rejects', async () => {
    const storage: LearnerStoragePort = {
      listArticles: () => Promise.resolve([]),
      loadRecord: () => Promise.reject(new Error('IndexedDB open failed')),
      execute: () =>
        Promise.resolve({
          ok: false,
          conflict: { code: StorageConflictCode.ArticleNotFound, message: 'x' },
        }),
      deleteArticle: () => Promise.resolve({ ok: true, value: undefined }),
    };

    const path = '/articles/saved-article?cv=cv-1&lang=en';
    window.history.pushState({}, '', path);
    renderArticleRoute(storage, path);

    await waitFor(() => {
      expect(screen.getByText(/could not load this article/i)).toBeTruthy();
    });
    expect(screen.queryByText('…')).toBeNull();
  });
});
