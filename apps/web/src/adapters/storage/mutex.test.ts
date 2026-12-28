import { describe, expect, it } from 'vitest';

import { createKeyedMutex } from './mutex.js';

describe('createKeyedMutex', () => {
  it('drops idle lock scopes after work completes', async () => {
    const mutex = createKeyedMutex();

    for (let index = 0; index < 50; index += 1) {
      await mutex.runExclusive(`scope-${String(index)}`, async () => {
        await Promise.resolve();
      });
    }

    expect(mutex.tailCount()).toBe(0);
  });
});
