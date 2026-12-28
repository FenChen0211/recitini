import type { TextDocument } from '@recitini/contracts';

import { buildTextDocumentStub } from './segmentation-stub.js';

export const DEMO_ZH_ID = 'demo-zh-passage';
export const DEMO_EN_ID = 'demo-en-passage';

const demoZhBody = `晨光透过窗帘，教室还安静。

王老师请了客人。Mr. Lee 来自 New York，听讲很认真。

我们轮流介绍自己喜欢的诗。我先背了两句，掌声很轻。`;

const demoEnBody = `Morning light slides across the quiet classroom.

Ms. Wang welcomes a guest. Mr. Lee arrives from New York and listens closely.

We take turns sharing a poem we love. I recite two lines first, then soft applause.`;

export const DEMO_ZH_DOCUMENT: TextDocument = buildTextDocumentStub({
  id: DEMO_ZH_ID,
  contentVersion: 'cv-demo-zh-1',
  title: '演示范文 · 晨课',
  bodyLanguage: 'zh',
  bodyText: demoZhBody,
});

export const DEMO_EN_DOCUMENT: TextDocument = buildTextDocumentStub({
  id: DEMO_EN_ID,
  contentVersion: 'cv-demo-en-1',
  title: 'Demo · Morning class',
  bodyLanguage: 'en',
  bodyText: demoEnBody,
});

export const BUILTIN_DEMO_DOCUMENTS: readonly TextDocument[] = [DEMO_ZH_DOCUMENT, DEMO_EN_DOCUMENT];

export function findBuiltinDemo(articleId: string): TextDocument | undefined {
  return BUILTIN_DEMO_DOCUMENTS.find((doc) => doc.id === articleId);
}
