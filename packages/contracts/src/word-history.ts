import type {
  ContentVersion,
  IsoUtcInstant,
  LearningEventId,
  LocalCalendarDay,
  ParagraphId,
  QuestionInstanceId,
} from './ids.js';
import type { BlankFirstResult, InputMethod } from './questions.js';
import type { SourceRange } from './text-document.js';

export interface TokenFirstAttemptEvent {
  readonly eventId: LearningEventId;
  readonly contentVersion: ContentVersion;
  readonly paragraphId: ParagraphId;
  readonly range: SourceRange;
  readonly localDay: LocalCalendarDay;
  readonly atUtc: IsoUtcInstant;
  readonly sequence: number;
  readonly questionInstanceId: QuestionInstanceId;
  readonly intendedInputMethod: InputMethod;
  readonly actualInputMethod: InputMethod;
  readonly result: BlankFirstResult;
}

export interface CoverageCursorState {
  readonly contentVersion: ContentVersion;
  readonly cursor: number;
  readonly rulesVersion: string;
}
