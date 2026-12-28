import {
  createEmptyLearnerRecord,
  type LearnerStoragePort,
  type PersistLearnerRecordCommand,
  type TextDocument,
} from '@recitini/contracts';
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
  // Keep the exact payload for retries, even if the preview unmounts.
  const [attempt, setAttempt] = useState<{
    command: PersistLearnerRecordCommand;
    phase: 'saving' | 'failed' | 'saved';
  } | null>(null);
  const phase = attempt?.phase ?? 'idle';

  async function save(storage: LearnerStoragePort, article: TextDocument) {
    if (phase === 'saving' || phase === 'saved') return;
    let command = attempt?.command;
    if (!command) {
      const instanceGeneration = 'gen-' + crypto.randomUUID();
      const record = createEmptyLearnerRecord(article, instanceGeneration, 'pv-0');
      command = {
        kind: 'persist_record',
        operationId: 'op-import-' + crypto.randomUUID(),
        instanceGeneration,
        progressVersion: record.progressVersion,
        record,
      };
    }
    setAttempt({ command, phase: 'saving' });
    let ok = false;
    try {
      ok = (await storage.execute(command)).ok;
    } catch {
      // A retry must replay the same command if the acknowledgement was lost.
    }
    // An edit or a new submission supersedes this attempt.
    setAttempt((active) =>
      active?.command === command ? { ...active, phase: ok ? 'saved' : 'failed' } : active,
    );
  }

  function update(next: ImportDraft) {
    setAttempt(null);
    setDraft(next);
    setUnsaved(!writeImportDraft(next));
  }
  function clear() {
    setAttempt(null);
    clearImportDraft();
    setDraft(null);
    setUnsaved(false);
  }
  return { draft, unsaved, update, clear, phase, save, article: attempt?.command.record.article };
}

export type DraftSession = ReturnType<typeof useImportDraft>;
