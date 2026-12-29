import {
  B3_REVIEW_RULES_VERSION,
  CONTRACTS_VERSION,
  type ClozeSelectionRequest,
  type ClozeSelectionResult,
  type ReviewSettlementRequest,
  type ReviewSettlementResult,
} from '@recitini/contracts';

/** B3 scheduling rule version — independent from wire schema. */
export const REVIEW_RULES_VERSION = B3_REVIEW_RULES_VERSION;

/** Scaffold hook so apps can depend on the package before B2/B3 land. */
export function reviewPackageReady(): boolean {
  return CONTRACTS_VERSION.length > 0;
}

/** B2: select cloze targets from {@link ClozeSelectionRequest}. */
export const selectClozeTargets: (request: ClozeSelectionRequest) => ClozeSelectionResult = () => {
  throw new Error('B2 selectClozeTargets is not implemented');
};

/** B3: settle one formal paragraph recall round. */
export const settleParagraphReview: (
  request: ReviewSettlementRequest,
) => ReviewSettlementResult = () => {
  throw new Error('B3 settleParagraphReview is not implemented');
};
