import { describe, expect, it } from 'vitest';
import { median, roundUpTo100, suggestFor } from './suggest';
import type { PlanItem } from '../types';

const item = (name: string, est: number, spent: number, kind: PlanItem['kind'] = 'daily') =>
  ({ name, kind, budget_paise: est, spent_paise: spent }) as PlanItem;
const plan = (mk: string, ...items: PlanItem[]) => ({ month_key: mk, items });

describe('suggestions (HIS-41)', () => {
  it('median of odd and even counts', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 4])).toBe(2.5);
    expect(median([])).toBe(0);
  });
  it('rounds up to ₹100, never below ₹100', () => {
    expect(roundUpTo100(900001)).toBe(910000);
    expect(roundUpTo100(900000)).toBe(900000);
    expect(roundUpTo100(0)).toBe(10000);
  });
  it('uses the last three months and flags repeated overspend', () => {
    const plans = [
      plan('2026-11', item('Food', 900000, 950050)),
      plan('2026-10', item('Food', 900000, 880000)),
      plan('2026-09', item(' food ', 900000, 1000000)),
      plan('2026-08', item('Food', 900000, 5000000)),            // 4 months back: ignored
    ];
    expect(suggestFor('2026-12', item('Food', 900000, 0), plans))
      .toEqual({ paise: 960000, months: 3, flagged: true });
  });
  it('uses fewer months, matches the type, and keeps the estimate without history', () => {
    const plans = [plan('2026-11', item('Food', 900000, 700000)), plan('2026-10', item('Food', 1, 1, 'fixed'))];
    expect(suggestFor('2026-12', item('Food', 900000, 0), plans)).toEqual({ paise: 700000, months: 1, flagged: false });
    expect(suggestFor('2026-12', item('Gym', 150000, 0), plans)).toEqual({ paise: 150000, months: 0, flagged: false });
  });
});
