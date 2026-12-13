/**
 * Client-side helpers for HisabDoot amounts.
 * All amounts in paise (integer). ₹1 = 100 paise.
 *
 * The plan engine (item stats, ES, forecast, pending changes, balances) lives on
 * the server (HIS-12 single engine); the client only previews unsaved input.
 */

import type { PlanItem } from '../types';

/**
 * Suggested saving from items for a NEW plan form preview.
 * preview: M - sum(estimates)
 */
export function previewSaving(inHandPaise: number, estimatesPaise: number[]): number {
  const n = (v: number) => (Number.isFinite(v) ? v : 0);   // a half-typed field never shows NaN
  return n(inHandPaise) - estimatesPaise.reduce((s, e) => s + n(e), 0);
}

/**
 * Change to the estimated saving that saving one new, not-yet-saved entry would
 * cause. Mirrors the server's `targets()` rule for a single entry:
 * - income: +amount
 * - unplanned expense: −amount
 * - expense on an open item: only the part beyond max(estimate, already spent)
 * - expense on a completed item: −amount
 * - income on an item counts against its spending (decision 13 Dec 2026): on an open item
 *   only the part that brings spending back under max(estimate, spent); on a completed
 *   item +amount
 */
export function previewEsDelta(
  type: 'expense' | 'income' | 'transfer',
  amountPaise: number,
  item: Pick<PlanItem, 'budget_paise' | 'spent_paise' | 'is_done'> | null,
): number {
  if (type === 'income') {
    if (!item || item.is_done) return amountPaise;
    return Math.max(item.budget_paise, item.spent_paise) - Math.max(item.budget_paise, item.spent_paise - amountPaise);
  }
  if (type !== 'expense') return 0;
  if (!item) return -amountPaise;
  if (item.is_done) return -amountPaise;
  const before = Math.max(item.budget_paise, item.spent_paise);
  const after = Math.max(item.budget_paise, item.spent_paise + amountPaise);
  return before - after;
}

/** Largest paise value an input turns into (the server's backup limit, 10^15). */
export const MAX_INPUT_PAISE = 1_000_000_000_000_000;

/**
 * Convert a rupee string input ("120.50") to paise integer without float maths.
 * A third decimal rounds half up. Returns 0 on empty/invalid/negative.
 */
/** Like rupeeInputToPaise, with an optional leading minus: money in hand is negative when a
 * card is spent beyond the cash (3rd break test 10 Dec 2026). */
export function signedRupeeInputToPaise(value: string): number {
  const s = (value ?? '').trim();
  return s.startsWith('-') ? 0 - rupeeInputToPaise(s.slice(1)) || 0 : rupeeInputToPaise(s);
}

export function rupeeInputToPaise(value: string): number {
  const m = /^\s*(\d*)(?:\.(\d*))?\s*$/.exec(value ?? '');
  if (!m || (!m[1] && !m[2])) return 0;
  const whole = m[1] ? parseInt(m[1], 10) : 0;
  const frac = (m[2] ?? '').padEnd(3, '0');
  let paise = whole * 100 + parseInt(frac.slice(0, 2), 10);
  if (parseInt(frac[2], 10) >= 5) paise += 1;
  // 2nd break test 09 Dec 2026: 20 digits gave 1.23e+21 (precision lost, sent as "1.23e+21").
  // Capped at the largest whole number the server takes; the server then says it is too large.
  return Math.min(paise, MAX_INPUT_PAISE);
}

/**
 * Convert paise to a rupee decimal string for input fields ("120.50", "120").
 */
export function paiseToRupeeStr(paise: number): string {
  if (!Number.isFinite(paise)) return '';
  const p = Math.round(paise);
  const abs = Math.abs(p);
  const rem = abs % 100;
  const str = `${Math.floor(abs / 100)}${rem ? '.' + String(rem).padStart(2, '0') : ''}`;
  return p < 0 ? `-${str}` : str;
}
