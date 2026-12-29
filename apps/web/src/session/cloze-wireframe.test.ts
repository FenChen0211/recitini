import { describe, expect, it } from 'vitest';

import { ALIGNMENT_WIREFRAME_DOCUMENT } from '../features/route/alignment-fixture.js';
import {
  buildWireframeClozeBlanks,
  gradeClozeBlank,
  normalizeClozeAnswer,
} from './cloze-wireframe.js';

describe('buildWireframeClozeBlanks', () => {
  it('emits one blank per sentence in the paragraph', () => {
    const targetId = `${ALIGNMENT_WIREFRAME_DOCUMENT.id}:cloze-stub:p1`;
    const blanks = buildWireframeClozeBlanks(ALIGNMENT_WIREFRAME_DOCUMENT, 'p1', targetId);
    expect(blanks).toHaveLength(2);
    expect(blanks[0]?.answer.length).toBeGreaterThan(0);
  });
});

describe('gradeClozeBlank', () => {
  it('ignores English casing', () => {
    expect(gradeClozeBlank('Hello', 'hello', 'en')).toBe(true);
    expect(normalizeClozeAnswer('  Hello ', 'en')).toBe('hello');
  });
});
