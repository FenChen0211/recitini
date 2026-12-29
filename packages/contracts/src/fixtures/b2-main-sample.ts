import {
  B2_CLOZE_RULES_VERSION,
  type ClozeSelectionRequest,
  type ClozeSelectionResult,
} from '../cloze-selection.js';
import { ClozeCandidatePool, ClozeSelectionReason, ClozeTargetRole } from '../cloze-selection.js';
import { LearningStage } from '../practice.js';

/** Stable target ids for DEVELOPMENT_PLAN §5 fixed table (A 明月 … D 秋风). */
export const B2_FIXTURE_TARGET = {
  A: 'fixture-cloze:tok-a',
  B: 'fixture-cloze:tok-b',
  C: 'fixture-cloze:tok-c',
  D: 'fixture-cloze:tok-d',
} as const;

const CONTENT_VERSION = 'fixture-cloze-v1';
const LOCAL_DAY = '2026-01-15';
const ISSUED_AT_UTC = '2026-01-15T02:00:00.000Z';

/**
 * Fixed sample: stage-2 (~50%), four contextual candidates, seed order A→B→C→D.
 * Expect general B + coverage C; B stays because it is the only weak general slot and anti-repeat cannot replace it.
 */
export const B2_MAIN_SAMPLE_REQUEST: ClozeSelectionRequest = {
  articleId: 'fixture-cloze-article',
  contentVersion: CONTENT_VERSION,
  stage: LearningStage.Cloze,
  targetId: 'fixture-cloze:paragraph:p1',
  hintLevel: 2,
  revealLevel: 2,
  tokenPerformanceSummaryVersion: 'summary-0',
  candidateRulesVersion: B2_CLOZE_RULES_VERSION,
  localCalendarDay: LOCAL_DAY,
  issuedAtUtc: ISSUED_AT_UTC,
  completedQuestionCount: 2,
  coverageCursor: 0,
  recentTargetIds: [B2_FIXTURE_TARGET.B, B2_FIXTURE_TARGET.C],
  recentQuestionTargetSets: [
    [B2_FIXTURE_TARGET.B, B2_FIXTURE_TARGET.C],
    [B2_FIXTURE_TARGET.B, B2_FIXTURE_TARGET.C],
  ],
  randomSeed: 'b2-main-sample-seed',
  manualMarksVersion: 'marks-0',
  candidates: [
    {
      targetId: B2_FIXTURE_TARGET.A,
      paragraphId: 'p1',
      range: { start: 0, end: 2 },
      pool: ClozeCandidatePool.General,
      fixtureLabel: 'A 明月',
      priorityScore: { numerator: 1, denominator: 7 },
      lastPracticeSequence: 6,
      recentFiveFirstResults: [0, 0, 0, 0, 0],
    },
    {
      targetId: B2_FIXTURE_TARGET.B,
      paragraphId: 'p1',
      range: { start: 3, end: 5 },
      pool: ClozeCandidatePool.General,
      fixtureLabel: 'B 故乡',
      priorityScore: { numerator: 5, denominator: 7 },
      lastPracticeSequence: 8,
      recentFiveFirstResults: [1, 1, 0, 1, 1],
    },
    {
      targetId: B2_FIXTURE_TARGET.C,
      paragraphId: 'p1',
      range: { start: 6, end: 8 },
      pool: ClozeCandidatePool.NewWord,
      fixtureLabel: 'C 长安',
      priorityScore: { numerator: 1, denominator: 2 },
    },
    {
      targetId: B2_FIXTURE_TARGET.D,
      paragraphId: 'p1',
      range: { start: 9, end: 11 },
      pool: ClozeCandidatePool.General,
      fixtureLabel: 'D 秋风',
      priorityScore: { numerator: 3, denominator: 8 },
      lastPracticeSequence: 2,
      recentFiveFirstResults: [0.5, 0],
    },
  ],
  deterministicTest: {
    candidatePermutation: [
      B2_FIXTURE_TARGET.A,
      B2_FIXTURE_TARGET.B,
      B2_FIXTURE_TARGET.C,
      B2_FIXTURE_TARGET.D,
    ],
    coverageGroupStart: 'new_word',
  },
};

export const B2_MAIN_SAMPLE_EXPECTED: ClozeSelectionResult = {
  rulesVersion: B2_CLOZE_RULES_VERSION,
  articleId: B2_MAIN_SAMPLE_REQUEST.articleId,
  contentVersion: CONTENT_VERSION,
  stage: LearningStage.Cloze,
  selectedTargets: [
    {
      targetId: B2_FIXTURE_TARGET.B,
      position: { contentVersion: CONTENT_VERSION, paragraphId: 'p1', range: { start: 3, end: 5 } },
      role: ClozeTargetRole.General,
      selectionReason: ClozeSelectionReason.HighestPriority,
      priorityScore: { numerator: 5, denominator: 7 },
      fixtureLabel: 'B 故乡',
    },
    {
      targetId: B2_FIXTURE_TARGET.C,
      position: { contentVersion: CONTENT_VERSION, paragraphId: 'p1', range: { start: 6, end: 8 } },
      role: ClozeTargetRole.Coverage,
      selectionReason: ClozeSelectionReason.CoverageNewWord,
      priorityScore: { numerator: 1, denominator: 2 },
      fixtureLabel: 'C 长安',
    },
  ],
  blankCountPlanned: 2,
  blankCountActual: 2,
  spotCheckApplied: false,
  issuedOn: LOCAL_DAY,
  randomSeed: B2_MAIN_SAMPLE_REQUEST.randomSeed,
};

/** JSON-round-trip friendly bundle for reviewers and engine tests. */
export const B2_MAIN_SAMPLE_FIXTURE = {
  scenarioId: 'b2-main-fixed-sample',
  planRef: 'DEVELOPMENT_PLAN.md §5 B2 固定样例表',
  request: B2_MAIN_SAMPLE_REQUEST,
  expected: B2_MAIN_SAMPLE_EXPECTED,
} as const;
