import type { LearnerStoragePort } from '@recitini/contracts';

import { BUILTIN_DEMO_DOCUMENTS } from '../library/demo-articles.js';
import { routePlanForArticle } from './learning-snapshot.js';
import { firstIncompleteTargetId } from './route-progress.js';

export interface ContinueLearningTarget {
  readonly articleId: string;
  readonly contentVersion: string;
  readonly title: string;
  readonly step: number;
  readonly total: number;
}

export async function resolveContinueLearning(
  storage: LearnerStoragePort,
): Promise<ContinueLearningTarget | null> {
  const seen = new Set<string>();
  const candidates: { readonly id: string; readonly contentVersion: string }[] = [];

  const listed = await storage.listArticles();
  for (const item of listed) {
    const key = `${item.id}:${item.contentVersion}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    candidates.push({ id: item.id, contentVersion: item.contentVersion });
  }

  for (const demo of BUILTIN_DEMO_DOCUMENTS) {
    const key = `${demo.id}:${demo.contentVersion}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    candidates.push({ id: demo.id, contentVersion: demo.contentVersion });
  }

  for (const candidate of candidates) {
    const record = await storage.loadRecord(candidate.id, candidate.contentVersion);
    if (!record?.learningSnapshot) {
      continue;
    }
    const snapshot = record.learningSnapshot;
    const article = record.article;
    const plan = routePlanForArticle(article);
    const next =
      firstIncompleteTargetId(plan, snapshot.completedTargetIds) ?? snapshot.currentTargetId;
    const stepNode = plan.steps.find((item) => item.targetId === next);
    return {
      articleId: article.id,
      contentVersion: article.contentVersion,
      title: article.title,
      step: stepNode?.stepNumber ?? 1,
      total: plan.steps.length,
    };
  }

  return null;
}
