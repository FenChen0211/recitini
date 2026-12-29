import { readFileSync, writeFileSync } from 'node:fs';
import { format } from 'prettier';
import { test, expect } from 'vitest';
import {
  B2_MAIN_SAMPLE_FIXTURE,
  B2_SPOT_CHECK_FIXTURES,
  B3_ACCEPTANCE_FIXTURES,
  B3_STORAGE_FIXTURES,
} from './index.js';

for (const [name, sample] of Object.entries({
  'b2-main-sample': B2_MAIN_SAMPLE_FIXTURE,
  'b2-spot-check': B2_SPOT_CHECK_FIXTURES,
  'b3-acceptance-samples': B3_ACCEPTANCE_FIXTURES,
  'b3-storage': B3_STORAGE_FIXTURES,
})) {
  test(name + ' JSON matches the typed fixture', async () => {
    const path = new URL('../../fixtures/' + name + '.json', import.meta.url);
    if (process.env['RECITINI_WRITE_FIXTURES'] === '1')
      writeFileSync(
        path,
        await format(JSON.stringify(sample), { parser: 'json', printWidth: 100 }),
      );
    expect(JSON.parse(readFileSync(path, 'utf8'))).toStrictEqual(sample);
  });
}
