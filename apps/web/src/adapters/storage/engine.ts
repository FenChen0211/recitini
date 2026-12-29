import {
  PracticeMode,
  StorageConflictCode,
  type ContentVersion,
  type LearnerSaveRecord,
  type LearnerStoragePort,
  type LibraryArticleSummary,
  type ProgressVersion,
  type StorageCommand,
  type StorageResult,
  type SessionSnapshot,
  type StorageWriteAck,
  type TextDocumentId,
} from '@recitini/contracts';

import type { LearnerStorageBackend, StoredOperation } from './backend.js';
import { nowUtc } from './backend.js';
import { nextProgressVersion, parseRecordStorageKey, recordStorageKey } from './keys.js';

function commandFingerprint(command: StorageCommand): string {
  switch (command.kind) {
    case 'persist_record':
      return JSON.stringify({
        kind: command.kind,
        instanceGeneration: command.instanceGeneration,
        record: command.record,
      });
    case 'save_draft':
      return JSON.stringify({
        kind: command.kind,
        instanceGeneration: command.instanceGeneration,
        snapshot: command.snapshot,
      });
    case 'commit_recall':
      return JSON.stringify({
        kind: command.kind,
        instanceGeneration: command.instanceGeneration,
        roundId: command.roundId,
        result: command.result,
        completedSnapshot: command.completedSnapshot,
      });
  }
}

function articleLockKey(articleId: TextDocumentId): string {
  return `article:${articleId}`;
}

function pickCanonicalRecord(records: readonly LearnerSaveRecord[]): LearnerSaveRecord {
  return records.reduce((best, record) =>
    record.article.contentVersion.localeCompare(best.article.contentVersion) > 0 ? record : best,
  );
}

function applyDraftSnapshot(
  existing: LearnerSaveRecord,
  snapshot: SessionSnapshot,
  progressVersion: ProgressVersion,
): LearnerSaveRecord {
  if (snapshot.mode === PracticeMode.Focus) {
    return {
      ...existing,
      focusSnapshot: snapshot,
      progressVersion,
    };
  }
  return {
    ...existing,
    learningSnapshot: snapshot,
    progressVersion,
  };
}

function toSummary(record: LearnerSaveRecord): LibraryArticleSummary {
  return {
    id: record.article.id,
    contentVersion: record.article.contentVersion,
    title: record.article.title,
    bodyLanguage: record.article.bodyLanguage,
    paragraphCount: record.article.paragraphs.length,
    progressVersion: record.progressVersion,
  };
}

function resolveIdempotentAck(
  command: StorageCommand,
  existingOp: StoredOperation,
): StorageResult<StorageWriteAck> {
  const fingerprint = commandFingerprint(command);
  if (existingOp.fingerprint !== fingerprint) {
    return {
      ok: false,
      conflict: {
        code: StorageConflictCode.PayloadMismatch,
        message: 'Operation ID was reused with different payload.',
      },
    };
  }
  return { ok: true, value: existingOp.ack };
}

export class LearnerStorageEngine implements LearnerStoragePort {
  constructor(private readonly backend: LearnerStorageBackend) {}

  async listArticles(): Promise<readonly LibraryArticleSummary[]> {
    const keys = await this.backend.listRecordKeys();
    const summaries: LibraryArticleSummary[] = [];
    for (const key of keys) {
      const record = await this.backend.getRecord(key);
      if (record) {
        summaries.push(toSummary(record));
      }
    }
    return summaries.sort((a, b) => a.title.localeCompare(b.title));
  }

  async loadRecord(
    articleId: TextDocumentId,
    contentVersion: ContentVersion,
  ): Promise<LearnerSaveRecord | null> {
    return this.backend.getRecord(recordStorageKey(articleId, contentVersion));
  }

