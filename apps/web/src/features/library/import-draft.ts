import { useState } from 'react';

const STORAGE_KEY = 'recitini-import-draft-v1';

export interface ImportDraft {
  readonly title: string;
  readonly bodyText: string;
  readonly bodyLanguage: string;
}

export function readImportDraft(): ImportDraft | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as ImportDraft;
    if (
      typeof parsed.title !== 'string' ||
      typeof parsed.bodyText !== 'string' ||
      typeof parsed.bodyLanguage !== 'string'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeImportDraft(draft: ImportDraft): boolean {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function clearImportDraft(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // A committed article must not be retried just because cleanup was blocked.
  }
}

export function useImportDraft() {
  const [draft, setDraft] = useState(readImportDraft);
  const [unsaved, setUnsaved] = useState(false);
  function update(next: ImportDraft) {
    setDraft(next);
    setUnsaved(!writeImportDraft(next));
  }
  function clear() {
    clearImportDraft();
    setDraft(null);
    setUnsaved(false);
  }
  return { draft, unsaved, update, clear };
}

export type DraftSession = ReturnType<typeof useImportDraft>;
