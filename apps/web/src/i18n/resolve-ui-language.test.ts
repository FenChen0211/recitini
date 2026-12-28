import { describe, expect, it } from 'vitest';

import { resolveUiLanguage, withUiLanguageSearch } from './resolve-ui-language.js';

describe('resolveUiLanguage', () => {
  it('reads lang from search params', () => {
    expect(resolveUiLanguage('?lang=en')).toBe('en');
    expect(resolveUiLanguage('?foo=1&lang=zh')).toBe('zh');
    expect(resolveUiLanguage('?lang=xx', 'en')).toBe('en');
  });
});

describe('withUiLanguageSearch', () => {
  it('sets lang while preserving other params', () => {
    expect(withUiLanguageSearch('?paragraph=p2', 'en')).toBe('?paragraph=p2&lang=en');
  });
});
