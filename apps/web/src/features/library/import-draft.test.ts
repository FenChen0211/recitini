import { afterEach, describe, expect, it } from 'vitest';

import { clearImportDraft, readImportDraft, writeImportDraft } from './import-draft.js';

describe('import draft session storage', () => {
  afterEach(() => {
    clearImportDraft();
  });

  it('round-trips draft fields', () => {
    writeImportDraft({ title: 't', bodyText: 'hello', bodyLanguage: 'en' });
    expect(readImportDraft()).toEqual({ title: 't', bodyText: 'hello', bodyLanguage: 'en' });
  });
});
