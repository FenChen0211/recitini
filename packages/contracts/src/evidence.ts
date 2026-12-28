import type {
  ContentVersion,
  ExposureInstanceId,
  IsoUtcInstant,
  ParagraphId,
  QuestionId,
  SentenceId,
} from './ids.js';

export interface OriginalTextScope {
  readonly contentVersion: ContentVersion;
  readonly paragraphIds: readonly ParagraphId[];
  readonly sentenceIds: readonly SentenceId[];
  readonly fullDocument: boolean;
}

/** Memory-evidence event when learners view source text or revealed answers. */
export interface OriginalTextExposureEvent {
  readonly exposureInstanceId: ExposureInstanceId;
  readonly contentVersion: ContentVersion;
  readonly scope: OriginalTextScope;
  readonly openedAtUtc: IsoUtcInstant;
  readonly closedAtUtc?: IsoUtcInstant;
  readonly sequence: number;
  readonly relatedQuestionId?: QuestionId;
  readonly eligibilityRulesVersion: string;
  readonly recoveryCoefficientAtLock: number;
}
