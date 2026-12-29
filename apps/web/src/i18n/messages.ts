import type { UiLanguage } from './types.js';

export type MessageKey =
  | 'home.language'
  | 'home.savedOne'
  | 'home.savedMany'
  | 'home.loading'
  | 'home.failed'
  | 'home.retry'
  | 'import.unsaved'
  | 'import.zh'
  | 'import.en'
  | 'import.und'
  | 'preview.untitled'
  | 'preview.noDraft'
  | 'app.name'
  | 'home.title'
  | 'home.import'
  | 'home.library'
  | 'home.demoBadge'
  | 'home.openParagraph'
  | 'home.paragraphMeta'
  | 'home.emptyLibrary'
  | 'home.languageZh'
  | 'home.languageEn'
  | 'import.title'
  | 'import.lead'
  | 'import.titleLabel'
  | 'import.bodyLabel'
  | 'import.bodyLanguage'
  | 'import.preview'
  | 'import.back'
  | 'preview.title'
  | 'preview.paragraph'
  | 'preview.sentence'
  | 'preview.stubNote'
  | 'preview.confirm'
  | 'preview.saving'
  | 'preview.conflict'
  | 'preview.failed'
  | 'preview.backEdit'
  | 'article.title'
  | 'article.focusParagraph'
  | 'article.back'
  | 'article.notFound'
  | 'article.loadFailed'
  | 'article.startLearning'
  | 'home.continueLearning'
  | 'home.continueMeta'
  | 'route.title'
  | 'route.progress'
  | 'route.continue'
  | 'route.backArticle'
  | 'route.backRoute'
  | 'route.mapHeading'
  | 'route.stepLabel'
  | 'route.sortBadge'
  | 'route.a3Badge'
  | 'route.jump'
  | 'route.retry'
  | 'route.loadFailed'
  | 'route.stepParagraphOrder'
  | 'route.stepSentenceOrder'
  | 'route.stepCloze'
  | 'route.stepRecall'
  | 'route.sortLead'
  | 'route.moveUp'
  | 'route.moveDown'
  | 'route.submitSort'
  | 'route.sortWrong'
  | 'route.skipNoProgress'
  | 'route.placeholderA3'
  | 'route.retryNote'
  | 'session.pauseFailed'
  | 'route.saveFailed'
  | 'route.saving'
  | 'route.preparing'
  | 'route.cardLabel'
  | 'route.practiceBadge'
  | 'session.budgetHeading'
  | 'session.minutes'
  | 'session.unlimited'
  | 'session.start'
  | 'session.continueRound'
  | 'session.continueTimedNote'
  | 'session.remaining'
  | 'session.timeOnQuestion'
  | 'session.saveAndExit'
  | 'session.roundEnded'
  | 'session.articleComplete'
  | 'session.anotherRound'
  | 'session.pausedNote'
  | 'session.resume'
  | 'article.showOriginal'
  | 'article.hideOriginal'
  | 'article.bodyHiddenNote'
  | 'article.bodyVisibleNote'
  | 'practice.completeStep'
  | 'practice.clozeStubNote'
  | 'practice.clozeEmpty'
  | 'practice.clozeInput'
  | 'practice.checkBlank'
  | 'practice.firstCorrect'
  | 'practice.correctAnswer'
  | 'practice.firstHinted'
  | 'practice.firstIncorrect'
  | 'practice.hint'
  | 'practice.viewComparison'
  | 'practice.comparisonNote'
  | 'practice.recallStubNote'
  | 'practice.recallMissing'
  | 'practice.recallInput'
  | 'practice.submitRecall'
  | 'practice.forgot'
  | 'practice.forgotConfirm'
  | 'practice.keepTrying'
  | 'practice.confirmForgot'
  | 'practice.diffMissing'
  | 'practice.diffExtra'
  | 'practice.diffOriginal'
  | 'practice.diffAnswer'
  | 'practice.recallReview'
  | 'practice.recallExact'
  | 'practice.selfPass'
  | 'practice.selfFail'
  | 'home.stats'
  | 'stats.title'
  | 'stats.backHome'
  | 'stats.sampleNotice'
  | 'stats.loading'
  | 'stats.failed'
  | 'stats.retry'
  | 'stats.emptyTitle'
  | 'stats.emptyLead'
  | 'stats.overviewHeading'
  | 'stats.streakLabel'
  | 'stats.streakValue'
  | 'stats.effectiveTimeLabel'
  | 'stats.independentLabel'
  | 'stats.articlesTouchedLabel'
  | 'stats.queuesDue'
  | 'stats.queuesWeak'
  | 'stats.calendarHeading'
  | 'stats.calendarLegend'
  | 'stats.calendarDayIdle'
  | 'stats.calendarDayLabel'
  | 'stats.trendHeading'
  | 'stats.trendLead'
  | 'stats.accuracyAverage'
  | 'stats.trendEmpty'
  | 'stats.trendAccuracyAria'
  | 'stats.hintHeading'
  | 'stats.hintLead'
  | 'stats.hintAverage'
  | 'stats.hintAria'
  | 'stats.weeklySeconds'
  | 'stats.articlesHeading'
  | 'stats.heatmapHeading'
  | 'stats.heatmapLead'
  | 'stats.weakHeading'
  | 'stats.weakEmpty'
  | 'stats.paragraphLabel'
  | 'stats.articleProgress'
  | 'stats.articleDue'
  | 'stats.dueBadge'
  | 'stats.weakBadge'
  | 'stats.cardPassRate'
  | 'stats.cardIndependentCount'
  | 'stats.cardLastOutcome'
  | 'stats.cardClozePractice'
  | 'stats.cardDelayedTyping'
  | 'stats.cardVerified'
  | 'stats.heatUnpracticed'
  | 'stats.heatPending'
  | 'stats.heatIndependent'
  | 'stats.heatNeedsPractice'
  | 'stats.heatForgot'
  | 'stats.heatDue'
  | 'stats.outcomeIndependent'
  | 'stats.outcomeNeedsPractice'
  | 'stats.outcomePartial'
  | 'stats.outcomeForgot'
  | 'stats.outcomeNone';

