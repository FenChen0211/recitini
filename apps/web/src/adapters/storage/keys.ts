import type { ContentVersion, TextDocumentId } from '@recitini/contracts';

export function recordStorageKey(
  articleId: TextDocumentId,
  contentVersion: ContentVersion,
): string {
  return `${articleId}\u0000${contentVersion}`;
}

export function parseRecordStorageKey(
  key: string,
): { articleId: TextDocumentId; contentVersion: ContentVersion } | null {
  const split = key.split('\u0000');
  if (split.length !== 2 || !split[0] || !split[1]) {
    return null;
  }
  return { articleId: split[0], contentVersion: split[1] };
}

export function nextProgressVersion(current: string): string {
  const match = /^pv-(\d+)$/.exec(current);
  if (match?.[1]) {
    return `pv-${String(Number(match[1]) + 1)}`;
  }
  return `${current}-next`;
}
