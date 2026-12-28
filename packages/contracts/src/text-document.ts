import type {
  ContentVersion,
  ParagraphId,
  SentenceId,
  TextDocumentId,
  TokenSpanId,
} from './ids.js';

/** Character offsets into `bodyText` using UTF-16 code units. */
export interface SourceRange {
  readonly start: number;
  readonly end: number;
}

export interface SegmentationProfileRef {
  readonly profileId: string;
  readonly version: string;
}

export interface TokenSpan {
  readonly id: TokenSpanId;
  readonly paragraphId: ParagraphId;
  readonly sentenceId: SentenceId;
  readonly range: SourceRange;
  /** Literal slice from `bodyText` at `range`; used for display and grading. */
  readonly text: string;
}

export interface Sentence {
  readonly id: SentenceId;
  readonly paragraphId: ParagraphId;
  readonly range: SourceRange;
  readonly tokenIds: readonly TokenSpanId[];
}

export interface Paragraph {
  readonly id: ParagraphId;
  readonly range: SourceRange;
  readonly sentenceIds: readonly SentenceId[];
}

/**
 * Structured article for practice and persistence. Paragraph and sentence IDs stay
 * stable for a given `contentVersion`.
 */
export interface TextDocument {
  readonly id: TextDocumentId;
  readonly contentVersion: ContentVersion;
  readonly title: string;
  /** BCP-47 tag or `und` when unknown at import time. */
  readonly bodyLanguage: string;
  readonly bodyText: string;
  readonly segmentation: SegmentationProfileRef;
  readonly paragraphs: readonly Paragraph[];
  readonly sentences: readonly Sentence[];
  readonly tokens: readonly TokenSpan[];
}
