import { GradeBucket, RecallFinalOutcome as Outcome, RecallGradingMode } from '../recall.js';
import type { ParagraphReview, ReviewTier } from '../paragraph-review.js';
import {
  B3_REVIEW_RULES_VERSION as version,
  type ReviewSettlementRequest,
  type ReviewSettlementResult,
} from '../review-scheduling.js';

const today = '2026-03-01';
const tomorrow = '2026-03-02';
const threeDays = '2026-03-04';
const contentVersion = 'fixture-review-v1';
const paragraphId = 'p2';

function prior(
  tier: ReviewTier,
  dueOn = today,
  overrides: Partial<ParagraphReview> = {},
): ParagraphReview {
  return {
    contentVersion,
    paragraphId,
    scheduleVersion: version,
    tier,
    dueOn,
    recentAutoAttempts: [],
    cycleId: 'cycle-before',
    cycleHintOrErrorCommitted: false,
    stateVersion: 'state-before',
    earliestPromotionAtUtc: dueOn + 'T00:00:00.000Z',
    ...overrides,
  };
}

interface ScenarioOptions {
  hints?: boolean;
  failedFirst?: boolean;
  forgot?: boolean;
  recovered?: boolean;
  start?: string;
}

type Expected = Pick<ReviewSettlementResult, 'rescheduled'> & {
  review: Partial<ParagraphReview>;
  feedback: Pick<
    ReviewSettlementResult['feedback'],
    'finalOutcome' | 'tier' | 'dueOn' | 'weakSegment'
  >;
};

// UTC is also the local zone here. Expectations are supplied explicitly, never computed by B3.
function scenario(
  id: string,
  previous: ParagraphReview | undefined,
  expected: Expected,
  options: ScenarioOptions = {},
) {
  const {
    start = '10:00',
    hints = false,
    failedFirst = false,
    forgot = false,
    recovered = true,
  } = options;
  const at = (seconds: string) => today + 'T' + start + ':' + seconds + '.000Z';
  const request: ReviewSettlementRequest = {
    rulesVersion: version,
    operationId: 'op-' + id,
    localToday: today,
    settledAtUtc: at('50'),
    ...(previous && { previousReview: previous }),
    originalTextRecoveryEligible: recovered,
    recallResult: {
      roundId: 'round-' + id,
      articleId: 'fixture-review-article',
      contentVersion,
      paragraphId,
      completedOn: today,
      gradingMode: RecallGradingMode.Auto,
      hintsUsed: hints,
      ...(!forgot && { firstSubmissionOutcome: failedFirst ? GradeBucket.Fail : GradeBucket.Pass }),
      testStartedAtUtc: at('00'),
      firstActionAtUtc: at('10'),
      verificationEligible: recovered && !hints && !failedFirst && !forgot,
      scheduleAdjusted: false,
      finalOutcome: forgot
        ? Outcome.Forgot
        : hints || failedFirst
          ? Outcome.NeedsPractice
          : Outcome.Independent,
    },
  };
  return { scenarioId: id, request, expected };
}

function result(
  tier: ReviewTier,
  dueOn: string,
  rescheduled: boolean,
  outcome: Outcome,
  weakSegment: boolean,
): Expected {
  return {
    rescheduled,
    feedback: { tier, dueOn, finalOutcome: outcome, weakSegment },
    review: {
      tier,
      dueOn,
      lastPracticeOn: today,
      lastRoundOutcome: outcome,
      ...(rescheduled && { lastFormalSettlementOn: today, cycleHintOrErrorCommitted: false }),
    },
  };
}

const demo = prior(2, today, {
  lastPracticeOn: '2026-02-26',
  lastRoundOutcome: Outcome.NeedsPractice,
});
const afterSettlement = {
  lastPracticeOn: today,
  lastFormalSettlementOn: today,
  cycleId: 'cycle-next',
  stateVersion: 'state-next',
};
const sameDayIndependentAfterHints = scenario(
  'same-day-after-hints',
  prior(2, threeDays, { ...afterSettlement, lastRoundOutcome: Outcome.NeedsPractice }),
  result(2, threeDays, false, Outcome.Independent, false),
  { start: '16:00' },
);

const pending: Expected = {
  rescheduled: false,
  feedback: { tier: 2, dueOn: today, finalOutcome: 'pending_verification', weakSegment: true },
  review: { tier: 2, dueOn: today, lastRoundOutcome: Outcome.NeedsPractice },
};

export const B3_ACCEPTANCE_FIXTURES = {
  firstPracticeIndependent: scenario(
    'first',
    undefined,
    result(1, tomorrow, true, Outcome.Independent, false),
  ),
  firstPracticeRepeated: scenario(
    'first-repeat',
    prior(1, tomorrow, { ...afterSettlement, lastRoundOutcome: Outcome.Independent }),
    result(1, tomorrow, false, Outcome.Independent, false),
    { start: '16:00' },
  ),
  demoParagraph2HintsWhileDue: scenario(
    'demo-hints',
    demo,
    result(2, threeDays, true, Outcome.NeedsPractice, true),
    { hints: true },
  ),
  sameDayIndependentAfterHints,
  tierOneHints: scenario(
    'tier-one-hints',
    prior(1),
    result(1, tomorrow, true, Outcome.NeedsPractice, true),
    { hints: true },
  ),
  wrongThenCorrect: scenario(
    'wrong-then-correct',
    prior(5),
    result(2, threeDays, true, Outcome.NeedsPractice, true),
    { failedFirst: true },
  ),
  confirmedForgot: scenario('forgot', prior(5), result(1, tomorrow, true, Outcome.Forgot, true), {
    forgot: true,
  }),
  overdueAtCap: scenario(
    'overdue-cap',
    prior(5, '2026-02-27'),
    result(5, '2026-03-31', true, Outcome.Independent, false),
  ),
  sameDayAfterForgot: scenario(
    'after-forgot',
    prior(1, tomorrow, { ...afterSettlement, lastRoundOutcome: Outcome.Forgot }),
    result(1, tomorrow, false, Outcome.Independent, false),
    { start: '16:00' },
  ),
  tierFiveHints: scenario(
    'tier-five-hints',
    prior(5),
    result(2, threeDays, true, Outcome.NeedsPractice, true),
    { hints: true },
  ),
  earlyPractice: scenario(
    'early',
    prior(2, tomorrow),
    result(2, tomorrow, false, Outcome.Independent, false),
  ),
  justRead: scenario('just-read', demo, pending, { recovered: false }),
  recovered: scenario(
    'recovered',
    demo,
    result(3, '2026-03-08', true, Outcome.Independent, false),
    { start: '10:30' },
  ),
  beforeEightHours: scenario(
    'too-soon',
    { ...demo, lastPracticeOn: '2026-02-28', earliestPromotionAtUtc: today + 'T06:00:30.000Z' },
    pending,
    { start: '06:00' },
  ),
};

// Adapter cases. Reuse exactly the same request, including both IDs, on retry.
export const B3_STORAGE_FIXTURES = {
  networkRetryIdempotent: {
    requests: [sameDayIndependentAfterHints.request, sameDayIndependentAfterHints.request],
    expected: { settlementCalls: 1, historyDelta: 1, identicalResponses: true },
  },
  noSettlement: {
    actions: ['targeted_practice', 'exit', 'cram', 'unconfirmed_error'],
    expected: {
      settlementCalls: 0,
      preserveTier: true,
      preserveDueOn: true,
      preserveWeakMarker: true,
    },
  },
} as const;
