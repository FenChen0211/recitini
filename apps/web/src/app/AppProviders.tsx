import type { LearnerStoragePort } from '@recitini/contracts';
import type { ReactNode } from 'react';
import { BrowserRouter } from 'react-router-dom';

import { UiLanguageProvider } from '../i18n/UiLanguageContext.js';
import { StorageProvider } from './StorageContext.js';

export function AppProviders({
  children,
  storage,
}: {
  children: ReactNode;
  storage?: LearnerStoragePort;
}) {
  return (
    <BrowserRouter>
      <UiLanguageProvider>
        <StorageProvider storage={storage}>{children}</StorageProvider>
      </UiLanguageProvider>
    </BrowserRouter>
  );
}
