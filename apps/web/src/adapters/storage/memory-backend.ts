import type { LearnerSaveRecord, OperationId } from '@recitini/contracts';

import type { LearnerAtomicWrite, LearnerStorageBackend, StoredOperation } from './backend.js';
import { createKeyedMutex } from './mutex.js';

export function createMemoryStorageBackend(): LearnerStorageBackend {
  const records = new Map<string, LearnerSaveRecord>();
  const operations = new Map<OperationId, StoredOperation>();
  const mutex = createKeyedMutex();

  function cloneRecord(record: LearnerSaveRecord): LearnerSaveRecord {
    return structuredClone(record);
  }

  function applyAtomic(write: LearnerAtomicWrite): void {
    for (const key of write.recordDeletes) {
      records.delete(key);
    }
    for (const update of write.recordUpdates) {
      records.set(update.key, cloneRecord(update.record));
    }
    if (write.operation) {
      operations.set(write.operation.operationId, write.operation.stored);
    }
  }

  return {
    async getRecord(key) {
      const record = records.get(key);
      return await Promise.resolve(record ? cloneRecord(record) : null);
    },
    async putRecord(key, record) {
      records.set(key, cloneRecord(record));
      await Promise.resolve();
    },
    async deleteRecord(key) {
      records.delete(key);
      await Promise.resolve();
    },
    async listRecordKeys() {
      return await Promise.resolve([...records.keys()]);
    },
    async getOperation(operationId) {
      return await Promise.resolve(operations.get(operationId) ?? null);
    },
    async putOperation(operationId, operation) {
      operations.set(operationId, operation);
      await Promise.resolve();
    },
    runExclusive(scopeKey, fn) {
      return mutex.runExclusive(scopeKey, fn);
    },
    commitAtomic(write) {
      applyAtomic(write);
      return Promise.resolve();
    },
  };
}
