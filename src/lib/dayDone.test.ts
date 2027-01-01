import { describe, expect, it } from 'vitest';
import { doneBarState, groupByDate, isTypingTarget, summaryTotals } from './dayDone';
import { daySummary } from './reminders';
import type { Transaction } from '../types';

const tx = (p: Partial<Transaction>) => ({ date: '2026-12-27', type: 'expense', amount_paise: 0, is_hidden: false, ...p }) as Transaction;

describe('Done for today bar (27 Dec 2026)', () => {
  const base = { native: true, date: '2026-12-27', days: {}, sheetOpen: false, typing: false };
  it('active until today is confirmed, then done; an earlier day does not count', () => {
    expect(doneBarState(base)).toBe('active');
    expect(doneBarState({ ...base, days: { '2026-12-26': 'done' } })).toBe('active');
    expect(doneBarState({ ...base, days: { '2026-12-27': 'pending' } })).toBe('active');
    expect(doneBarState({ ...base, days: { '2026-12-27': 'done' } })).toBe('done');
    expect(doneBarState({ ...base, days: { '2026-12-27': 'none' } })).toBe('done');
    expect(doneBarState({ ...base, days: undefined })).toBe('active');
  });
  it('active again on a new day', () => {
    const days = { '2026-12-27': 'done' };
    expect(doneBarState({ ...base, days })).toBe('done');
    expect(doneBarState({ ...base, days, date: '2026-12-28' })).toBe('active');
  });
  it('hidden off the phone app, with a sheet open, or with the keyboard up', () => {
    expect(doneBarState({ ...base, native: false })).toBe('hidden');
    expect(doneBarState({ ...base, sheetOpen: true })).toBe('hidden');
    expect(doneBarState({ ...base, typing: true, days: { '2026-12-27': 'done' } })).toBe('hidden');
  });
  it('text fields bring the keyboard; buttons and checkboxes do not', () => {
    // tests run without a DOM: plain objects with the fields the check reads
    const el = (tag: string, type?: string) => ({ tagName: tag.toUpperCase(), type, isContentEditable: false }) as unknown as Element;
    expect(isTypingTarget(el('input'))).toBe(true);
    expect(isTypingTarget(el('input', 'search'))).toBe(true);
    expect(isTypingTarget(el('textarea'))).toBe(true);
    expect(isTypingTarget(el('input', 'checkbox'))).toBe(false);
    expect(isTypingTarget(el('button'))).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});

describe("Home: today's In / Out uses daySummary", () => {
  it('counts every visible entry of today; hidden ones and transfers count in neither', () => {
    const list = Array.from({ length: 60 }, () => tx({ amount_paise: 100 }));   // more than the old limit of 50
    list.push(tx({ type: 'income', amount_paise: 5000 }), tx({ type: 'transfer', amount_paise: 999 }),
      tx({ amount_paise: 77700, is_hidden: true }), tx({ type: 'income', amount_paise: 1, is_hidden: true }));
    const s = daySummary('2026-12-27', list);
    expect(s.expense).toBe(6000);
    expect(s.income).toBe(5000);
  });
  it('with hidden shown (1 Jan 2027), the shown hidden entries count too', () => {
    const list = [tx({ amount_paise: 100 }), tx({ amount_paise: 77700, is_hidden: true }),
      tx({ type: 'income', amount_paise: 1, is_hidden: true }), tx({ type: 'transfer', amount_paise: 999, is_hidden: true })];
    const s = daySummary('2026-12-27', list, true);
    expect([s.expense, s.income, s.count]).toEqual([77800, 1, 4]);
    expect(daySummary('2026-12-27', list).expense).toBe(100);   // the alarm's view is unchanged
  });
});

describe('Entries: day group totals', () => {
  const rows = [
    tx({ date: '2026-12-26', amount_paise: 300 }),
    tx({ date: '2026-12-27', amount_paise: 1250 }),
    tx({ date: '2026-12-27', type: 'income', amount_paise: 10000 }),
    tx({ date: '2026-12-27', type: 'transfer', amount_paise: 500 }),
    tx({ date: '2026-12-25', type: 'income', amount_paise: 200 }),
  ];
  it('groups newest first with each day In / Out', () => {
    const g = groupByDate(rows);
    expect(g.map((x) => [x.date, x.income, x.expense, x.complete])).toEqual([
      ['2026-12-27', 10000, 1250, true],
      ['2026-12-26', 0, 300, true],
      ['2026-12-25', 200, 0, true],
    ]);
    expect(summaryTotals(rows)).toEqual({ income: 10200, expense: 1550 });
  });
  it('the oldest group is incomplete while more entries are still to load', () => {
    const g = groupByDate(rows, true);
    expect(g.map((x) => x.complete)).toEqual([true, true, false]);
    expect(groupByDate([], true)).toEqual([]);
  });
  it('shown hidden entries count in their day (the list has them only while shown)', () => {
    const g = groupByDate([...rows, tx({ date: '2026-12-27', amount_paise: 4000, is_hidden: true })]);
    expect([g[0].income, g[0].expense]).toEqual([10000, 5250]);
  });
});