const zh: Record<MessageKey, string> = {
  'home.language': '界面语言',
  'home.savedOne': '{count} 段 · {version}',
  'home.savedMany': '{count} 段 · {version}',
  'home.loading': '正在读取书库…',
  'home.failed': '无法读取书库，请重试。',
  'home.retry': '重试',
  'import.unsaved': '草稿仅保留在当前页面，刷新或关闭后可能丢失。',
  'import.zh': '中文',
  'import.en': '英语',
  'import.und': '未指定',
  'preview.untitled': '导入文章',
  'preview.noDraft': '暂无可预览的正文。',
  'app.name': 'Recitini',
  'home.title': '背长文，一步一步来',
  'home.import': '粘贴导入',
  'home.library': '我的书库',
  'home.demoBadge': '演示范文',
  'home.openParagraph': '打开第 {n} 段',
  'home.paragraphMeta': '{count} 段 · {lang}',
  'home.emptyLibrary': '还没有文章，先导入或打开范文。',
  'home.languageZh': '中文界面',
  'home.languageEn': '英文界面',
  'import.title': '导入正文',
  'import.lead': '纯文本粘贴。确认正文语言后预览切分（当前为线框占位切分，正式规则由 B1 接入）。',
  'import.titleLabel': '标题',
  'import.bodyLabel': '正文',
  'import.bodyLanguage': '正文语言',
  'import.preview': '预览切分',
  'import.back': '返回首页',
  'preview.title': '切分预览',
  'preview.paragraph': '段落 {id}',
  'preview.sentence': '句子',
  'preview.stubNote': '占位切分：空行分段、句末标点分句。保存后写入本地存储。',
  'preview.confirm': '确认保存',
  'preview.saving': '保存中…',
  'preview.conflict':
    '文章已发生变化，未覆盖已有内容。请返回首页核对书库，草稿仍保留在当前页面中。',
  'preview.failed': '保存失败，可修改后重试（同一次导入仍是一篇文章）。',
  'preview.backEdit': '返回编辑',
  'article.title': '文章详情',
  'article.focusParagraph': '当前聚焦：段落 {id}',
  'article.back': '返回首页',
  'article.notFound': '找不到这篇文章。',
  'article.loadFailed': '读取文章失败，请返回首页重试。',
  'article.startLearning': '学习路线',
  'home.continueLearning': '继续学习',
  'home.continueMeta': '第 {step}/{total} 关 · {title}',
  'route.title': '学习路线',
  'route.progress': '已完成 {done}/{total} 关 · 推荐第 {step} 关',
  'route.continue': '继续学习',
  'route.backArticle': '文章详情',
  'route.backRoute': '返回路线',
  'route.mapHeading': '全部关卡（可跳关）',
  'route.stepLabel': '第 {n}/{total} 关',
  'route.sortBadge': '排序',
  'route.a3Badge': 'A3 占位',
  'route.jump': '进入',
  'route.retry': '重练',
  'route.loadFailed': '无法加载学习进度，请返回重试。',
  'route.stepParagraphOrder': '段落排序（全文）',
  'route.stepSentenceOrder': '句子排序 · {paragraphId}',
  'route.stepCloze': '局部填空 · {paragraphId}',
  'route.stepRecall': '段落回忆 · {paragraphId}',
  'route.sortLead': '用上下按钮调整顺序，正确后提交。跳关不会记为完成。',
  'route.moveUp': '上移',
  'route.moveDown': '下移',
  'route.submitSort': '提交排序',
  'route.sortWrong': '顺序还不对，再试试。',
  'route.skipNoProgress': '跳关（不记完成）',
  'route.placeholderA3': '填空与段落回忆将在 A3 接入。跳关不会增加完成进度。',
  'route.retryNote': '已完成的目标重练不会重复增加进度。',
  'session.pauseFailed': '未能确认保存。答题已暂停，请再次点击“保存并退出”。',
  'route.saveFailed': '保存进度失败，请重试。',
  'route.saving': '保存中…',
  'route.preparing': '正在准备学习进度…',
  'route.cardLabel': '卡片 {n}',
  'route.practiceBadge': '练习',
  'session.budgetHeading': '本轮背诵时间',
  'session.minutes': '{n} 分钟',
  'session.unlimited': '不限时',
  'session.start': '开始背诵',
  'session.continueRound': '继续本轮',
  'session.continueTimedNote': '沿用当前限时设置，完成本关后继续按剩余时间排题。',
  'session.remaining': '本轮约剩 {clock} · 还可练约 {count} 题',
  'session.timeOnQuestion': '本题计时 {clock}',
  'session.saveAndExit': '保存并退出',
  'session.roundEnded': '本轮时间已排完，全文还没背完。可以再来一轮，沿用上次分钟数。',
  'session.articleComplete': '全文关卡已完成！',
  'session.anotherRound': '再来一轮',
  'session.pausedNote': '已保存进度，随时可从首页继续。',
  'session.resume': '继续背诵',
  'article.showOriginal': '查看原文',
  'article.hideOriginal': '收起原文',
  'article.bodyHiddenNote': '正文默认隐藏，避免误看。需要校对或导入时再展开。',
  'article.bodyVisibleNote': '收起后约 30 分钟才可重新做独立回忆测试（线框提示）。',
  'practice.completeStep': '完成本关',
  'practice.clozeStubNote': '线框填空：每句挖一空，首答锁定；完整遮挡规则由 B2 接入。',
  'practice.clozeEmpty': '本段暂无可练空位，请跳关。',
  'practice.clozeInput': '填空 {n}',
  'practice.checkBlank': '检查',
  'practice.firstCorrect': '首次：正确',
  'practice.correctAnswer': '正确答案',
  'practice.firstHinted': '首次：提示后答对',
  'practice.firstIncorrect': '首次：错误',
  'practice.hint': '提示（{count}）',
  'practice.viewComparison': '查看对照',
  'practice.comparisonNote': '对照已打开，本轮记为需要帮助。',
  'practice.recallStubNote': '线框整段回忆：可输入、自评或确认「没想起来」。',
  'practice.recallMissing': '找不到该段落。',
  'practice.recallInput': '尽量背出本段',
  'practice.submitRecall': '提交回忆',
  'practice.forgot': '没想起来',
  'practice.forgotConfirm': '确认后显示原文，并按线框规则安排复习。',
  'practice.keepTrying': '继续尝试',
  'practice.confirmForgot': '确认忘记',
  'practice.diffMissing': '漏写',
  'practice.diffExtra': '多写',
  'practice.diffOriginal': '原文',
  'practice.diffAnswer': '你的输入',
  'practice.recallReview': '对照你的输入',
  'practice.recallExact': '与原文一致',
  'practice.selfPass': '独立想起',
  'practice.selfFail': '还需要练',
  'home.stats': '学习统计',
  'stats.title': '学习统计',
  'stats.backHome': '返回首页',
  'stats.sampleNotice': '预览示例数据：仅用于界面线框演示，不代表真实学习记录。',
  'stats.loading': '正在读取统计数据…',
  'stats.failed': '无法读取统计数据，请重试。',
  'stats.retry': '重试',
  'stats.emptyTitle': '还没有学习记录',
  'stats.emptyLead': '开始练习后，这里会显示连续学习天数、有效学习时间、回忆正确率和段落热力图。',
  'stats.overviewHeading': '学习概览',
  'stats.streakLabel': '连续学习',
  'stats.streakValue': '{days} 天',
  'stats.effectiveTimeLabel': '累计有效学习时间',
  'stats.independentLabel': '独立背出的段落',
  'stats.articlesTouchedLabel': '已练文章',
  'stats.queuesDue': '今日待复习 {count} 段',
  'stats.queuesWeak': '薄弱段落 {count} 段',
  'stats.calendarHeading': '最近 30 天学习日历',
  'stats.calendarLegend': '颜色越深表示当天有效学习时间越长；空白表示当天没有练习。',
  'stats.calendarDayIdle': '{day}：未学习',
  'stats.calendarDayLabel': '{day}：学习 {duration}',
  'stats.trendHeading': '正确率变化趋势',
  'stats.trendLead': '按周查看首次独立回忆正确率（与隔日独立回忆分开统计）。',
  'stats.accuracyAverage': '平均正确率',
  'stats.trendEmpty': '暂无趋势数据。',
  'stats.trendAccuracyAria': '{week} 正确率 {rate}',
  'stats.hintHeading': '提示依赖率',
  'stats.hintLead': '按周查看需要提示的比例，数值越低越独立。',
  'stats.hintAverage': '平均提示依赖率',
  'stats.hintAria': '{week} 提示依赖率 {rate}',
  'stats.weeklySeconds': '本周期有效学习时长合计 {duration}（单周最多 {max}）',
  'stats.articlesHeading': '文章掌握情况',
  'stats.heatmapHeading': '段落薄弱热力图',
  'stats.heatmapLead': '每段按复习状态标色，方便找出还需要多练的段落。',
  'stats.weakHeading': '优先薄弱段落',
  'stats.weakEmpty': '暂时没有薄弱段落，继续保持！',
  'stats.paragraphLabel': '段落 {id}',
  'stats.articleProgress': '独立 {independent}/{total} 段 · 薄弱 {weak} 段',
  'stats.articleDue': '最近复习日：{day}',
  'stats.dueBadge': '今日到期',
  'stats.weakBadge': '薄弱',
  'stats.cardPassRate': '近期通过 {passed}/{graded} 轮',
  'stats.cardIndependentCount': '独立回忆 {count} 次',
  'stats.cardLastOutcome': '上次结果：{outcome}',
  'stats.cardClozePractice': '填空首答正确率 {rate}（{count} 空）',
  'stats.cardDelayedTyping': '隔日默写通过率 {rate}（{count} 次）',
  'stats.cardVerified': '已验证 {verified} 处 · 待验证 {pending} 处',
  'stats.heatUnpracticed': '未练习',
  'stats.heatPending': '已练待验证',
  'stats.heatIndependent': '独立掌握',
  'stats.heatNeedsPractice': '需要多练',
  'stats.heatForgot': '忘记',
  'stats.heatDue': '待复习',
  'stats.outcomeIndependent': '独立背出',
  'stats.outcomeNeedsPractice': '需要多练',
  'stats.outcomePartial': '部分想起',
  'stats.outcomeForgot': '忘记',
  'stats.outcomeNone': '暂无记录',
};

