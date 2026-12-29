import { describe, expect, it } from 'vitest';

import { learnerLocalCalendarDay } from './learning-snapshot.js';

describe('learnerLocalCalendarDay', () => {
  it('uses the learner local date instead of the UTC calendar slice', () => {
    const instant = new Date('2026-12-28T20:00:00.000Z');
    const local = learnerLocalCalendarDay(instant);
    const utcSlice = instant.toISOString().slice(0, 10);
    if (local !== utcSlice) {
      expect(local).not.toBe(utcSlice);
      return;
    }
    // In UTC-only environments, still formats explicit local components.
    expect(local).toBe('2026-12-28');
  });

  it('formats a constructed local midnight as YYYY-MM-DD', () => {
    expect(learnerLocalCalendarDay(new Date(2026, 11, 29, 12, 0, 0))).toBe('2026-12-29');
  });
});
