import { describe, expect, it } from 'vitest';

import { REVIEW_RULES_VERSION, reviewPackageReady } from './index.js';

describe('@recitini/review', () => {
  it('is wired for later scheduling work', () => {
    expect(REVIEW_RULES_VERSION).toBe('0.0.0');
    expect(reviewPackageReady()).toBe(true);
  });
});
