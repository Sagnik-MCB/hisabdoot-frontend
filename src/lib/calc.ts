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
  return inHandPaise - estimatesPaise.reduce((s, e) => s + e, 0);
}

/**
 * Change to the estimated saving that saving one new, not-yet-saved entry would
 * cause. Mirrors the server's `targets()` rule for a single entry:
 * - income: +amount
 * - unplanned expense: −amount
 * - expense on an open item: only the part beyond max(estimate, already spent)
 * - expense on a completed item: −amount
 */
export function previewEsDelta(
  type: 'expense' | 'income' | 'transfer',
  amountPaise: number,
  item: Pick<PlanItem, 'budget_paise' | 'spent_paise' | 'is_done'> | null,
): number {
  if (type === 'income') return amountPaise;
  if (type !== 'expense') return 0;
  if (!item) return -amountPaise;
  if (item.is_done) return -amountPaise;
  const before = Math.max(item.budget_paise, item.spent_paise);
  const after = Math.max(item.budget_paise, item.spent_paise + amountPaise);
  return before - after;
}

/**
 * Evaluate a simple arithmetic expression string safely.
 * Supports +, -, *, /, parentheses, decimal numbers.
 * Returns NaN on invalid input.
 */
export function evalExpr(expr: string): number {
  // Allow only digits, operators, dots, whitespace, parens
  const safe = /^[\d\s+\-*/().]+$/.test(expr);
  if (!safe) return NaN;
  try {
    // Replace × ÷ with * /
    const normalized = expr.replace(/×/g, '*').replace(/÷/g, '/');
    // eslint-disable-next-line no-new-func
    const result = Function('"use strict"; return (' + normalized + ')')() as unknown;
    if (typeof result !== 'number' || !isFinite(result)) return NaN;
    return result;
  } catch {
    return NaN;
  }
}

/**
 * Convert a rupee string input ("120.50") to paise integer without float maths.
 * A third decimal rounds half up. Returns 0 on empty/invalid/negative.
 */
export function rupeeInputToPaise(value: string): number {
  const m = /^\s*(\d*)(?:\.(\d*))?\s*$/.exec(value ?? '');
  if (!m || (!m[1] && !m[2])) return 0;
  const whole = m[1] ? parseInt(m[1], 10) : 0;
  const frac = (m[2] ?? '').padEnd(3, '0');
  let paise = whole * 100 + parseInt(frac.slice(0, 2), 10);
  if (parseInt(frac[2], 10) >= 5) paise += 1;
  return paise;
}

/**
 * Convert paise to a rupee decimal string for input fields ("120.50", "120").
 */
export function paiseToRupeeStr(paise: number): string {
  const p = Math.round(paise);
  const abs = Math.abs(p);
  const rem = abs % 100;
  const str = `${Math.floor(abs / 100)}${rem ? '.' + String(rem).padStart(2, '0') : ''}`;
  return p < 0 ? `-${str}` : str;
}
