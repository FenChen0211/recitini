import {
  BlankFirstResult,
  RecallFinalOutcome,
  type RecallResult,
  type TextDocument,
} from '@recitini/contracts';
import { useMemo, useState } from 'react';

import { useUiLanguage } from '../../i18n/UiLanguageContext.js';
import { learnerLocalCalendarDay } from '../route/learning-snapshot.js';
import { excerptForRange } from '../library/segmentation-stub.js';
import { buildRecallRoundResult, summarizeRecallDiff } from '../../session/recall-wireframe.js';

export type RecallPhase = 'recall' | 'confirm-forgot' | 'review' | 'self-grade';

export interface RecallExerciseProps {
  readonly article: TextDocument;
  readonly paragraphId: string;
  readonly forgotSaved: boolean;
  readonly disabled?: boolean;
  readonly initialText?: string;
  readonly onTextChange?: (text: string) => void;
  readonly onRoundCommitted: (result: RecallResult) => void;
}

export function RecallExercise({
  article,
  paragraphId,
  forgotSaved,
  disabled,
  initialText,
  onTextChange,
  onRoundCommitted,
}: RecallExerciseProps) {
  const { t } = useUiLanguage();
  const paragraph = article.paragraphs.find((item) => item.id === paragraphId);
  const expected = useMemo(() => {
    if (!paragraph) {
      return '';
    }
    return excerptForRange(article.bodyText, paragraph.range.start, paragraph.range.end);
  }, [article, paragraph]);

  const [phase, setPhase] = useState<RecallPhase>('recall');
  const [text, setText] = useState(initialText ?? '');
  const [hintsUsed, setHintsUsed] = useState(false);
  const [roundId] = useState(() => `round-${crypto.randomUUID()}`);
  const startedAt = useMemo(() => new Date().toISOString(), []);
  const [firstActionAt, setFirstActionAt] = useState<string | undefined>();

  const diff = useMemo(
    () => (phase === 'review' || phase === 'self-grade' ? summarizeRecallDiff(expected, text) : []),
    [expected, phase, text],
  );

  function commitRound(
    finalOutcome: RecallFinalOutcome,
    firstSubmission?: typeof BlankFirstResult.Correct | typeof BlankFirstResult.Forgot,
  ) {
    const completedAt = new Date();
    onRoundCommitted(
      buildRecallRoundResult({
        roundId,
        article,
        paragraphId,
        localCalendarDay: learnerLocalCalendarDay(completedAt),
        startedAtUtc: startedAt,
        firstActionAtUtc: firstActionAt ?? startedAt,
        hintsUsed,
        finalOutcome,
        ...(firstSubmission !== undefined ? { firstSubmissionOutcome: firstSubmission } : {}),
      }),
    );
  }

  if (!paragraph) {
    return <p className="lede">{t('practice.recallMissing')}</p>;
  }

  if (forgotSaved)
    return (
      <section className="panel">
        <p className="body-preview">{expected}</p>
      </section>
    );
  return (
    <section className="panel">
      <p className="meta">{t('practice.recallStubNote')}</p>
      {phase === 'recall' ? (
        <>
          <textarea
            aria-label={t('practice.recallInput')}
            value={text}
            disabled={disabled}
            rows={5}
            onChange={(event) => {
              const next = event.target.value;
              setText(next);
              onTextChange?.(next);
              setFirstActionAt((value) => value ?? new Date().toISOString());
            }}
          />
          <div className="row">
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setHintsUsed(true);
                setFirstActionAt((value) => value ?? new Date().toISOString());
              }}
            >
              {t('practice.hint', { count: hintsUsed ? 1 : 0 })}
            </button>
            <button
              type="button"
              disabled={(disabled ?? false) || !text.trim()}
              onClick={() => {
                setFirstActionAt((value) => value ?? new Date().toISOString());
                setPhase('review');
              }}
            >
              {t('practice.submitRecall')}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setPhase('confirm-forgot');
              }}
            >
              {t('practice.forgot')}
            </button>
          </div>
        </>
      ) : null}

      {phase === 'confirm-forgot' ? (
        <div>
          <p className="lede">{t('practice.forgotConfirm')}</p>
          <div className="row">
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setPhase('recall');
              }}
            >
              {t('practice.keepTrying')}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                commitRound(RecallFinalOutcome.Forgot, BlankFirstResult.Forgot);
              }}
            >
              {t('practice.confirmForgot')}
            </button>
          </div>
        </div>
      ) : null}

      {phase === 'review' ? (
        <div>
          <p className="lede">{t('practice.recallReview')}</p>
          {diff.length > 0 ? (
            <ul className="list">
              {diff.map((note) => (
                <li key={note.index}>
                  {note.kind === 'missing' ? (
                    <>
                      <strong>{t('practice.diffMissing')}</strong> <bdi>{note.expected}</bdi>
                    </>
                  ) : note.kind === 'extra' ? (
                    <>
                      <strong>{t('practice.diffExtra')}</strong> <bdi>{note.actual}</bdi>
                    </>
                  ) : (
                    <>
                      <strong>{t('practice.diffOriginal')}</strong> <bdi>{note.expected}</bdi>
                      {' · '}
                      <strong>{t('practice.diffAnswer')}</strong> <bdi>{note.actual}</bdi>
                    </>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="meta">{t('practice.recallExact')}</p>
          )}
          <p className="body-preview">{expected}</p>
          <div className="row">
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                commitRound(RecallFinalOutcome.Independent, BlankFirstResult.Correct);
              }}
            >
              {t('practice.selfPass')}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                commitRound(RecallFinalOutcome.NeedsPractice, BlankFirstResult.Forgot);
              }}
            >
              {t('practice.selfFail')}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
