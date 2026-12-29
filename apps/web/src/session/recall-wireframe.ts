import {
  BlankFirstResult,
  RecallFinalOutcome,
  RecallGradingMode,
  type RecallResult,
  type TextDocument,
} from '@recitini/contracts';

export function buildRecallRoundResult(input: {
  readonly roundId: string;
  readonly article: TextDocument;
  readonly paragraphId: string;
  readonly localCalendarDay: string;
  readonly startedAtUtc: string;
  readonly firstActionAtUtc: string;
  readonly hintsUsed: boolean;
  readonly finalOutcome: RecallFinalOutcome;
  readonly firstSubmissionOutcome?:
    typeof BlankFirstResult.Correct | typeof BlankFirstResult.Forgot;
}): RecallResult {
  return {
    roundId: input.roundId,
    articleId: input.article.id,
    contentVersion: input.article.contentVersion,
    paragraphId: input.paragraphId,
    completedOn: input.localCalendarDay,
    gradingMode: RecallGradingMode.SelfCheck,
    ...(input.firstSubmissionOutcome !== undefined
      ? { firstSubmissionOutcome: input.firstSubmissionOutcome }
      : {}),
    hintsUsed: input.hintsUsed,
    testStartedAtUtc: input.startedAtUtc,
    firstActionAtUtc: input.firstActionAtUtc,
    verificationEligible: !input.hintsUsed,
    scheduleAdjusted: false,
    finalOutcome: input.finalOutcome,
  };
}

function tokenizeForRecallDiff(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) {
    return [];
  }
  const bySpace = trimmed.split(/\s+/u).filter(Boolean);
  if (bySpace.length > 1) {
    return bySpace;
  }
  const byClause = trimmed.split(/(?<=[。！？；])/u).filter(Boolean);
  if (byClause.length > 1) {
    return byClause;
  }
  return bySpace;
}

/** Wireframe line diff for learner recall vs paragraph excerpt. */
export function summarizeRecallDiff(expected: string, actual: string): readonly string[] {
  const exp = tokenizeForRecallDiff(expected);
  const got = tokenizeForRecallDiff(actual);
  const notes: string[] = [];
  const max = Math.max(exp.length, got.length);
  for (let i = 0; i < max; i += 1) {
    const e = exp[i];
    const g = got[i];
    if (e === g) {
      continue;
    }
    if (e === undefined) {
      notes.push(`extra:${g ?? ''}`);
    } else if (g === undefined) {
      notes.push(`missing:${e}`);
    } else {
      notes.push(`replaced:${e}->${g}`);
    }
  }
  return notes;
}
