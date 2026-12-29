import type { LearnerStoragePort, TargetId } from '@recitini/contracts';

import { BUILTIN_DEMO_DOCUMENTS } from '../library/demo-articles.js';
import { resolveContinueTargetId, sessionRoundView } from '../../session/session-round.js';
import { routePlanForArticle } from './learning-snapshot.js';
export interface ContinueLearningTarget {
  readonly articleId: string;
  readonly contentVersion: string;
  readonly title: string;
  readonly step: number;
  readonly total: number;
  readonly targetId: TargetId;
  readonly paused: boolean;
  readonly roundEnded: boolean;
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

  let latest: ContinueLearningTarget | null = null;
  let latestTime = -Infinity;
  for (const candidate of candidates) {
    const record = await storage.loadRecord(candidate.id, candidate.contentVersion);
    if (!record?.learningSnapshot) {
      continue;
    }
    const snapshot = record.learningSnapshot;
    const timestamp = Date.parse(snapshot.lastActivityAtUtc ?? '');
    const activity = Number.isFinite(timestamp) ? timestamp : -Infinity;
    // Use the existing stable library order only for ties or legacy snapshots.
    if (latest && activity <= latestTime) continue;
    latestTime = activity;
    const article = record.article;
    const plan = routePlanForArticle(article);
    const targetId = resolveContinueTargetId(snapshot);
    const stepNode = plan.steps.find((item) => item.targetId === targetId);
    const view = sessionRoundView(snapshot);
    latest = {
      articleId: article.id,
      contentVersion: article.contentVersion,
      title: article.title,
      step: stepNode?.stepNumber ?? 1,
      total: plan.steps.length,
      targetId,
      paused: view.paused,
      roundEnded: view.roundEnded && snapshot.unfinishedRetries?.[targetId] === undefined,
    };
  }

  return latest;
}
