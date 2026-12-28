/** Shared schema version — bump when wire formats change. */
export const CONTRACTS_VERSION = '0.0.0' as const;

export type TextDocumentId = string;
export type ContentVersion = string;
export type ParagraphId = string;

/**
 * Minimal article shape. Expand with paragraphs and sentences in a dedicated
 * contracts PR aligned with development plan section 4.
 */
export interface TextDocument {
  id: TextDocumentId;
  contentVersion: ContentVersion;
  title: string;
  bodyLanguage: string;
  paragraphIds: readonly ParagraphId[];
}

/** Placeholder for API and client error envelopes. */
export interface ApiErrorBody {
  code: string;
  message: string;
  contractsVersion: typeof CONTRACTS_VERSION;
}
