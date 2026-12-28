import { CONTRACTS_VERSION } from '@recitini/contracts';

/** B3 scheduling rule version — independent from wire schema. */
export const REVIEW_RULES_VERSION = '0.0.0' as const;

/** Scaffold hook so apps can depend on the package before B3 lands. */
export function reviewPackageReady(): boolean {
  return CONTRACTS_VERSION.length > 0;
}
