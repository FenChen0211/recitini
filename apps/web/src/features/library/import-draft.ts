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

// An edited submission needs a new operation ID but still targets the original import.
async function reconcileVersion(
  storage: LearnerStoragePort,
  previous: PersistLearnerRecordCommand,
) {
  const { id, contentVersion } = previous.record.article;
  const stored = await storage.loadRecord(id, contentVersion);
  if (!stored) return previous.progressVersion === 'pv-0' ? previous.progressVersion : null;
  if (stored.instanceGeneration !== previous.instanceGeneration) return null;
  if (stored.progressVersion === previous.progressVersion) return previous.progressVersion;

  // Only accept an advanced version if our exact operation received it.
  // Replaying the old command returns its receipt or fails the stale-version check.
  const receipt = await storage.execute(previous);
  return receipt.ok && receipt.value.progressVersion === stored.progressVersion
    ? stored.progressVersion
    : null;
}

export function useImportDraft() {
  const [draft, setDraft] = useState(readImportDraft);
  const [unsaved, setUnsaved] = useState(false);
  const [attempt, setAttempt] = useState<{
    submitted: ImportDraft;
    command: PersistLearnerRecordCommand;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [outcome, setOutcome] = useState<{
    submitted: ImportDraft;
    phase: 'failed' | 'conflict' | 'saved';
  } | null>(null);
  const phase = saving ? 'saving' : outcome?.submitted === draft ? outcome.phase : 'idle';
  const previous = attempt?.command;
  const unchanged = attempt?.submitted === draft;

  async function save(storage: LearnerStoragePort, article: TextDocument) {
    if (!draft || saving || phase === 'saved') return;
    setSaving(true);
    try {
      let command = unchanged ? previous : undefined;
      if (!command) {
        const version = previous ? await reconcileVersion(storage, previous) : 'pv-0';
        if (version === null) {
          setOutcome({ submitted: draft, phase: 'conflict' });
          return;
        }
        const instanceGeneration = previous?.instanceGeneration ?? 'gen-' + crypto.randomUUID();
        const record = createEmptyLearnerRecord(article, instanceGeneration, version);
        command = {
          kind: 'persist_record',
          operationId: 'op-import-' + crypto.randomUUID(),
          instanceGeneration,
          progressVersion: version,
          record,
        };
        setAttempt({ submitted: draft, command });
      }
      const result = await storage.execute(command);
      setOutcome({ submitted: draft, phase: result.ok ? 'saved' : 'conflict' });
    } catch {
      setOutcome({ submitted: draft, phase: 'failed' });
    } finally {
      setSaving(false);
    }
  }

  function update(next: ImportDraft) {
    setDraft(next);
    setUnsaved(!writeImportDraft(next));
  }
  function clear() {
    setAttempt(null);
    setOutcome(null);
    clearImportDraft();
    setDraft(null);
    setUnsaved(false);
  }
  return {
    draft,
    unsaved,
    update,
    clear,
    phase,
    save,
    article: unchanged ? previous?.record.article : undefined,
    articleId: previous?.record.article.id,
  };
}

export type DraftSession = ReturnType<typeof useImportDraft>;
