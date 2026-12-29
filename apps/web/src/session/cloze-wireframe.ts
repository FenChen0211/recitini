import type { TextDocument } from '@recitini/contracts';

import { excerptForRange } from '../features/library/segmentation-stub.js';

export interface WireframeClozeBlank {
  readonly blankId: string;
  readonly sentenceId: string;
  readonly prefix: string;
  readonly answer: string;
  readonly suffix: string;
}

function tokenizeForCloze(text: string, bodyLanguage: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) {
    return [];
  }
  if (bodyLanguage.startsWith('zh')) {
    return trimmed.split(/\s+/u).filter(Boolean);
  }
  return trimmed.split(/\s+/u).filter(Boolean);
}

/** Deterministic wireframe cloze until B2 selects real token spans. */
export function buildWireframeClozeBlanks(
  article: TextDocument,
  paragraphId: string,
  targetId: string,
): WireframeClozeBlank[] {
  const paragraph = article.paragraphs.find((item) => item.id === paragraphId);
  if (!paragraph) {
    return [];
  }
  const blanks: WireframeClozeBlank[] = [];
  let pick = targetId.length % 97;

  for (const sentenceId of paragraph.sentenceIds) {
    const sentence = article.sentences.find((item) => item.id === sentenceId);
    if (!sentence) {
      continue;
    }
    const text = excerptForRange(article.bodyText, sentence.range.start, sentence.range.end);
    const tokens = tokenizeForCloze(text, article.bodyLanguage);
    if (tokens.length === 0) {
      continue;
    }
    pick = (pick * 1664525 + 1013904223) >>> 0;
    const index = pick % tokens.length;
    const answer = tokens[index] ?? tokens[0];
    if (!answer) {
      continue;
    }
    const start = text.indexOf(answer);
    const prefix = start >= 0 ? text.slice(0, start) : '';
    const suffix = start >= 0 ? text.slice(start + answer.length) : '';
    blanks.push({
      blankId: `${targetId}:${sentenceId}:b0`,
      sentenceId,
      prefix,
      answer,
      suffix,
    });
  }
  return blanks;
}

export function normalizeClozeAnswer(text: string, bodyLanguage: string): string {
  const collapsed = text.trim().replace(/\s+/gu, ' ');
  if (bodyLanguage.startsWith('zh')) {
    return collapsed;
  }
  return collapsed.toLowerCase();
}

export function gradeClozeBlank(
  answer: string,
  learnerText: string,
  bodyLanguage: string,
): boolean {
  return (
    normalizeClozeAnswer(answer, bodyLanguage) === normalizeClozeAnswer(learnerText, bodyLanguage)
  );
}
