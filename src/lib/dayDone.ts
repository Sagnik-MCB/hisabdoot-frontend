import type { Transaction } from '../types';

/**
 * 27 Dec 2026: the "Done for today" bar above the bottom menu.
 * - hidden: not the phone app (no day-end alarms), a sheet is open, or the keyboard is up;
 * - done: today is already confirmed (here, in Pending days, or from the alarm after sync);
 * - active: otherwise. A new day starts active again, because only today's state is read.
 */
export type DoneBarState = 'hidden' | 'active' | 'done';

export function doneBarState(o: {
  native: boolean; date: string; days: Record<string, string> | undefined; sheetOpen: boolean; typing: boolean;
}): DoneBarState {
  if (!o.native || o.sheetOpen || o.typing) return 'hidden';
  const v = o.days?.[o.date];
  return v === 'done' || v === 'none' ? 'done' : 'active';
}

/** A field that brings up the phone keyboard. */
export function isTypingTarget(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const t = ((el as HTMLInputElement).type || 'text').toLowerCase();
    return !['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'color', 'file', 'image', 'hidden'].includes(t);
  }
  return (el as HTMLElement).isContentEditable === true;
}

/** Income and expense of a list (transfers count in neither). */
export function summaryTotals(txs: Transaction[]): { income: number; expense: number } {
  let income = 0;
  let expense = 0;
  for (const tx of txs) {
    if (tx.type === 'income') income += tx.amount_paise;
    else if (tx.type === 'expense') expense += tx.amount_paise;
  }
  return { income, expense };
}

export interface DayGroup { date: string; items: Transaction[]; income: number; expense: number; complete: boolean }

/**
 * Entries grouped by day, newest first, each with its In / Out.
 * 27 Dec 2026: when the list is not fully loaded (`more`), the oldest group may be missing
 * entries, so it is marked incomplete and its totals are not shown.
 */
export function groupByDate(txs: Transaction[], more = false): DayGroup[] {
  const map = new Map<string, Transaction[]>();
  for (const tx of txs) {
    const list = map.get(tx.date) ?? [];
    list.push(tx);
    map.set(tx.date, list);
  }
  const groups = Array.from(map.entries())
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([date, items]) => ({ date, items, ...summaryTotals(items), complete: true }));
  if (more && groups.length > 0) groups[groups.length - 1].complete = false;
  return groups;
}
