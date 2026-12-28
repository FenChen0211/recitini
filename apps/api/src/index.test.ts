import { describe, expect, it } from 'vitest';

import { CONTRACTS_VERSION } from '@recitini/contracts';

describe('@recitini/api', () => {
  it('can read shared contracts', () => {
    expect(CONTRACTS_VERSION).toBe('0.0.0');
  });
});
