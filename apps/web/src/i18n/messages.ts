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
  | 'article.loadFailed';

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
