// Break testing 09 Dec 2026: bad saved values never show as NaN, input cannot grow forever.
import { describe, expect, it, vi } from 'vitest';
import { dLabel, dFull, mLabel, daysIn, addDays, addMonth, t12 } from './format';
import { paiseToRupeeStr, previewSaving } from './calc';
import { to12, addMinutes } from './reminders';
import { periodDates, reportFileName } from './reportPeriod';
import { pressKey } from './amountExpr';

vi.mock('@codetrix-studio/capacitor-google-auth', () => ({ GoogleAuth: {} }));
vi.mock('@capacitor/preferences', () => ({ Preferences: {} }));

const noNaN = (s: string) => expect(s).not.toMatch(/NaN|undefined|Invalid/);

describe('bad values from old data', () => {
  it('date and time helpers never show NaN', () => {
    for (const d of ['', 'garbage', '2026-13-01', '0000-00-00']) {
      noNaN(dLabel(d)); noNaN(dFull(d)); noNaN(addDays(d, 1));
      noNaN(mLabel(d.slice(0, 7))); noNaN(addMonth(d.slice(0, 7), 1));
      expect(Number.isNaN(daysIn(d.slice(0, 7)))).toBe(false);
    }
    for (const t of ['', 'ab:cd', '１２:００', '25:00']) { noNaN(t12(t)); noNaN(to12(t)); noNaN(addMinutes(t, 30)); }
    expect(dLabel('2026-12-05')).toBe('5 Dec');
    expect(t12('21:30')).toBe('9:30 PM');
    expect(addMinutes('23:50', 20)).toBe('00:10');
    expect(paiseToRupeeStr(NaN)).toBe('');
    expect(previewSaving(NaN, [100, NaN])).toBe(-100);
    noNaN(JSON.stringify(periodDates('month', 'garbage')));
  });

  it('report file name stays short', () => {
    expect(reportFileName('x'.repeat(500)).length).toBeLessThan(100);
  });

  it('amount input stops growing', () => {
    let s = '';
    for (let i = 0; i < 3000; i++) s = pressKey(s, ['9', '+', '.', '×', '0'][i % 5]);
    expect(s.length).toBeLessThanOrEqual(61);
  });

  it('a broken saved backup date does not stop Drive backups', async () => {
    const { backupDue, backupStale } = await import('./drive');
    expect(backupDue('garbage', '2026-12-09')).toBe(true);
    expect(backupStale('garbage')).toBe(true);
  });
});

describe('2nd break test 09 Dec 2026', () => {
  it('caps a huge typed amount instead of losing precision', async () => {
    const { rupeeInputToPaise, MAX_INPUT_PAISE } = await import('./calc');
    expect(rupeeInputToPaise('12345678901234567890')).toBe(MAX_INPUT_PAISE);
    expect(Number.isSafeInteger(rupeeInputToPaise('9'.repeat(400)))).toBe(true);
    expect(rupeeInputToPaise('123.45')).toBe(12345);
  });
});

describe('3rd break test 10 Dec 2026', () => {
  it('reads a negative money in hand', async () => {
    const { signedRupeeInputToPaise } = await import('./calc');
    expect(signedRupeeInputToPaise('-1234.5')).toBe(-123450);
    expect(signedRupeeInputToPaise(' 10 ')).toBe(1000);
    expect(signedRupeeInputToPaise('-')).toBe(0);
  });
});
