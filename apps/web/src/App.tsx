import type { LearnerStoragePort } from '@recitini/contracts';
import { Route, Routes } from 'react-router-dom';

import { AppProviders } from './app/AppProviders.js';
import { ArticleDetailPage } from './features/library/ArticleDetailPage.js';
import { HomePage } from './features/library/HomePage.js';
import { useImportDraft } from './features/library/import-draft.js';
import { ImportPage } from './features/library/ImportPage.js';
import { ImportPreviewPage } from './features/library/ImportPreviewPage.js';
import { LearnTargetPage } from './features/route/LearnTargetPage.js';
import { RoutePage } from './features/route/RoutePage.js';
import { StatsPage } from './features/stats/StatsPage.js';

import './App.css';

export function App({ storage }: { storage?: LearnerStoragePort }) {
  const session = useImportDraft();
  return (
    <AppProviders {...(storage ? { storage } : {})}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/import" element={<ImportPage session={session} />} />
        <Route path="/import/preview" element={<ImportPreviewPage session={session} />} />
        <Route path="/articles/:articleId" element={<ArticleDetailPage />} />
        <Route path="/articles/:articleId/learn" element={<RoutePage />} />
        <Route path="/articles/:articleId/learn/:targetId" element={<LearnTargetPage />} />
        <Route path="/stats" element={<StatsPage />} />
      </Routes>
    </AppProviders>
  );
}
