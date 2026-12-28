import type { LearnerStoragePort } from '@recitini/contracts';
import { createContext, useContext, useMemo, type ReactNode } from 'react';

import { createIndexedDbLearnerStorage } from '../adapters/storage/index.js';

const StorageContext = createContext<LearnerStoragePort | null>(null);

export function StorageProvider({
  children,
  storage,
}: {
  children: ReactNode;
  storage?: LearnerStoragePort;
}) {
  const value = useMemo(() => storage ?? createIndexedDbLearnerStorage(), [storage]);
  return <StorageContext.Provider value={value}>{children}</StorageContext.Provider>;
}

export function useLearnerStorage(): LearnerStoragePort {
  const ctx = useContext(StorageContext);
  if (!ctx) {
    throw new Error('useLearnerStorage must be used within StorageProvider');
  }
  return ctx;
}
