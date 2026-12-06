import { addMonth } from './format';
import type { MonthlyPlan, PlanItem } from '../types';

/** HIS-41 (ES-08): suggested estimate for next month. */
export interface Suggestion {
  /** Median of the last (up to) 3 months' actual spending, rounded up to ₹100. */
  paise: number;
  /** Months the median is based on (0 = no history, the last estimate is kept). */
  months: number;
  /** Exceeded its estimate in 2 or more of the last 3 months. */
  flagged: boolean;
}

const ROUND = 10000; // ₹100 in paise

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const v = [...values].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

export const roundUpTo100 = (paise: number): number => Math.max(ROUND, Math.ceil(paise / ROUND) * ROUND);

const key = (i: Pick<PlanItem, 'name' | 'kind'>) => `${i.kind}|${i.name.trim().toLowerCase()}`;

/**
 * For each item of the plan being copied, look at the same item (same name and type) in the
 * 3 months before `monthKey` and suggest the median of what was actually spent.
 */
export function suggestFor(
  monthKey: string,
  item: Pick<PlanItem, 'name' | 'kind' | 'budget_paise'>,
  plans: Pick<MonthlyPlan, 'month_key' | 'items'>[],
): Suggestion {
  const history: Array<{ actual: number; est: number }> = [];
  for (let n = 1; n <= 3; n++) {
    const p = plans.find((x) => x.month_key === addMonth(monthKey, -n));
    const it = p?.items.find((i) => !i.removed && key(i) === key(item));
    if (it) history.push({ actual: it.spent_paise, est: it.budget_paise });
  }
  if (history.length === 0) return { paise: item.budget_paise, months: 0, flagged: false };
  return {
    paise: roundUpTo100(median(history.map((h) => h.actual))),
    months: history.length,
    flagged: history.filter((h) => h.actual > h.est).length >= 2,
  };
}