  async execute(command: StorageCommand): Promise<StorageResult<StorageWriteAck>> {
    return this.backend.runExclusive(`operation:${command.operationId}`, async () => {
      const existingOp = await this.backend.getOperation(command.operationId);
      if (existingOp) {
        return resolveIdempotentAck(command, existingOp);
      }

      switch (command.kind) {
        case 'persist_record':
          return this.persistRecord(command);
        case 'save_draft':
          return this.saveDraft(command);
        case 'commit_recall':
          return this.commitRecall(command);
        default: {
          const _exhaustive: never = command;
          return _exhaustive;
        }
      }
    });
  }

  async deleteArticle(
    articleId: TextDocumentId,
    progressVersion: ProgressVersion,
  ): Promise<StorageResult<void>> {
    return this.backend.runExclusive(articleLockKey(articleId), async () => {
      const keys = await this.backend.listRecordKeys();
      const matchingKeys = keys.filter((key) => {
        const parsed = parseRecordStorageKey(key);
        return parsed?.articleId === articleId;
      });
      if (matchingKeys.length === 0) {
        return {
          ok: false,
          conflict: {
            code: StorageConflictCode.ArticleNotFound,
            message: 'Article not found.',
          },
        };
      }

      const records: LearnerSaveRecord[] = [];
      for (const key of matchingKeys) {
        const record = await this.backend.getRecord(key);
        if (!record) {
          return {
            ok: false,
            conflict: {
              code: StorageConflictCode.ArticleNotFound,
              message: 'Article not found.',
            },
          };
        }
        records.push(record);
      }

      const canonical = pickCanonicalRecord(records);
      if (canonical.progressVersion !== progressVersion) {
        return {
          ok: false,
          conflict: {
            code: StorageConflictCode.StaleProgress,
            message: 'Progress version mismatch.',
            serverProgressVersion: canonical.progressVersion,
          },
        };
      }

      await this.backend.commitAtomic({ recordUpdates: [], recordDeletes: matchingKeys });
      return { ok: true, value: undefined };
    });
  }

  private async persistRecord(
    command: Extract<StorageCommand, { kind: 'persist_record' }>,
  ): Promise<StorageResult<StorageWriteAck>> {
    const key = recordStorageKey(command.record.article.id, command.record.article.contentVersion);
    return this.backend.runExclusive(articleLockKey(command.record.article.id), async () => {
      const racedOp = await this.backend.getOperation(command.operationId);
      if (racedOp) {
        return resolveIdempotentAck(command, racedOp);
      }

      if (command.progressVersion !== command.record.progressVersion) {
        return {
          ok: false,
          conflict: {
            code: StorageConflictCode.PayloadMismatch,
            message: 'Command and record progress versions differ.',
          },
        };
      }
      if (command.instanceGeneration !== command.record.instanceGeneration) {
        return {
          ok: false,
          conflict: {
            code: StorageConflictCode.PayloadMismatch,
            message: 'Command and record instance generations differ.',
          },
        };
      }

      const existing = await this.backend.getRecord(key);

      if (existing && existing.instanceGeneration !== command.instanceGeneration) {
        return {
          ok: false,
          conflict: {
            code: StorageConflictCode.StaleGeneration,
            message: 'Instance generation mismatch.',
          },
        };
      }
      if (existing && existing.progressVersion !== command.progressVersion) {
        return {
          ok: false,
          conflict: {
            code: StorageConflictCode.StaleProgress,
            message: 'Progress version mismatch.',
            serverProgressVersion: existing.progressVersion,
          },
        };
      }

      const savedVersion = nextProgressVersion(
        existing?.progressVersion ?? command.progressVersion,
      );
      const saved: LearnerSaveRecord = {
        ...command.record,
        progressVersion: savedVersion,
      };
      return this.commitSuccess(command, key, saved, savedVersion);
    });
  }

