import type { LearnerSaveRecord, OperationId } from '@recitini/contracts';

import type { LearnerStorageBackend, StoredOperation } from './backend.js';

export function createMemoryStorageBackend(): LearnerStorageBackend {
  const records = new Map<string, LearnerSaveRecord>();
  const operations = new Map<OperationId, StoredOperation>();

  return {
    async getRecord(key) {
      return await Promise.resolve(records.get(key) ?? null);
    },
    async putRecord(key, record) {
      records.set(key, record);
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
  };
}
