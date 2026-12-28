import type { LearnerStoragePort } from '@recitini/contracts';

import { LearnerStorageEngine } from './engine.js';
import { createIndexedDbStorageBackend } from './indexeddb-backend.js';
import { createMemoryStorageBackend } from './memory-backend.js';

export { LearnerStorageEngine } from './engine.js';
export { createMemoryStorageBackend } from './memory-backend.js';
export { createIndexedDbStorageBackend } from './indexeddb-backend.js';

export function createMemoryLearnerStorage(): LearnerStoragePort {
  return new LearnerStorageEngine(createMemoryStorageBackend());
}

export function createIndexedDbLearnerStorage(databaseName?: string): LearnerStoragePort {
  return new LearnerStorageEngine(createIndexedDbStorageBackend(databaseName));
}
