import {
  BlankFirstResult,
  RecallFinalOutcome,
  type TextDocument,
} from '@recitini/contracts';
import { useMemo, useState } from 'react';

import { useUiLanguage } from '../../i18n/UiLanguageContext.js';
import { excerptForRange } from '../library/segmentation-stub.js';
import { summarizeRecallDiff } from '../../session/recall-wireframe.js';

export type RecallPhase = 'recall' | 'confirm-forgot' | 'review' | 'self-grade';

export interface RecallExerciseProps {
  readonly article: TextDocument;
  readonly paragraphId: string;
  readonly disabled?: boolean;
  readonly onForgotConfirmed: (roundId: string) => void;
  readonly onSelfGraded: (input: {
    readonly roundId: string;
    readonly outcome: RecallFinalOutcome;
    readonly hintsUsed: boolean;
    readonly firstSubmission?: typeof BlankFirstResult.Correct | typeof BlankFirstResult.Forgot;
  }) => void;
}

export function RecallExercise({
  article,
  paragraphId,
  disabled,
  onForgotConfirmed,
  onSelfGraded,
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
  const [text, setText] = useState('');
  const [hintsUsed, setHintsUsed] = useState(false);
  const [roundId] = useState(() => `round-${crypto.randomUUID()}`);
  const startedAt = useMemo(() => new Date().toISOString(), []);
  const [firstActionAt, setFirstActionAt] = useState<string | undefined>();

  const diff = useMemo(
    () => (phase === 'review' || phase === 'self-grade' ? summarizeRecallDiff(expected, text) : []),
    [expected, phase, text],
  );

  if (!paragraph) {
    return <p className="lede">{t('practice.recallMissing')}</p>;
  }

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
              setText(event.target.value);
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
              disabled={disabled || !text.trim()}
              onClick={() => {
                setFirstActionAt((value) => value ?? new Date().toISOString());
                setPhase('review');
              }}
            >
              {t('practice.submitRecall')}
            </button>
            <button type="button" disabled={disabled} onClick={() => setPhase('confirm-forgot')}>
              {t('practice.forgot')}
            </button>
          </div>
        </>
      ) : null}

      {phase === 'confirm-forgot' ? (
        <div>
          <p className="lede">{t('practice.forgotConfirm')}</p>
          <div className="row">
            <button type="button" onClick={() => setPhase('recall')}>
              {t('practice.keepTrying')}
            </button>
            <button
              type="button"
              onClick={() => {
                onForgotConfirmed(roundId);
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
                <li key={note}>{note}</li>
              ))}
            </ul>
          ) : (
            <p className="meta">{t('practice.recallExact')}</p>
          )}
          <p className="body-preview">{expected}</p>
          <div className="row">
            <button
              type="button"
              onClick={() =>
                onSelfGraded({
                  roundId,
                  outcome: RecallFinalOutcome.Independent,
                  hintsUsed,
                  firstSubmission: BlankFirstResult.Correct,
                })
              }
            >
              {t('practice.selfPass')}
            </button>
            <button
              type="button"
              onClick={() =>
                onSelfGraded({
                  roundId,
                  outcome: RecallFinalOutcome.NeedsPractice,
                  hintsUsed,
                  firstSubmission: BlankFirstResult.Forgot,
                })
              }
            >
              {t('practice.selfFail')}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}