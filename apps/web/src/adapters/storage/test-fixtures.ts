import {
  LearningStage,
  PracticeMode,
  QuestionType,
  createEmptyLearnerRecord,
  type LearnerSaveRecord,
  type SessionSnapshot,
  type TextDocument,
} from '@recitini/contracts';

export const FIXTURE_ARTICLE: TextDocument = {
  id: 'article-stage6',
  contentVersion: 'cv-stage6',
  title: 'Stage-six resume fixture',
  bodyLanguage: 'zh',
  bodyText: '第一段第一句。第一段第二句。\n\n第二段第一句。第二段第二句。',
  segmentation: { profileId: 'fixture', version: '1' },
  paragraphs: [
    { id: 'p1', range: { start: 0, end: 18 }, sentenceIds: ['p1-s1', 'p1-s2'] },
    { id: 'p2', range: { start: 20, end: 38 }, sentenceIds: ['p2-s1', 'p2-s2'] },
  ],
  sentences: [
    { id: 'p1-s1', paragraphId: 'p1', range: { start: 0, end: 8 }, tokenIds: [] },
    { id: 'p1-s2', paragraphId: 'p1', range: { start: 8, end: 18 }, tokenIds: [] },
    { id: 'p2-s1', paragraphId: 'p2', range: { start: 20, end: 28 }, tokenIds: [] },
    { id: 'p2-s2', paragraphId: 'p2', range: { start: 28, end: 38 }, tokenIds: [] },
  ],
  tokens: [],
};

const TARGET_CLOZE_STEP6 = 'target-cloze-step-6';

export function createStageSixHalfDraftSnapshot(progressVersion: string): SessionSnapshot {
  return {
    articleId: FIXTURE_ARTICLE.id,
    contentVersion: FIXTURE_ARTICLE.contentVersion,
    mode: PracticeMode.Guided,
    stage: LearningStage.Cloze,
    plan: {
      planVersion: 'plan-fixture-1',
      firstTimeSetup: 'completed',
      mode: PracticeMode.Guided,
      stage: LearningStage.Cloze,
      scopeParagraphIds: ['p1', 'p2'],
      budget: { budgetSeconds: 300, usedSeconds: 120 },
      perTypeEstimates: [{ questionType: QuestionType.Cloze, estimatedSeconds: 40 }],
      orderedTargetIds: [
        't1',
        't2',
        't3',
        't4',
        't5',
        TARGET_CLOZE_STEP6,
        't7',
        't8',
      ],
      route: [],
      expectedQuestionCount: 8,
      expectedTotalSeconds: 320,
      firstQuestionMayExceedBudget: false,
      localCalendarDay: '2026-12-28',
    },
    queuePosition: 5,
    currentTargetId: TARGET_CLOZE_STEP6,
    hintLevel: 0,
    targetDrafts: {
      [TARGET_CLOZE_STEP6]: {
        questionInstanceId: 'qi-stage6',
        consecutiveHints: 0,
        blankDrafts: [
          { blankId: 'b1', text: '答案', revealed: false, firstResult: 'correct' },
          { blankId: 'b2', text: '半', revealed: false },
        ],
      },
    },
    completedTargetIds: ['t1', 't2', 't3', 't4', 't5'],
    progressVersion,
    localCalendarDay: '2026-12-28',
  };
}

export function createInitialRecord(): LearnerSaveRecord {
  return createEmptyLearnerRecord(FIXTURE_ARTICLE, 'gen-fixture', 'pv-0') satisfies LearnerSaveRecord;
}