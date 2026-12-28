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

export interface LearnerStorageBackend {
  getRecord(key: string): Promise<LearnerSaveRecord | null>;
  putRecord(key: string, record: LearnerSaveRecord): Promise<void>;
  deleteRecord(key: string): Promise<void>;
  listRecordKeys(): Promise<readonly string[]>;
  getOperation(operationId: OperationId): Promise<StoredOperation | null>;
  putOperation(operationId: OperationId, operation: StoredOperation): Promise<void>;
}

export function nowUtc(): IsoUtcInstant {
  return new Date().toISOString();
}
