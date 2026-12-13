import { describe, expect, it } from 'vitest';
import { fmt, short, today, addDays, isoDate } from './format';
import { rupeeInputToPaise, previewEsDelta } from './calc';

describe('fmt (Indian format, HIS-20)', () => {
  it('formats zero', () => {
    expect(fmt(0)).toBe('₹0');
  });
  it('hides .00 when paise are zero', () => {
    expect(fmt(1_000_00)).toBe('₹1,000');
    expect(fmt(1_00_000_00)).toBe('₹1,00,000');
    expect(fmt(10_000_00)).toBe('₹10,000');
  });
  it('shows paise when non-zero', () => {
    expect(fmt(1_00_000_50)).toBe('₹1,00,000.50');
    expect(fmt(1_23_45_678_50)).toBe('₹1,23,45,678.50');
    expect(fmt(5)).toBe('₹0.05');
  });
  it('handles negatives with the minus sign', () => {
    expect(fmt(-1_000_00)).toBe('−₹1,000');
    expect(fmt(-1_23_45_678_50)).toBe('−₹1,23,45,678.50');
  });
  it('supports explicit sign', () => {
    expect(fmt(2_500_00, true)).toBe('+₹2,500');
    expect(fmt(-2_500_00, true)).toBe('−₹2,500');
    expect(fmt(0, true)).toBe('₹0');
  });
  it('rounds fractional paise', () => {
    expect(fmt(7499.6)).toBe('₹75');
  });
});

describe('short (axis ticks)', () => {
  it('uses ₹ and k / L / Cr', () => {
    expect(short(0)).toBe('₹0');
    expect(short(950_00)).toBe('₹950');
    expect(short(10_000_00)).toBe('₹10k');
    expect(short(2_50_000_00)).toBe('₹2.5L');
    expect(short(1_00_000_00)).toBe('₹1L');
    expect(short(1_20_00_000_00)).toBe('₹1.2Cr');
    expect(short(12_34_56_789_00)).toBe('₹12.35Cr');
  });
  it('handles negatives', () => {
    expect(short(-3_00_000_00)).toBe('−₹3L');
  });
});

describe('local dates (HIS-13)', () => {
  it('today() uses the local calendar day, not UTC', () => {
    // 00:30 local on 3 Dec: in IST this is still 2 Dec in UTC.
    expect(today(new Date(2026, 11, 3, 0, 30))).toBe('2026-12-03');
    expect(today(new Date(2026, 11, 3, 23, 59))).toBe('2026-12-03');
  });
  it('isoDate pads month and day', () => {
    expect(isoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
  it('addDays crosses month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-11-05', 0)).toBe('2026-11-05');
    expect(addDays('2026-11-05', -30)).toBe('2026-10-06');
  });
});

describe('rupeeInputToPaise (HIS-12)', () => {
  it('converts rupee strings to integer paise', () => {
    expect(rupeeInputToPaise('120.50')).toBe(12050);
    expect(rupeeInputToPaise('0.1')).toBe(10);
    expect(rupeeInputToPaise('1.005')).toBe(101);
    expect(rupeeInputToPaise('')).toBe(0);
    expect(rupeeInputToPaise('-5')).toBe(0);
  });
});

describe('previewEsDelta', () => {
  const item = { budget_paise: 1000_00, spent_paise: 900_00, is_done: false };
  it('unplanned expense lowers ES by the full amount', () => {
    expect(previewEsDelta('expense', 50_00, null)).toBe(-50_00);
  });
  it('income raises ES', () => {
    expect(previewEsDelta('income', 50_00, null)).toBe(50_00);
  });
  it('item expense only moves ES beyond the estimate', () => {
    expect(previewEsDelta('expense', 50_00, item)).toBe(0);
    expect(previewEsDelta('expense', 150_00, item)).toBe(-50_00);
  });
  it('completed item counts the whole amount', () => {
    expect(previewEsDelta('expense', 50_00, { ...item, is_done: true })).toBe(-50_00);
  });
  it('income on an item only moves ES when it brings overspending back', () => {
    expect(previewEsDelta('income', 50_00, item)).toBe(0);
    const over = { budget_paise: 1000_00, spent_paise: 1200_00, is_done: false };
    expect(previewEsDelta('income', 50_00, over)).toBe(50_00);
    expect(previewEsDelta('income', 500_00, over)).toBe(200_00);
    expect(previewEsDelta('income', 50_00, { ...item, is_done: true })).toBe(50_00);
  });
});
