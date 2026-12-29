import type { TargetDraftState, TargetId, TextDocument } from '@recitini/contracts';

import { excerptForRange } from '../library/segmentation-stub.js';

export interface SortCard {
  readonly id: string;
  readonly text: string;
}

function seedFromString(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash || 1;
}

function shuffleDeterministic<T>(items: readonly T[], seed: string): T[] {
  const copy = [...items];
  let state = seedFromString(seed);
  for (let i = copy.length - 1; i > 0; i -= 1) {
    state = (state * 1664525 + 1013904223) >>> 0;
    const j = state % (i + 1);
    const atI = copy[i];
    const atJ = copy[j];
    if (atI === undefined || atJ === undefined) {
      break;
    }
    copy[i] = atJ;
    copy[j] = atI;
  }
  return copy;
}

export function paragraphSortCards(article: TextDocument, targetId: string): SortCard[] {
  const cards = article.paragraphs.map((paragraph) => ({
    id: paragraph.id,
    text: excerptForRange(article.bodyText, paragraph.range.start, paragraph.range.end),
  }));
  return shuffleDeterministic(cards, `${targetId}:paragraphs`);
}

export function sentenceSortCards(
  article: TextDocument,
  paragraphId: string,
  targetId: string,
): SortCard[] {
  const paragraph = article.paragraphs.find((item) => item.id === paragraphId);
  if (!paragraph) {
    return [];
  }
  const cards = paragraph.sentenceIds.flatMap((sentenceId) => {
    const sentence = article.sentences.find((item) => item.id === sentenceId);
    if (!sentence) {
      return [];
    }
    return [
      {
        id: sentence.id,
        text: excerptForRange(article.bodyText, sentence.range.start, sentence.range.end),
      },
    ];
  });
  return shuffleDeterministic(cards, `${targetId}:sentences`);
}

export function isOrderCorrect(
  cards: readonly SortCard[],
  canonicalIds: readonly string[],
): boolean {
  if (cards.length !== canonicalIds.length) {
    return false;
  }
  // IDs establish which cards belong to the exercise. Only their text is visible.
  const remaining = new Map(cards.map((card) => [card.id, card.text]));
  if (remaining.size !== cards.length) return false;
  return canonicalIds.every((id, index) => {
    const expected = remaining.get(id);
    return expected !== undefined && expected === cards[index]?.text && remaining.delete(id);
  });
}

export function moveCard(cards: readonly SortCard[], index: number, direction: -1 | 1): SortCard[] {
  const nextIndex = index + direction;
  if (nextIndex < 0 || nextIndex >= cards.length) {
    return [...cards];
  }
  const copy = [...cards];
  const atIndex = copy[index];
  const atNext = copy[nextIndex];
  if (atIndex === undefined || atNext === undefined) {
    return copy;
  }
  copy[index] = atNext;
  copy[nextIndex] = atIndex;
  return copy;
}

export function applySortOrder(
  cards: readonly SortCard[],
  orderedIds: readonly string[] | undefined,
) {
  if (!orderedIds?.length || orderedIds.length !== cards.length) {
    return [...cards];
  }
  const byId = new Map(cards.map((card) => [card.id, card]));
  const ordered = orderedIds
    .map((id) => byId.get(id))
    .filter((card): card is SortCard => card !== undefined);
  return ordered.length === cards.length ? ordered : [...cards];
}

export function sortDraftFromCards(
  targetId: TargetId,
  cards: readonly SortCard[],
): TargetDraftState {
  const questionInstanceId = `wireframe-sort:${targetId}`;
  return {
    questionInstanceId,
    consecutiveHints: 0,
    submission: {
      questionInstanceId,
      questionId: targetId,
      orderedCardIds: cards.map((card) => card.id),
    },
  };
}

export function recallDraftFromText(targetId: TargetId, text: string): TargetDraftState {
  const questionInstanceId = `wireframe-recall:${targetId}`;
  return {
    questionInstanceId,
    consecutiveHints: 0,
    submission: {
      questionInstanceId,
      questionId: targetId,
      recallText: text,
    },
  };
}
