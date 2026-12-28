import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { createMemoryLearnerStorage } from './adapters/storage/index.js';
import { App } from './App';
import { clearImportDraft, writeImportDraft } from './features/library/import-draft.js';

describe('App (A1 library shell)', () => {
  afterEach(() => {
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

  it('keeps import draft when toggling UI language', () => {
    writeImportDraft({ title: 'keep', bodyText: 'draft text', bodyLanguage: 'zh' });
    window.history.pushState({}, '', '/import?lang=en');
    const storage = createMemoryLearnerStorage();
    render(<App storage={storage} />);

    expect(screen.getByDisplayValue('draft text')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /中文界面/ }));
    expect(screen.getByDisplayValue('draft text')).toBeTruthy();
  });
});
