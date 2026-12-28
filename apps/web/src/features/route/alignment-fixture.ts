import type { TextDocument } from '@recitini/contracts';

import { buildTextDocumentStub } from '../library/segmentation-stub.js';

/** Three paragraphs × two sentences — used to verify the ten-step wireframe route (DEVELOPMENT_PLAN §5). */
const body = `甲段第一句。甲段第二句。

乙段第一句。乙段第二句。

丙段第一句。丙段第二句。`;

export const ALIGNMENT_WIREFRAME_DOCUMENT: TextDocument = buildTextDocumentStub({
  id: 'alignment-3x2',
  contentVersion: 'cv-alignment-3x2',
  title: 'Alignment · three paragraphs',
  bodyLanguage: 'zh',
  bodyText: body,
});
