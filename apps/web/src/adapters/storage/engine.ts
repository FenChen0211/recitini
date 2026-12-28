import {
  StorageConflictCode,
  type ContentVersion,
  type LearnerSaveRecord,
  type LearnerStoragePort,
  type LibraryArticleSummary,
  type ProgressVersion,
  type StorageCommand,
  type StorageResult,
  type StorageWriteAck,
  type TextDocumentId,
} from '@recitini/contracts';

import type { LearnerStorageBackend } from './backend.js';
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
      });
  }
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
    const existingOp = await this.backend.getOperation(command.operationId);
    if (existingOp) {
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
  }

  async deleteArticle(
    articleId: TextDocumentId,
    progressVersion: ProgressVersion,
  ): Promise<StorageResult<void>> {
    const keys = await this.backend.listRecordKeys();
    const matchKey = keys.find((key) => {
      const parsed = parseRecordStorageKey(key);
      return parsed?.articleId === articleId;
    });
    if (!matchKey) {
      return {
        ok: false,
        conflict: {
          code: StorageConflictCode.ArticleNotFound,
          message: 'Article not found.',
        },
      };
    }
    const record = await this.backend.getRecord(matchKey);
    if (!record) {
      return {
        ok: false,
        conflict: {
          code: StorageConflictCode.ArticleNotFound,
          message: 'Article not found.',
        },
      };
    }
    if (record.progressVersion !== progressVersion) {
      return {
        ok: false,
        conflict: {
          code: StorageConflictCode.StaleProgress,
          message: 'Progress version mismatch.',
          serverProgressVersion: record.progressVersion,
        },
      };
    }
    await this.backend.deleteRecord(matchKey);
    return { ok: true, value: undefined };
  }

  private async persistRecord(
    command: Extract<StorageCommand, { kind: 'persist_record' }>,
  ): Promise<StorageResult<StorageWriteAck>> {
    if (command.progressVersion !== command.record.progressVersion) {
      return {
        ok: false,
        conflict: {
          code: StorageConflictCode.PayloadMismatch,
          message: 'Command and record progress versions differ.',
        },
      };
    }

    const key = recordStorageKey(command.record.article.id, command.record.article.contentVersion);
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

    const savedVersion = nextProgressVersion(existing?.progressVersion ?? command.progressVersion);
    const saved: LearnerSaveRecord = {
      ...command.record,
      progressVersion: savedVersion,
    };
    await this.backend.putRecord(key, saved);
    return this.finishOperation(command, savedVersion);
  }

  private async saveDraft(
    command: Extract<StorageCommand, { kind: 'save_draft' }>,
  ): Promise<StorageResult<StorageWriteAck>> {
    const key = recordStorageKey(command.snapshot.articleId, command.snapshot.contentVersion);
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
    const saved: LearnerSaveRecord = {
      ...existing,
      learningSnapshot: command.snapshot,
      progressVersion: savedVersion,
    };
    await this.backend.putRecord(key, saved);
    return this.finishOperation(command, savedVersion);
  }

  private async commitRecall(
    command: Extract<StorageCommand, { kind: 'commit_recall' }>,
  ): Promise<StorageResult<StorageWriteAck>> {
    const key = recordStorageKey(command.result.articleId, command.result.contentVersion);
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
      recallResults: [...existing.recallResults, command.result],
      progressVersion: savedVersion,
    };
    await this.backend.putRecord(key, saved);
    return this.finishOperation(command, savedVersion);
  }

  private async finishOperation(
    command: StorageCommand,
    progressVersion: ProgressVersion,
  ): Promise<StorageResult<StorageWriteAck>> {
    const ack: StorageWriteAck = {
      progressVersion,
      savedAtUtc: nowUtc(),
    };
    await this.backend.putOperation(command.operationId, {
      fingerprint: commandFingerprint(command),
      ack,
    });
    return { ok: true, value: ack };
  }
}
