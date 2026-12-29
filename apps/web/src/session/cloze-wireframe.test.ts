import { describe, expect, it } from 'vitest';

import { buildTextDocumentStub } from '../features/library/segmentation-stub.js';
import { ALIGNMENT_WIREFRAME_DOCUMENT } from '../features/route/alignment-fixture.js';
import {
  buildWireframeClozeBlanks,
  gradeClozeBlank,
  normalizeClozeAnswer,
} from './cloze-wireframe.js';

describe('buildWireframeClozeBlanks', () => {
  it('skips punctuation-only targets and retains punctuation in answer text', () => {
    const article = buildTextDocumentStub({
      id: 'text',
      contentVersion: 'v1',
      bodyLanguage: 'en',
      title: 'Title',
      bodyText: '— memory.',
    });
    const blanks = buildWireframeClozeBlanks(article, 'p1', 'practice');
    expect(blanks).toMatchObject([{ prefix: '— ', answer: 'memory.' }]);
  });

  it('emits one blank per sentence in the paragraph', () => {
    const targetId = `${ALIGNMENT_WIREFRAME_DOCUMENT.id}:cloze-stub:p1`;
    const blanks = buildWireframeClozeBlanks(ALIGNMENT_WIREFRAME_DOCUMENT, 'p1', targetId);
    expect(blanks).toHaveLength(2);
    expect(blanks[0]?.answer.length).toBeGreaterThan(0);
  });
});

describe('gradeClozeBlank', () => {
  it.each([
    ['memory.', 'memory', 'en'],
    ['memory', '“MEMORY!”', 'en'],
    ['春天来了。', '春天来了', 'zh'],
    ['春天，来了！', '春 天 来 了', 'zh-CN'],
    ['Don’t forget.', "don't   forget", 'en'],
    ["we're ready", 'were ready', 'en'],
    ['New—York', 'New York', 'en'],
    ['你好，World！', '你好 world', 'zh'],
  ])('normalizes %s and %s only for grading', (answer, input, lang) => {
    expect(gradeClozeBlank(answer, input, lang)).toBe(true);
  });

  it('keeps word boundaries and rejects empty answers', () => {
    expect(gradeClozeBlank('New York', 'NewYork', 'en')).toBe(false);
    expect(gradeClozeBlank('memory.', 'mem.ory', 'en')).toBe(false);
    expect(gradeClozeBlank('。', '', 'zh')).toBe(false);
    expect(gradeClozeBlank('memory.', '...', 'en')).toBe(false);
  });

  it('ignores English casing', () => {
    expect(gradeClozeBlank('Hello', 'hello', 'en')).toBe(true);
    expect(normalizeClozeAnswer('  Hello ', 'en')).toBe('hello');
  });
});