const en: Record<MessageKey, string> = {
  'home.language': 'UI language',
  'home.savedOne': '{count} paragraph · {version}',
  'home.savedMany': '{count} paragraphs · {version}',
  'home.loading': 'Loading library…',
  'home.failed': 'Could not load your library.',
  'home.retry': 'Retry',
  'import.unsaved':
    'Draft kept in memory only. Refreshing or closing this tab may lose your edits.',
  'import.zh': 'Chinese',
  'import.en': 'English',
  'import.und': 'Unspecified',
  'preview.untitled': 'Imported passage',
  'preview.noDraft': 'No draft to preview.',
  'app.name': 'Recitini',
  'home.title': 'Memorize long passages, one step at a time',
  'home.import': 'Paste to import',
  'home.library': 'Your library',
  'home.demoBadge': 'Demo passage',
  'home.openParagraph': 'Open paragraph {n}',
  'home.paragraphMeta': '{count} paragraphs · {lang}',
  'home.emptyLibrary': 'No articles yet. Import text or try a demo.',
  'home.languageZh': '中文界面',
  'home.languageEn': 'English UI',
  'import.title': 'Import text',
  'import.lead':
    'Paste plain text. Confirm body language, then preview segmentation (wireframe stub until B1 ships).',
  'import.titleLabel': 'Title',
  'import.bodyLabel': 'Body',
  'import.bodyLanguage': 'Body language',
  'import.preview': 'Preview segmentation',
  'import.back': 'Back to home',
  'preview.title': 'Segmentation preview',
  'preview.paragraph': 'Paragraph {id}',
  'preview.sentence': 'Sentence',
  'preview.stubNote':
    'Stub rules: blank-line paragraphs, punctuation sentences. Saves to local storage.',
  'preview.confirm': 'Confirm save',
  'preview.saving': 'Saving…',
  'preview.conflict':
    'The article changed. Your edits were kept in this tab. Check your library before retrying.',
  'preview.failed': 'Save failed. Edit and retry (one import = one article).',
  'preview.backEdit': 'Back to edit',
  'article.title': 'Article detail',
  'article.focusParagraph': 'Focused: paragraph {id}',
  'article.back': 'Back to home',
  'article.notFound': 'Article not found.',
  'article.loadFailed': 'Could not load this article. Go back and try again.',
  'article.startLearning': 'Learning route',
  'home.continueLearning': 'Continue learning',
  'home.continueMeta': 'Step {step}/{total} · {title}',
  'route.title': 'Learning route',
  'route.progress': '{done}/{total} steps done · next step {step}',
  'route.continue': 'Continue',
  'route.backArticle': 'Article',
  'route.backRoute': 'Back to route',
  'route.mapHeading': 'All steps (skip anytime)',
  'route.stepLabel': 'Step {n}/{total}',
  'route.sortBadge': 'sort',
  'route.a3Badge': 'A3 placeholder',
  'route.jump': 'Open',
  'route.retry': 'Retry',
  'route.loadFailed': 'Could not load learning progress.',
  'route.stepParagraphOrder': 'Paragraph order (full text)',
  'route.stepSentenceOrder': 'Sentence order · {paragraphId}',
  'route.stepCloze': 'Cloze window · {paragraphId}',
  'route.stepRecall': 'Paragraph recall · {paragraphId}',
  'route.sortLead': 'Reorder with the buttons, then submit. Skipping does not mark completion.',
  'route.moveUp': 'Move up',
  'route.moveDown': 'Move down',
  'route.submitSort': 'Submit order',
  'route.sortWrong': 'Not correct yet.',
  'route.skipNoProgress': 'Skip (no completion)',
  'route.placeholderA3': 'Cloze and recall arrive in A3. Skipping does not add progress.',
  'route.retryNote': 'Re-practicing a finished step does not increase progress twice.',
  'session.pauseFailed': 'Save not confirmed. Editing is paused. Try Save & exit again.',
  'route.saveFailed': 'Could not save progress.',
  'route.saving': 'Saving…',
  'route.preparing': 'Preparing your learning progress…',
  'route.cardLabel': 'Card {n}',
  'route.practiceBadge': 'practice',
  'session.budgetHeading': 'Round time',
  'session.minutes': '{n} min',
  'session.unlimited': 'No limit',
  'session.start': 'Start',
  'session.continueRound': 'Continue round',
  'session.continueTimedNote': 'Keeps your timed budget; the next questions follow remaining time.',
  'session.remaining': 'About {clock} left · up to {count} question(s)',
  'session.timeOnQuestion': 'On this question {clock}',
  'session.saveAndExit': 'Save & exit',
  'session.roundEnded':
    'This round is full. The text is not finished yet—start another round with the same minutes.',
  'session.articleComplete': 'You finished every step for this text!',
  'session.anotherRound': 'Another round',
  'session.pausedNote': 'Progress saved. Resume anytime from home.',
  'session.resume': 'Resume',
  'article.showOriginal': 'Show original',
  'article.hideOriginal': 'Hide original',
  'article.bodyHiddenNote': 'Body text is hidden by default to avoid accidental peeks.',
  'article.bodyVisibleNote': 'Wireframe note: independent recall restarts after hiding (~30 min).',
  'practice.completeStep': 'Complete step',
  'practice.clozeStubNote':
    'Wireframe cloze: one blank per sentence; first attempt locks. B2 replaces rules.',
  'practice.clozeEmpty': 'No blanks for this paragraph. Skip this step.',
  'practice.clozeInput': 'Blank {n}',
  'practice.checkBlank': 'Check',
  'practice.firstCorrect': 'First try: correct',
  'practice.correctAnswer': 'Correct answer',
  'practice.firstHinted': 'First try: correct with help',
  'practice.firstIncorrect': 'First try: incorrect',
  'practice.hint': 'Hint ({count})',
  'practice.viewComparison': 'View comparison',
  'practice.comparisonNote': 'Comparison shown; this round counts as needing help.',
  'practice.recallStubNote': 'Wireframe recall: type, self-grade, or confirm you forgot.',
  'practice.recallMissing': 'Paragraph not found.',
  'practice.recallInput': 'Recall this paragraph',
  'practice.submitRecall': 'Submit recall',
  'practice.forgot': 'Cannot recall',
  'practice.forgotConfirm': 'Shows the original text and schedules review (wireframe).',
  'practice.keepTrying': 'Keep trying',
  'practice.confirmForgot': 'Confirm forgot',
  'practice.diffMissing': 'Missing',
  'practice.diffExtra': 'Extra',
  'practice.diffOriginal': 'Original',
  'practice.diffAnswer': 'Your answer',
  'practice.recallReview': 'Compare your attempt',
  'practice.recallExact': 'Matches the original',
  'practice.selfPass': 'Recalled independently',
  'practice.selfFail': 'Needs more practice',
  'home.stats': 'Statistics',
  'stats.title': 'Learning statistics',
  'stats.backHome': 'Back to home',
  'stats.sampleNotice': 'Preview sample data: wireframe demo only, not real learning history.',
  'stats.loading': 'Loading statistics…',
  'stats.failed': 'Could not load statistics.',
  'stats.retry': 'Retry',
  'stats.emptyTitle': 'No learning history yet',
  'stats.emptyLead':
    'Once you start practicing, your streak, effective study time, recall accuracy and paragraph heat map appear here.',
  'stats.overviewHeading': 'Learning overview',
  'stats.streakLabel': 'Current streak',
  'stats.streakValue': '{days} days',
  'stats.effectiveTimeLabel': 'Total effective time',
  'stats.independentLabel': 'Paragraphs recalled independently',
  'stats.articlesTouchedLabel': 'Articles touched',
  'stats.queuesDue': '{count} due for review today',
  'stats.queuesWeak': '{count} weak paragraphs',
  'stats.calendarHeading': 'Last 30 days',
  'stats.calendarLegend':
    'Darker cells mean more effective study time that day; blank means no practice.',
  'stats.calendarDayIdle': '{day}: no study',
  'stats.calendarDayLabel': '{day}: {duration} studied',
  'stats.trendHeading': 'Accuracy trend',
  'stats.trendLead':
    'Weekly first independent recall pass rate, shown separately from later-day independent recall.',
  'stats.accuracyAverage': 'Average accuracy',
  'stats.trendEmpty': 'No trend data yet.',
  'stats.trendAccuracyAria': '{week} accuracy {rate}',
  'stats.hintHeading': 'Hint dependency rate',
  'stats.hintLead': 'Weekly share of answers that needed help; lower is more independent.',
  'stats.hintAverage': 'Average hint dependency',
  'stats.hintAria': '{week} hint dependency {rate}',
  'stats.weeklySeconds': 'Total effective time this period {duration} (max single week {max})',
  'stats.articlesHeading': 'Article mastery',
  'stats.heatmapHeading': 'Paragraph weak-spot heat map',
  'stats.heatmapLead': 'Each paragraph is colored by review state to spot weak spots quickly.',
  'stats.weakHeading': 'Weak paragraphs to focus on',
  'stats.weakEmpty': 'No weak paragraphs right now. Keep it up!',
  'stats.paragraphLabel': 'Paragraph {id}',
  'stats.articleProgress': '{independent}/{total} independent · {weak} weak',
  'stats.articleDue': 'Earliest review: {day}',
  'stats.dueBadge': 'Due today',
  'stats.weakBadge': 'Weak',
  'stats.cardPassRate': 'Recent pass {passed}/{graded} rounds',
  'stats.cardIndependentCount': '{count} independent recalls',
  'stats.cardLastOutcome': 'Last result: {outcome}',
  'stats.cardClozePractice': 'Cloze first-try accuracy {rate} ({count} blanks)',
  'stats.cardDelayedTyping': 'Later-day typing pass rate {rate} ({count} tries)',
  'stats.cardVerified': '{verified} verified · {pending} pending verification',
  'stats.heatUnpracticed': 'Not practiced',
  'stats.heatPending': 'Practiced, pending verification',
  'stats.heatIndependent': 'Independent',
  'stats.heatNeedsPractice': 'Needs practice',
  'stats.heatForgot': 'Forgot',
  'stats.heatDue': 'Due for review',
  'stats.outcomeIndependent': 'Recalled independently',
  'stats.outcomeNeedsPractice': 'Needs practice',
  'stats.outcomePartial': 'Partially recalled',
  'stats.outcomeForgot': 'Forgot',
  'stats.outcomeNone': 'No record yet',
};

const catalogs: Record<UiLanguage, Record<MessageKey, string>> = { zh, en };

export function formatMessage(
  language: UiLanguage,
  key: MessageKey,
  params?: Record<string, string | number>,
): string {
  let text = catalogs[language][key];
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}
