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

export function writeImportDraft(draft: ImportDraft): void {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
}

export function clearImportDraft(): void {
  sessionStorage.removeItem(STORAGE_KEY);
}
