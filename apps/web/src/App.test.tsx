import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { createMemoryLearnerStorage } from './adapters/storage/index.js';
import { App } from './App';
import { clearImportDraft } from './features/library/import-draft.js';

describe('App (A1 library shell)', () => {
  afterEach(() => {
    cleanup();
    clearImportDraft();
  });

  it('renders English home with paragraph-two demo link', () => {
    window.history.pushState({}, '', '/?lang=en');
    const storage = createMemoryLearnerStorage();
    render(<App storage={storage} />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/memorize long passages/i);
    const openP2 = screen.getByRole('link', { name: /open paragraph 2/i });
    expect(openP2.getAttribute('href')).toContain('paragraph=p2');
    expect(openP2.getAttribute('href')).toContain('lang=en');
  });

});
