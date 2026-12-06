import { describe, expect, it } from 'vitest';
import { periodBody, periodDates, periodLabel, reportFileName, type PeriodKind } from './reportPeriod';

const p = (kind: PeriodKind, date: string) => ({ kind, date, ...periodDates(kind, date) });

describe('report periods (HIS-62)', () => {
  it('weeks run Sunday to Saturday', () => {
    expect(periodDates('week', '2026-12-06')).toEqual({ from: '2026-12-06', to: '2026-12-12' });
    expect(periodDates('week', '2026-12-12')).toEqual({ from: '2026-12-06', to: '2026-12-12' });
    expect(periodDates('week', '2026-12-01')).toEqual({ from: '2026-11-29', to: '2026-12-05' });
    expect(periodDates('week', '2027-01-01')).toEqual({ from: '2026-12-27', to: '2027-01-02' });
  });
  it('financial year is April to March', () => {
    expect(periodDates('fy', '2027-03-31')).toEqual({ from: '2026-04-01', to: '2027-03-31' });
    expect(periodDates('fy', '2026-04-01')).toEqual({ from: '2026-04-01', to: '2027-03-31' });
    expect(periodLabel(p('fy', '2027-02-10'))).toBe('FY 2026–27');
  });
  it('month, day and labels like the server', () => {
    expect(periodDates('month', '2024-02-10')).toEqual({ from: '2024-02-01', to: '2024-02-29' });
    expect(periodLabel(p('month', '2026-12-06'))).toBe('Dec 2026');
    expect(periodLabel(p('day', '2026-12-06'))).toBe('6 Dec 2026');
    expect(periodLabel(p('week', '2026-12-06'))).toBe('6 Dec – 12 Dec 2026');
  });
  it('custom ranges entered backwards are swapped', () => {
    const c = { kind: 'custom' as const, date: '2026-12-06', from: '2026-12-31', to: '2026-12-01' };
    expect(periodLabel(c)).toBe('1 Dec 2026 to 31 Dec 2026');
    expect(periodBody(c)).toEqual({ kind: 'custom', from_date: '2026-12-01', to_date: '2026-12-31' });
    expect(periodBody(p('week', '2026-12-08'))).toEqual({ kind: 'week', date: '2026-12-08', from_date: '2026-12-06', to_date: '2026-12-12' });
  });
  it('file names are .html and safe', () => {
    expect(reportFileName('6 Dec – 12 Dec 2026')).toBe('HisabDoot_6_Dec_12_Dec_2026.html');
    expect(reportFileName('FY 2026–27')).toBe('HisabDoot_FY_2026_27.html');
  });
});
