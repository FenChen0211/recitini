import type { LearnerStoragePort } from '@recitini/contracts';
import { Route, Routes } from 'react-router-dom';

import { AppProviders } from './app/AppProviders.js';
import { ArticleDetailPage } from './features/library/ArticleDetailPage.js';
import { HomePage } from './features/library/HomePage.js';
import { ImportPage } from './features/library/ImportPage.js';
import { ImportPreviewPage } from './features/library/ImportPreviewPage.js';

import './App.css';

export function App({ storage }: { storage?: LearnerStoragePort }) {
  return (
    <AppProviders {...(storage ? { storage } : {})}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/import" element={<ImportPage />} />
        <Route path="/import/preview" element={<ImportPreviewPage />} />
        <Route path="/articles/:articleId" element={<ArticleDetailPage />} />
      </Routes>
    </AppProviders>
  );
}
