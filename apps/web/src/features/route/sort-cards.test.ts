import { describe, expect, it } from 'vitest';

import { buildTextDocumentStub } from '../library/segmentation-stub.js';
import { isOrderCorrect, paragraphSortCards, sentenceSortCards } from './sort-cards.js';

const article = buildTextDocumentStub({
  id: 'repeated',
  contentVersion: 'v1',
  title: 'Repetition',
  bodyLanguage: 'en',
  bodyText: 'Refrain.\n\nVerse.\n\nRefrain.\n\n再见。你好。再见。',
});

describe.each([
  {
    kind: 'paragraph',
    cards: paragraphSortCards(article, 'paragraphs'),
    ids: ['p1', 'p2', 'p3', 'p4'],
  },
  {
    kind: 'sentence',
    cards: sentenceSortCards(article, 'p4', 'sentences'),
    ids: ['p4-s1', 'p4-s2', 'p4-s3'],
  },
])('$kind sorting', ({ cards, ids }) => {
  function check(order: number[]) {
    const arranged = order.map((index) => {
      const card = cards.find((item) => item.id === ids[index]);
      if (!card) throw new Error('Missing test card');
      return card;
    });
    return isOrderCorrect(arranged, ids);
  }

  const tail = ids.length === 4 ? [3] : [];
  it('accepts swapping identical cards', () => {
    expect(check([2, 1, 0, ...tail])).toBe(true);
  });

  it('requires distinct content in order and each original card exactly once', () => {
    expect(check([0, 1, 2, ...tail])).toBe(true);
    expect(check([1, 0, 2, ...tail])).toBe(false);
    expect(check([0, 1, 0, ...tail])).toBe(false);
    expect(check([0, 1, ...tail])).toBe(false);
  });
});
