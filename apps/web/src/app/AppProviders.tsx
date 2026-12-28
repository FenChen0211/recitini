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
  const storageProps = storage ? { storage } : {};
  return (
    <BrowserRouter>
      <UiLanguageProvider>
        <StorageProvider {...storageProps}>{children}</StorageProvider>
      </UiLanguageProvider>
    </BrowserRouter>
  );
}
