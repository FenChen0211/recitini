import type {
  IsoUtcInstant,
  LearnerSaveRecord,
  OperationId,
  StorageWriteAck,
} from '@recitini/contracts';

export interface StoredOperation {
  readonly fingerprint: string;
  readonly ack: StorageWriteAck;
}

/** Record and operation receipt committed together (A4.1 durability). */
export interface LearnerAtomicWrite {
  readonly recordUpdates: readonly { readonly key: string; readonly record: LearnerSaveRecord }[];
  readonly recordDeletes: readonly string[];
  readonly operation?: {
    readonly operationId: OperationId;
    readonly stored: StoredOperation;
  };
}

export interface LearnerStorageBackend {
  getRecord(key: string): Promise<LearnerSaveRecord | null>;
  putRecord(key: string, record: LearnerSaveRecord): Promise<void>;
  deleteRecord(key: string): Promise<void>;
  listRecordKeys(): Promise<readonly string[]>;
  getOperation(operationId: OperationId): Promise<StoredOperation | null>;
  putOperation(operationId: OperationId, operation: StoredOperation): Promise<void>;
  runExclusive<T>(scopeKey: string, fn: () => Promise<T>): Promise<T>;
  commitAtomic(write: LearnerAtomicWrite): Promise<void>;
}

export function nowUtc(): IsoUtcInstant {
  return new Date().toISOString();
}
