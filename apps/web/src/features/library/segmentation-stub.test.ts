import { describe, expect, it } from 'vitest';

import { buildTextDocumentStub, segmentBodyTextStub } from './segmentation-stub.js';

describe('segmentation stub', () => {
  it('splits paragraphs on blank lines and sentences on punctuation', () => {
    const body = '第一句。第二句！\n\n第二段只有一句。';
    const segmented = segmentBodyTextStub(body);
    expect(segmented.paragraphs).toHaveLength(2);
    expect(segmented.sentences).toHaveLength(3);
  });

  it('builds a TextDocument with stable paragraph ids', () => {
    const doc = buildTextDocumentStub({
      id: 'article-test',
      contentVersion: 'cv-1',
      title: 't',
      bodyLanguage: 'zh',
      bodyText: 'A。\n\nB。',
    });
    expect(doc.paragraphs.map((p) => p.id)).toEqual(['p1', 'p2']);
  });
});
