import type { TextDocument } from './text-document.js';
import type { LearnerSaveRecord } from './persistence.js';
import { CONTRACTS_VERSION } from './version.js';

/** Default empty learner record — no scheduling or scoring side effects. */
export function createEmptyLearnerRecord(
  article: TextDocument,
  instanceGeneration: string,
  progressVersion = 'pv-0',
): LearnerSaveRecord {
  return {
    formatVersion: CONTRACTS_VERSION,
    article,
    paragraphReviews: [],
    tokenFirstAttempts: [],
    recallResults: [],
    dailySummaries: [],
    mastery: { verifiedPositions: 0, pendingVerificationPositions: 0 },
    coverage: {
      contentVersion: article.contentVersion,
      cursor: 0,
      rulesVersion: 'unset',
    },
    exposureEvents: [],
    instanceGeneration,
    progressVersion,
  };
}
