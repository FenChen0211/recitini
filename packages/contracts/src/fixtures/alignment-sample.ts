import { CONTRACTS_VERSION } from '../version.js';
import type { TextDocument } from '../text-document.js';

/**
 * Placeholder three-paragraph, six-sentence article for teammate alignment.
 * B1 will replace body text and spans; IDs remain stable for contract tests.
 */
export const ALIGNMENT_SAMPLE: TextDocument = {
  id: 'article-alignment-zh',
  contentVersion: 'cv-alignment-1',
  title: 'Alignment sample (3 paragraphs × 2 sentences)',
  bodyLanguage: 'zh',
  bodyText:
    '春眠不觉晓，处处闻啼鸟。夜来风雨声，花落知多少。\n\n白日依山尽，黄河入海流。欲穷千里目，更上一层楼。\n\n床前明月光，疑是地上霜。举头望明月，低头思故乡。',
  segmentation: { profileId: 'builtin-zh', version: '0' },
  paragraphs: [
    { id: 'p1', range: { start: 0, end: 32 }, sentenceIds: ['p1-s1', 'p1-s2'] },
    { id: 'p2', range: { start: 34, end: 66 }, sentenceIds: ['p2-s1', 'p2-s2'] },
    { id: 'p3', range: { start: 68, end: 100 }, sentenceIds: ['p3-s1', 'p3-s2'] },
  ],
  sentences: [
    { id: 'p1-s1', paragraphId: 'p1', range: { start: 0, end: 16 }, tokenIds: [] },
    { id: 'p1-s2', paragraphId: 'p1', range: { start: 16, end: 32 }, tokenIds: [] },
    { id: 'p2-s1', paragraphId: 'p2', range: { start: 34, end: 50 }, tokenIds: [] },
    { id: 'p2-s2', paragraphId: 'p2', range: { start: 50, end: 66 }, tokenIds: [] },
    { id: 'p3-s1', paragraphId: 'p3', range: { start: 68, end: 84 }, tokenIds: [] },
    { id: 'p3-s2', paragraphId: 'p3', range: { start: 84, end: 100 }, tokenIds: [] },
  ],
  tokens: [],
};

export const ALIGNMENT_EXPECTED_ROUTE_TARGETS = [
  'route-p1-order',
  'route-p2-order',
  'route-p3-order',
  'route-p1-s1-order',
  'route-p1-s2-order',
  'route-p2-s1-order',
  'route-p2-s2-order',
  'route-p3-s1-order',
  'route-p3-s2-order',
  'route-p3-recall',
] as const;

export const ALIGNMENT_CONTRACTS_VERSION = CONTRACTS_VERSION;
