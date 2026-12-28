import type {
  ContentVersion,
  Paragraph,
  Sentence,
  TextDocument,
  TextDocumentId,
  TokenSpan,
} from '@recitini/contracts';

/** Wireframe segmentation until B1 replaces this. */
export const SEGMENTATION_STUB_PROFILE = {
  profileId: 'wireframe-stub-v1',
  version: '1',
} as const;

function splitSentencesInParagraph(paragraphText: string): string[] {
  const trimmed = paragraphText.trim();
  if (!trimmed) {
    return [];
  }
  const parts = trimmed
    .split(/(?<=[。！？.!?])\s*/u)
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [trimmed];
}

export function segmentBodyTextStub(bodyText: string): {
  readonly bodyText: string;
  readonly paragraphs: Paragraph[];
  readonly sentences: Sentence[];
  readonly tokens: readonly TokenSpan[];
} {
  const body = bodyText.replace(/\r\n/g, '\n');
  const paragraphChunks = body
    .split(/\n\n+/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);
  const paragraphs: Paragraph[] = [];
  const sentences: Sentence[] = [];
  let cursor = 0;

  for (const chunk of paragraphChunks) {
    const pStart = body.indexOf(chunk, cursor);
    if (pStart < 0) {
      continue;
    }
    const pEnd = pStart + chunk.length;
    cursor = pEnd;
    const paragraphIndex = paragraphs.length + 1;
    const paragraphId = `p${String(paragraphIndex)}`;

    const sentenceTexts = splitSentencesInParagraph(chunk);
    const sentenceIds: string[] = [];
    let sentenceCursor = pStart;

    for (const sentenceText of sentenceTexts) {
      const sStart = body.indexOf(sentenceText, sentenceCursor);
      if (sStart < 0) {
        continue;
      }
      const sEnd = sStart + sentenceText.length;
      sentenceCursor = sEnd;
      const sentenceIndex = sentenceIds.length + 1;
      const sentenceId = `${paragraphId}-s${String(sentenceIndex)}`;
      sentenceIds.push(sentenceId);
      sentences.push({
        id: sentenceId,
        paragraphId,
        range: { start: sStart, end: sEnd },
        tokenIds: [],
      });
    }

    paragraphs.push({
      id: paragraphId,
      range: { start: pStart, end: pEnd },
      sentenceIds,
    });
  }

  return { bodyText: body, paragraphs, sentences, tokens: [] };
}

export function buildTextDocumentStub(input: {
  readonly id: TextDocumentId;
  readonly contentVersion: ContentVersion;
  readonly title: string;
  readonly bodyLanguage: string;
  readonly bodyText: string;
}): TextDocument {
  const segmented = segmentBodyTextStub(input.bodyText);
  return {
    id: input.id,
    contentVersion: input.contentVersion,
    title: input.title,
    bodyLanguage: input.bodyLanguage,
    bodyText: segmented.bodyText,
    segmentation: SEGMENTATION_STUB_PROFILE,
    paragraphs: segmented.paragraphs,
    sentences: segmented.sentences,
    tokens: segmented.tokens,
  };
}

export function excerptForRange(bodyText: string, start: number, end: number): string {
  return bodyText.slice(start, end);
}
