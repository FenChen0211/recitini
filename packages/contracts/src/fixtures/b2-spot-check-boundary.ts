import {
  B2_CLOZE_RULES_VERSION,
  ClozeCandidatePool,
  ClozeSelectionReason,
  ClozeTargetRole,
  type ClozeSelectionRequest,
  type ClozeSelectionResult,
} from '../cloze-selection.js';
import {
  B2_FIXTURE_TARGET,
  B2_MAIN_SAMPLE_EXPECTED,
  B2_MAIN_SAMPLE_REQUEST,
} from './b2-main-sample.js';
import { LearningStage } from '../practice.js';

const CONTENT_VERSION = 'fixture-cloze-v1';
const LOCAL_DAY = '2026-01-20';

/** Spot-check boundary: B protected → roll 0.09 still yields B+C; with B recently correct, roll 0.09 yields A+C. */
export const B2_SPOT_CHECK_PROTECTED_REQUEST: ClozeSelectionRequest = {
  ...B2_MAIN_SAMPLE_REQUEST,
  localCalendarDay: LOCAL_DAY,
  issuedAtUtc: '2026-01-20T02:00:00.000Z',
  completedQuestionCount: 0,
  recentTargetIds: [],
  recentQuestionTargetSets: [],
  randomSeed: 'b2-spot-protected-seed',
  candidates: B2_MAIN_SAMPLE_REQUEST.candidates.map((candidate) =>
    candidate.targetId === B2_FIXTURE_TARGET.A
      ? {
          ...candidate,
          pool: ClozeCandidatePool.VerifiedMaster,
          priorityScore: { numerator: 1, denominator: 7 },
        }
      : candidate,
  ),
  deterministicTest: {
    candidatePermutation: [
      B2_FIXTURE_TARGET.A,
      B2_FIXTURE_TARGET.B,
      B2_FIXTURE_TARGET.C,
      B2_FIXTURE_TARGET.D,
    ],
    spotCheckRoll: 0.09,
    coverageGroupStart: 'new_word',
  },
};

export const B2_SPOT_CHECK_PROTECTED_EXPECTED: ClozeSelectionResult = {
  rulesVersion: B2_CLOZE_RULES_VERSION,
  articleId: B2_SPOT_CHECK_PROTECTED_REQUEST.articleId,
  contentVersion: CONTENT_VERSION,
  stage: LearningStage.Cloze,
  selectedTargets: [
    {
      targetId: B2_FIXTURE_TARGET.B,
      position: { contentVersion: CONTENT_VERSION, paragraphId: 'p1', range: { start: 3, end: 5 } },
      role: ClozeTargetRole.General,
      selectionReason: ClozeSelectionReason.ProtectedWeakWord,
      fixtureLabel: 'B 故乡',
    },
    {
      targetId: B2_FIXTURE_TARGET.C,
      position: { contentVersion: CONTENT_VERSION, paragraphId: 'p1', range: { start: 6, end: 8 } },
      role: ClozeTargetRole.Coverage,
      selectionReason: ClozeSelectionReason.CoverageNewWord,
      fixtureLabel: 'C 长安',
    },
  ],
  blankCountPlanned: 2,
  blankCountActual: 2,
  spotCheckApplied: false,
  issuedOn: LOCAL_DAY,
  randomSeed: B2_SPOT_CHECK_PROTECTED_REQUEST.randomSeed,
};

export const B2_SPOT_CHECK_TRIGGERED_REQUEST: ClozeSelectionRequest = {
  ...B2_SPOT_CHECK_PROTECTED_REQUEST,
  randomSeed: 'b2-spot-triggered-seed',
  candidates: B2_SPOT_CHECK_PROTECTED_REQUEST.candidates.map((candidate) =>
    candidate.targetId === B2_FIXTURE_TARGET.B
      ? {
          ...candidate,
          recentFiveFirstResults: [1, 1, 1, 1, 0] as const,
          priorityScore: { numerator: 5, denominator: 7 },
        }
      : candidate,
  ),
};

export const B2_SPOT_CHECK_TRIGGERED_EXPECTED: ClozeSelectionResult = {
  ...B2_SPOT_CHECK_PROTECTED_EXPECTED,
  randomSeed: B2_SPOT_CHECK_TRIGGERED_REQUEST.randomSeed,
  spotCheckApplied: true,
  selectedTargets: [
    {
      targetId: B2_FIXTURE_TARGET.A,
      position: { contentVersion: CONTENT_VERSION, paragraphId: 'p1', range: { start: 0, end: 2 } },
      role: ClozeTargetRole.SpotCheck,
      selectionReason: ClozeSelectionReason.SpotCheck,
      fixtureLabel: 'A 明月',
    },
    {
      targetId: B2_FIXTURE_TARGET.C,
      position: { contentVersion: CONTENT_VERSION, paragraphId: 'p1', range: { start: 6, end: 8 } },
      role: ClozeTargetRole.Coverage,
      selectionReason: ClozeSelectionReason.CoverageNewWord,
      fixtureLabel: 'C 长安',
    },
  ],
};

export const B2_SPOT_CHECK_FIXTURES = {
  roll010KeepsBC: {
    scenarioId: 'b2-spot-check-roll-0.10-b-c',
    request: {
      ...B2_SPOT_CHECK_TRIGGERED_REQUEST,
      deterministicTest: {
        ...B2_SPOT_CHECK_TRIGGERED_REQUEST.deterministicTest,
        spotCheckRoll: 0.1,
      },
    },
    expected: {
      ...B2_MAIN_SAMPLE_EXPECTED,
      issuedOn: LOCAL_DAY,
      randomSeed: B2_SPOT_CHECK_TRIGGERED_REQUEST.randomSeed,
    },
  },
  protectedWeakB: {
    scenarioId: 'b2-spot-check-b-protected',
    planRef: 'DEVELOPMENT_PLAN.md §5 抽查边界样例',
    request: B2_SPOT_CHECK_PROTECTED_REQUEST,
    expected: B2_SPOT_CHECK_PROTECTED_EXPECTED,
  },
  roll009TriggersA: {
    scenarioId: 'b2-spot-check-roll-0.09-a-c',
    planRef: 'DEVELOPMENT_PLAN.md §5 抽查边界样例',
    request: B2_SPOT_CHECK_TRIGGERED_REQUEST,
    expected: B2_SPOT_CHECK_TRIGGERED_EXPECTED,
  },
} as const;
