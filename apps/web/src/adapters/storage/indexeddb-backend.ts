import type { LearnerSaveRecord, OperationId } from '@recitini/contracts';

import type { LearnerAtomicWrite, LearnerStorageBackend, StoredOperation } from './backend.js';
import { createKeyedMutex } from './mutex.js';

const RECORDS = 'learner_records';
const OPERATIONS = 'operations';

export function createIndexedDbStorageBackend(
  databaseName = 'recitini-preview-v1',
): LearnerStorageBackend {
  const mutex = createKeyedMutex();

  function openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(databaseName, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(RECORDS)) {
          db.createObjectStore(RECORDS);
        }
        if (!db.objectStoreNames.contains(OPERATIONS)) {
          db.createObjectStore(OPERATIONS);
        }
      };
      request.onsuccess = () => {
        resolve(request.result);
      };
      request.onerror = () => {
        reject(request.error ?? new Error('IndexedDB open failed'));
      };
    });
  }

  async function withStore<T>(
    storeName: string,
    mode: IDBTransactionMode,
    run: (store: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T> {
    const db = await openDb();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      const request = run(store);
      request.onsuccess = () => {
        resolve(request.result);
      };
      request.onerror = () => {
        reject(request.error ?? new Error('IndexedDB request failed'));
      };
    });
  }

  async function commitAtomic(write: LearnerAtomicWrite): Promise<void> {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([RECORDS, OPERATIONS], 'readwrite');
      const recordStore = tx.objectStore(RECORDS);
      const operationStore = tx.objectStore(OPERATIONS);

      for (const key of write.recordDeletes) {
        recordStore.delete(key);
      }
      for (const update of write.recordUpdates) {
        recordStore.put(update.record, update.key);
      }
      if (write.operation) {
        operationStore.put(write.operation.stored, write.operation.operationId);
      }

      tx.oncomplete = () => {
        resolve();
      };
      tx.onerror = () => {
        reject(tx.error ?? new Error('IndexedDB atomic write failed'));
      };
      tx.onabort = () => {
        reject(tx.error ?? new Error('IndexedDB atomic write aborted'));
      };
    });
  }

  return {
    async getRecord(key) {
      const value = await withStore<LearnerSaveRecord | undefined>(RECORDS, 'readonly', (store) => {
        return store.get(key) as IDBRequest<LearnerSaveRecord | undefined>;
      });
      return value ?? null;
    },
    async putRecord(key, record) {
      await withStore<IDBValidKey>(RECORDS, 'readwrite', (store) => store.put(record, key));
    },
    async deleteRecord(key) {
      await withStore<undefined>(RECORDS, 'readwrite', (store) => store.delete(key));
    },
    async listRecordKeys() {
      const keys = await withStore<IDBValidKey[]>(RECORDS, 'readonly', (store) =>
        store.getAllKeys(),
      );
      return keys.map((key) => (typeof key === 'string' ? key : JSON.stringify(key)));
    },
    async getOperation(operationId) {
      const value = await withStore<StoredOperation | undefined>(
        OPERATIONS,
        'readonly',
        (store) => {
          return store.get(operationId) as IDBRequest<StoredOperation | undefined>;
        },
      );
      return value ?? null;
    },
    async putOperation(operationId: OperationId, operation: StoredOperation) {
      await withStore<IDBValidKey>(OPERATIONS, 'readwrite', (store) =>
        store.put(operation, operationId),
      );
    },
    runExclusive(scopeKey, fn) {
      return mutex.runExclusive(scopeKey, fn);
    },
    commitAtomic,
  };
}
