import {
  BlankFirstResult,
  type BlankDraftState,
  type TargetDraftState,
  type TextDocument,
} from '@recitini/contracts';
import { useMemo, useState } from 'react';

import { useUiLanguage } from '../../i18n/UiLanguageContext.js';
import {
  buildWireframeClozeBlanks,
  gradeClozeBlank,
  type WireframeClozeBlank,
} from '../../session/cloze-wireframe.js';

function blankDraftRow(
  blank: WireframeClozeBlank,
  text: string,
  revealed: boolean,
  firstResults: Record<string, BlankFirstResult>,
): BlankDraftState {
  const firstResult = firstResults[blank.blankId];
  return firstResult === undefined
    ? { blankId: blank.blankId, text, revealed }
    : { blankId: blank.blankId, text, revealed, firstResult };
}

export interface ClozeExerciseProps {
  readonly article: TextDocument;
  readonly paragraphId: string;
  readonly targetId: string;
  readonly retry: boolean;
  readonly initialDraft?: TargetDraftState;
  readonly disabled?: boolean;
  readonly onDraftChange: (draft: TargetDraftState) => void;
  /** Persist confirmed first attempts and answer reveals independently of completion. */
  readonly onAttemptEvidence?: (draft: TargetDraftState) => void;
}

export function ClozeExercise({
  article,
  paragraphId,
  targetId,
  retry,
  initialDraft,
  disabled,
  onDraftChange,
  onAttemptEvidence,
}: ClozeExerciseProps) {
  const { t } = useUiLanguage();
  const blanks = useMemo(
    () => buildWireframeClozeBlanks(article, paragraphId, targetId),
    [article, paragraphId, targetId],
  );

  const [questionInstanceId] = useState(() =>
    retry && !initialDraft
      ? `retry-${targetId}-${crypto.randomUUID()}`
      : (initialDraft?.questionInstanceId ?? `qi-${targetId}`),
  );
  const [localInputs, setInputs] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const blank of blanks) {
      const saved = initialDraft?.blankDrafts?.find((item) => item.blankId === blank.blankId);
      map[blank.blankId] = saved?.text ?? '';
    }
    return map;
  });

  const [localResults, setFirstResults] = useState<Record<string, BlankFirstResult>>({});
  // Quiet refreshes can confirm a different classification after a cross-tab reveal.
  const inputs = { ...localInputs };
  const firstResults = { ...localResults };
  for (const row of initialDraft?.blankDrafts ?? []) {
    if (row.firstResult) {
      inputs[row.blankId] = row.text;
      firstResults[row.blankId] = row.firstResult;
    }
  }

  const [hints, setHints] = useState(initialDraft?.consecutiveHints ?? 0);
  const [compare, setCompare] = useState(false);

  const revealed = compare || initialDraft?.blankDrafts?.some((row) => row.revealed) === true;

  function publishDraft(
    nextInputs: Record<string, string>,
    nextFirst: Record<string, BlankFirstResult>,
    showAnswers = revealed,
  ) {
    const draft: TargetDraftState = {
      questionInstanceId,
      consecutiveHints: hints,
      blankDrafts: blanks.map((blank) =>
        blankDraftRow(blank, nextInputs[blank.blankId] ?? '', showAnswers, nextFirst),
      ),
    };
    onDraftChange(draft);
    return draft;
  }

  function handleCheck(blank: WireframeClozeBlank) {
    const text = inputs[blank.blankId] ?? '';
    if (firstResults[blank.blankId]) {
      return;
    }
    const correct = gradeClozeBlank(blank.answer, text, article.bodyLanguage);
    const nextFirst = {
      ...firstResults,
      [blank.blankId]: !correct
        ? BlankFirstResult.Incorrect
        : revealed
          ? BlankFirstResult.Hinted
          : BlankFirstResult.Correct,
    };
    setFirstResults(nextFirst);
    const draft = publishDraft(inputs, nextFirst);
    onAttemptEvidence?.(draft);
  }

  function handleHint() {
    const nextHints = hints + 1;
    setHints(nextHints);
    onDraftChange({
      questionInstanceId,
      consecutiveHints: nextHints,
      blankDrafts: blanks.map((blank) =>
        blankDraftRow(blank, inputs[blank.blankId] ?? '', revealed, firstResults),
      ),
    });
  }

  if (blanks.length === 0) {
    return <p className="lede">{t('practice.clozeEmpty')}</p>;
  }

  return (
    <section className="panel">
      <p className="meta">{t('practice.clozeStubNote')}</p>
      <ul className="list">
        {blanks.map((blank) => (
          <li key={blank.blankId} className="cloze-line">
            <span>{blank.prefix}</span>
            <input
              aria-label={t('practice.clozeInput', { n: blank.sentenceId })}
              value={inputs[blank.blankId] ?? ''}
              disabled={(disabled ?? false) || Boolean(firstResults[blank.blankId])}
              onChange={(event) => {
                const next = { ...inputs, [blank.blankId]: event.target.value };
                setInputs(next);
                publishDraft(next, firstResults);
              }}
            />
            <span>{blank.suffix}</span>
            {compare && (
              <p className="meta">
                <strong>{t('practice.correctAnswer')}</strong> <bdi>{blank.answer}</bdi>
              </p>
            )}
            <div className="row">
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  handleCheck(blank);
                }}
              >
                {t('practice.checkBlank')}
              </button>
              {firstResults[blank.blankId] ? (
                <span className="meta">
                  {firstResults[blank.blankId] === BlankFirstResult.Correct
                    ? t('practice.firstCorrect')
                    : firstResults[blank.blankId] === BlankFirstResult.Hinted
                      ? t('practice.firstHinted')
                      : t('practice.firstIncorrect')}
                </span>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      <div className="row">
        <button type="button" disabled={disabled} onClick={handleHint}>
          {t('practice.hint', { count: hints })}
        </button>
        <button
          type="button"
          disabled={compare || (disabled ?? false)}
          onClick={() => {
            setCompare(true);
            const draft = publishDraft(inputs, firstResults, true);
            onAttemptEvidence?.(draft);
          }}
        >
          {t('practice.viewComparison')}
        </button>
      </div>
      {compare ? <p className="meta">{t('practice.comparisonNote')}</p> : null}
    </section>
  );
}
