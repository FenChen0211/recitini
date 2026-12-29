import type { ContractsVersion } from './version.js';
import type {
  ContentVersion,
  InstanceGeneration,
  IsoUtcInstant,
  OperationId,
  ProgressVersion,
  RecallRoundId,
  TextDocumentId,
} from './ids.js';
import type { OriginalTextExposureEvent } from './evidence.js';
import type { ParagraphReview } from './paragraph-review.js';
import type { RecallResult } from './recall.js';
import type { SessionSnapshot } from './session-snapshot.js';
import type { TextDocument } from './text-document.js';
import type { CoverageCursorState, TokenFirstAttemptEvent } from './word-history.js';
export interface DailyActivitySummary {
  readonly localDay: string;
  readonly questionsCompleted: number;
  readonly effectiveSeconds: number;
  readonly distinctArticles: number;
  readonly distinctParagraphsPracticed: number;
}

export interface TokenMasteryCounters {
  readonly verifiedPositions: number;
  readonly pendingVerificationPositions: number;
}

/** Atomic learner record exchanged between web adapters and API (section 4 + 8). */
export interface LearnerSaveRecord {
  readonly formatVersion: ContractsVersion;
  readonly article: TextDocument;
  readonly learningSnapshot?: SessionSnapshot;
  readonly focusSnapshot?: SessionSnapshot;
  readonly paragraphReviews: readonly ParagraphReview[];
  readonly tokenFirstAttempts: readonly TokenFirstAttemptEvent[];
  /** Raw ended recall rounds; scheduling modules update `paragraphReviews` separately. */
  readonly recallResults: readonly RecallResult[];
  readonly dailySummaries: readonly DailyActivitySummary[];
  readonly mastery: TokenMasteryCounters;
  readonly coverage: CoverageCursorState;
  readonly exposureEvents: readonly OriginalTextExposureEvent[];
  readonly instanceGeneration: InstanceGeneration;
  readonly progressVersion: ProgressVersion;
}

export interface LibraryArticleSummary {
  readonly id: TextDocumentId;
  readonly contentVersion: ContentVersion;
  readonly title: string;
  readonly bodyLanguage: string;
  readonly paragraphCount: number;
  readonly progressVersion: ProgressVersion;
}

export const StorageConflictCode = {
  StaleGeneration: 'stale_generation',
  StaleProgress: 'stale_progress',
  DuplicateOperation: 'duplicate_operation',
  AlreadySettled: 'already_settled',
  PayloadMismatch: 'payload_mismatch',
  ArticleNotFound: 'article_not_found',
} as const;

export type StorageConflictCode = (typeof StorageConflictCode)[keyof typeof StorageConflictCode];

export interface StorageWriteAck {
  readonly progressVersion: ProgressVersion;
  readonly savedAtUtc: IsoUtcInstant;
}

export interface StorageConflict {
  readonly code: StorageConflictCode;
  readonly message: string;
  readonly serverProgressVersion?: ProgressVersion;
}

export type StorageResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly conflict: StorageConflict };

export interface SaveDraftCommand {
  readonly kind: 'save_draft';
  readonly operationId: OperationId;
  readonly instanceGeneration: InstanceGeneration;
  readonly progressVersion: ProgressVersion;
  readonly snapshot: SessionSnapshot;
}

export interface CommitRecallCommand {
  readonly kind: 'commit_recall';
  /** When supplied, persist the guided step and its time in the same transaction. */
  readonly completedSnapshot?: SessionSnapshot;
  readonly operationId: OperationId;
  readonly instanceGeneration: InstanceGeneration;
  readonly progressVersion: ProgressVersion;
  readonly result: RecallResult;
  readonly roundId: RecallRoundId;
}

export interface PersistLearnerRecordCommand {
  readonly kind: 'persist_record';
  readonly operationId: OperationId;
  readonly instanceGeneration: InstanceGeneration;
  readonly progressVersion: ProgressVersion;
  readonly record: LearnerSaveRecord;
}

export type StorageCommand = SaveDraftCommand | CommitRecallCommand | PersistLearnerRecordCommand;

/**
 * Cross-build storage port implemented by HTTP client, IndexedDB, and in-memory
 * test doubles (A4.1). Implementations must not silently fall back between targets.
 */
export interface LearnerStoragePort {
  listArticles(): Promise<readonly LibraryArticleSummary[]>;
  loadRecord(
    articleId: TextDocumentId,
    contentVersion: ContentVersion,
  ): Promise<LearnerSaveRecord | null>;
  execute(command: StorageCommand): Promise<StorageResult<StorageWriteAck>>;
  deleteArticle(
    articleId: TextDocumentId,
    progressVersion: ProgressVersion,
  ): Promise<StorageResult<void>>;
}
