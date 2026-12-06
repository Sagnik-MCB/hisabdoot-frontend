import { describe, expect, it } from 'vitest';
import { safeToSpend, statusCounts } from './dashboard';

describe('dashboard (HIS-40)', () => {
  it('counts only open daily items, never below zero', () => {
    expect(safeToSpend([
      { kind: 'daily', is_done: false, today_can_paise: 27000 },
      { kind: 'daily', is_done: false, today_can_paise: -500 },
      { kind: 'daily', is_done: true, today_can_paise: 9000 },
      { kind: 'reserve', is_done: false, today_can_paise: 50000 },
      { kind: 'fixed', is_done: false, today_can_paise: 150000 },
    ])).toBe(27000);
  });
  it('orders statuses by severity', () => {
    expect(statusCounts([
      { status: 'Safe' }, { status: 'Watch' }, { status: 'Exceeded' }, { status: 'Safe' }, { status: 'Critical', removed: true },
    ])).toEqual([['Exceeded', 1], ['Watch', 1], ['Safe', 2]]);
  });
  it('leaves hidden items out, also when they are shown after unlock (HIS-43)', () => {
    expect(safeToSpend([
      { kind: 'daily', is_done: false, today_can_paise: 27000 },
      { kind: 'daily', is_done: false, hidden: true, today_can_paise: 9000 },
    ])).toBe(27000);
    expect(statusCounts([{ status: 'Safe' }, { status: 'Exceeded', hidden: true }])).toEqual([['Safe', 1]]);
  });
});
