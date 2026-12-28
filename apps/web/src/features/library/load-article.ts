import type { LearnerStoragePort, TextDocument } from '@recitini/contracts';

import { findBuiltinDemo } from './demo-articles.js';

export async function loadArticleForLibrary(
  storage: LearnerStoragePort,
  articleId: string,
  contentVersion?: string,
): Promise<TextDocument | null> {
  const builtin = findBuiltinDemo(articleId);
  if (builtin) {
    return builtin;
  }
  if (contentVersion) {
    const record = await storage.loadRecord(articleId, contentVersion);
    return record?.article ?? null;
  }
  const summaries = await storage.listArticles();
  const summary = summaries.find((item) => item.id === articleId);
  if (!summary) {
    return null;
  }
  const record = await storage.loadRecord(articleId, summary.contentVersion);
  return record?.article ?? null;
}
