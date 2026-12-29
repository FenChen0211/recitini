import type {
  ContentVersion,
  LocalCalendarDay,
  QuestionInstanceId,
  TargetId,
  TextDocumentId,
} from './ids.js';
import type { LearningStage } from './practice.js';
import type { QuestionGenerationRequest, TokenPositionKey } from './questions.js';
import type { SourceRange } from './text-document.js';

/** Engine rule bundle for cloze selection (B2); bump when algorithm changes. */
export const B2_CLOZE_RULES_VERSION = 'b2-0' as const;

/** First-result score buckets used in DEVELOPMENT_PLAN §5 priority tables. */
export type ClozeFirstResultScore = 0 | 0.5 | 1;

export const ClozeCandidatePool = {
  General: 'general',
  NewWord: 'new_word',
  PendingVerificationInterval: 'pending_verification_interval',
  PendingVerificationOther: 'pending_verification_other',
  VerifiedMaster: 'verified_master',
  SpotCheckOnly: 'spot_check_only',
  UserPriority: 'user_priority',
} as const;

export type ClozeCandidatePool = (typeof ClozeCandidatePool)[keyof typeof ClozeCandidatePool];

export interface RationalScore {
  readonly numerator: number;
  readonly denominator: number;
}

export interface ClozeCandidateSummary {
  readonly targetId: TargetId;
  readonly paragraphId: string;
  readonly range: SourceRange;
  readonly pool: ClozeCandidatePool;
  /** Fixed-sample label such as `A 明月` — documentation and tests only. */
  readonly fixtureLabel?: string;
  readonly priorityScore: RationalScore;
  /** Monotonic practice order within the article version; omit when never practiced. */
  readonly lastPracticeSequence?: number;
  /** 0 correct, 0.5 assisted, 1 wrong. Up to five first-attempt scores, oldest first. */
  readonly recentFiveFirstResults?: readonly ClozeFirstResultScore[];
  readonly excluded?: boolean;
  readonly exclusionReason?: string;
}

export interface ClozeSelectionTestOverrides {
  /** Replaces seed-based ordering for cross-runtime tests (DEVELOPMENT_PLAN §5 step 2). */
  readonly candidatePermutation?: readonly TargetId[];
  /** Uniform roll in [0, 1) for the 10% spot-check gate. */
  readonly spotCheckRoll?: number;
  readonly coverageGroupStart?: 'new_word' | 'pending_verification_interval' | 'practiced_general';
}

/**
 * B2 input: {@link QuestionGenerationRequest} fields plus in-scope candidates and cloze reveal level.
 * `revealLevel` 1–3 maps to ~25% / ~50% / whole-paragraph recall per plan §5.
 */
export interface ClozeSelectionRequest extends QuestionGenerationRequest {
  readonly revealLevel: 1 | 2 | 3;
  readonly candidates: readonly ClozeCandidateSummary[];
  /**
   * Optional precise anti-repeat input: target sets for the last two issued questions (oldest first).
   * When omitted, engines may derive a best-effort set from {@link QuestionGenerationRequest.recentTargetIds}.
   */
  readonly recentQuestionTargetSets?: readonly (readonly TargetId[])[];
  readonly deterministicTest?: ClozeSelectionTestOverrides;
}

export const ClozeSelectionReason = {
  HighestPriority: 'highest_priority',
  CoverageNewWord: 'coverage_new_word',
  CoveragePendingVerification: 'coverage_pending_verification',
  CoveragePracticedGeneral: 'coverage_practiced_general',
  UserPriority: 'user_priority',
  SpotCheck: 'spot_check',
  ProtectedWeakWord: 'protected_weak_word',
  AntiRepeatReplacement: 'anti_repeat_replacement',
  SeedTiebreak: 'seed_tiebreak',
} as const;

export type ClozeSelectionReason = (typeof ClozeSelectionReason)[keyof typeof ClozeSelectionReason];

export const ClozeTargetRole = {
  General: 'general',
  Coverage: 'coverage',
  SpotCheck: 'spot_check',
} as const;

export type ClozeTargetRole = (typeof ClozeTargetRole)[keyof typeof ClozeTargetRole];

export const ClozeSkipReason = {
  NoCandidates: 'no_candidates',
  OnlyCandidateFillsBody: 'only_candidate_fills_body',
  ZeroBlanksAfterRules: 'zero_blanks_after_rules',
  RevealLevelSkipped: 'reveal_level_skipped',
} as const;

export type ClozeSkipReason = (typeof ClozeSkipReason)[keyof typeof ClozeSkipReason];

export interface SelectedClozeTarget {
  readonly targetId: TargetId;
  readonly position: TokenPositionKey;
  readonly role: ClozeTargetRole;
  readonly selectionReason: ClozeSelectionReason;
  readonly priorityScore?: RationalScore;
  readonly fixtureLabel?: string;
}

/** B2 output: chosen blanks in source order, or a skip reason. Generation does not write history. */
export interface ClozeSelectionResult {
  readonly rulesVersion: typeof B2_CLOZE_RULES_VERSION;
  readonly articleId: TextDocumentId;
  readonly contentVersion: ContentVersion;
  readonly stage: LearningStage;
  readonly questionInstanceId?: QuestionInstanceId;
  readonly selectedTargets: readonly SelectedClozeTarget[];
  readonly blankCountPlanned: number;
  readonly blankCountActual: number;
  readonly spotCheckApplied: boolean;
  readonly skipReason?: ClozeSkipReason;
  readonly issuedOn: LocalCalendarDay;
  readonly randomSeed: string;
}
