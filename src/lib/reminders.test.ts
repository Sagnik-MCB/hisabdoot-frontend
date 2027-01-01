import { describe, expect, it } from 'vitest';
import { addMinutes, clampCount, clampGap, daySummary, mergeDays, reminderTimes, to12, vibrates } from './reminders';
import type { Transaction } from '../types';

const tx = (p: Partial<Transaction>) => ({ date: '2026-12-07', type: 'expense', amount_paise: 0, is_hidden: false, ...p }) as Transaction;

describe('day-end reminders (Sprint 6)', () => {
  it('defaults: 10 from 9:00 PM every 15 minutes, last at 11:15 PM (HIS-52)', () => {
    const t = reminderTimes('21:00', 15, 10);
    expect(t).toHaveLength(10);
    expect(t[0]).toBe('21:00');
    expect(to12(t[9])).toBe('11:15 PM');
  });
  it('never fewer than 10 (HIS-51)', () => {
    expect(reminderTimes('21:00', 15, 4)).toHaveLength(10);
    expect(clampCount(3)).toBe(10);
    expect(clampCount(99)).toBe(30);
    expect(clampGap(1)).toBe(5);
  });
  it('the last three vibrate (HIS-50)', () => {
    expect([6, 7, 8, 9].map((i) => vibrates(i, 10))).toEqual([false, true, true, true]);
    expect(vibrates(9, 12)).toBe(true);
    expect(vibrates(8, 12)).toBe(false);
  });
  it('times past midnight wrap but stay in the list (HIS-55)', () => {
    expect(addMinutes('23:50', 15)).toBe('00:05');
    expect(reminderTimes('23:00', 15, 10)[9]).toBe('01:15');
    expect(to12('00:05')).toBe('12:05 AM');
  });
  it('summary counts visible entries only (HIS-56)', () => {
    const s = daySummary('2026-12-07', [
      tx({ amount_paise: 50000 }), tx({ type: 'income', amount_paise: 20000 }),
      tx({ type: 'transfer', amount_paise: 1000 }), tx({ amount_paise: 99900, is_hidden: true }),
      tx({ amount_paise: 700, date: '2026-12-06' }),
    ]);
    expect(s).toEqual({ date: '2026-12-07', count: 3, income: 20000, expense: 50000 });
  });
  it('merging day states never undoes a confirmation', () => {
    const r = mergeDays(
      { '2026-12-01': 'done', '2026-12-02': 'pending', '2026-12-04': 'none' },
      { '2026-12-01': 'pending', '2026-12-02': 'done', '2026-12-03': 'pending', '2026-12-04': 'pending' },
      '2026-12-05',
    );
    expect(r.toServer).toEqual({ '2026-12-02': 'done', '2026-12-03': 'pending' });
    expect(r.toPhone).toEqual({ '2026-12-01': 'done', '2026-12-04': 'none' });
  });
  it('2 Jan 2027: a day done on the server stops its reminders even when the phone has no state for it', () => {
    // before 9 PM the phone reports nothing for today, so the server's done never reached it
    const r = mergeDays({ '2027-01-01': 'done' }, {}, '2027-01-01');
    expect(r.toPhone).toEqual({ '2027-01-01': 'done' });
    expect(r.toServer).toEqual({});
  });
  it('a reinstalled app (empty phone state) gets the recent confirmed days back, not older or future ones', () => {
    const server = { '2027-01-01': 'none', '2026-12-31': 'done', '2026-12-30': 'pending',
      '2026-12-01': 'done', '2026-11-20': 'done', '2027-01-05': 'done' };
    const r = mergeDays(server, {}, '2027-01-01');
    expect(r.toPhone).toEqual({ '2027-01-01': 'none', '2026-12-31': 'done', '2026-12-01': 'done' });
  });
  it('a day already confirmed on the phone is not sent again', () => {
    expect(mergeDays({ '2027-01-01': 'done' }, { '2027-01-01': 'done' }, '2027-01-01').toPhone).toEqual({});
    expect(mergeDays({ '2027-01-01': 'done' }, { '2027-01-01': 'none' }, '2027-01-01').toPhone).toEqual({});
  });
});