  private async saveDraft(
    command: Extract<StorageCommand, { kind: 'save_draft' }>,
  ): Promise<StorageResult<StorageWriteAck>> {
    const key = recordStorageKey(command.snapshot.articleId, command.snapshot.contentVersion);
    return this.backend.runExclusive(articleLockKey(command.snapshot.articleId), async () => {
      const racedOp = await this.backend.getOperation(command.operationId);
      if (racedOp) {
        return resolveIdempotentAck(command, racedOp);
      }

      const existing = await this.backend.getRecord(key);
      if (!existing) {
        return {
          ok: false,
          conflict: {
            code: StorageConflictCode.ArticleNotFound,
            message: 'Persist the article before saving a draft.',
          },
        };
      }
      if (existing.instanceGeneration !== command.instanceGeneration) {
        return {
          ok: false,
          conflict: {
            code: StorageConflictCode.StaleGeneration,
            message: 'Instance generation mismatch.',
          },
        };
      }
      if (existing.progressVersion !== command.progressVersion) {
        return {
          ok: false,
          conflict: {
            code: StorageConflictCode.StaleProgress,
            message: 'Progress version mismatch.',
            serverProgressVersion: existing.progressVersion,
          },
        };
      }

      const savedVersion = nextProgressVersion(existing.progressVersion);
      const saved = applyDraftSnapshot(existing, command.snapshot, savedVersion);
      return this.commitSuccess(command, key, saved, savedVersion);
    });
  }

  private async commitRecall(
    command: Extract<StorageCommand, { kind: 'commit_recall' }>,
  ): Promise<StorageResult<StorageWriteAck>> {
    const key = recordStorageKey(command.result.articleId, command.result.contentVersion);
    return this.backend.runExclusive(articleLockKey(command.result.articleId), async () => {
      const racedOp = await this.backend.getOperation(command.operationId);
      if (racedOp) {
        return resolveIdempotentAck(command, racedOp);
      }

      const existing = await this.backend.getRecord(key);
      if (!existing) {
        return {
          ok: false,
          conflict: {
            code: StorageConflictCode.ArticleNotFound,
            message: 'Article not found.',
          },
        };
      }
      if (existing.instanceGeneration !== command.instanceGeneration) {
        return {
          ok: false,
          conflict: {
            code: StorageConflictCode.StaleGeneration,
            message: 'Instance generation mismatch.',
          },
        };
      }
      if (existing.progressVersion !== command.progressVersion) {
        return {
          ok: false,
          conflict: {
            code: StorageConflictCode.StaleProgress,
            message: 'Progress version mismatch.',
            serverProgressVersion: existing.progressVersion,
          },
        };
      }
      const snapshot = command.completedSnapshot;
      if (
        snapshot &&
        (snapshot.articleId !== command.result.articleId ||
          snapshot.contentVersion !== command.result.contentVersion ||
          snapshot.mode === PracticeMode.Focus)
      ) {
        return {
          ok: false,
          conflict: {
            code: StorageConflictCode.PayloadMismatch,
            message: 'Incompatible recall snapshot.',
          },
        };
      }
      if (command.roundId !== command.result.roundId) {
        return {
          ok: false,
          conflict: {
            code: StorageConflictCode.PayloadMismatch,
            message: 'Round ID mismatch.',
          },
        };
      }
      if (existing.recallResults.some((item) => item.roundId === command.roundId)) {
        return {
          ok: false,
          conflict: {
            code: StorageConflictCode.AlreadySettled,
            message: 'Recall round already stored.',
          },
        };
      }

      const savedVersion = nextProgressVersion(existing.progressVersion);
      const saved: LearnerSaveRecord = {
        ...existing,
        ...(snapshot && { learningSnapshot: snapshot }),
        recallResults: [...existing.recallResults, command.result],
        progressVersion: savedVersion,
      };
      return this.commitSuccess(command, key, saved, savedVersion);
    });
  }

  private async commitSuccess(
    command: StorageCommand,
    recordKey: string,
    saved: LearnerSaveRecord,
    progressVersion: ProgressVersion,
  ): Promise<StorageResult<StorageWriteAck>> {
    const ack: StorageWriteAck = {
      progressVersion,
      savedAtUtc: nowUtc(),
    };
    await this.backend.commitAtomic({
      recordUpdates: [{ key: recordKey, record: saved }],
      recordDeletes: [],
      operation: {
        operationId: command.operationId,
        stored: {
          fingerprint: commandFingerprint(command),
          ack,
        },
      },
    });
    return { ok: true, value: ack };
  }
}
