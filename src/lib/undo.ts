/**
 * HIS-26 (EN-08): undo the last entry action.
 *
 * Only the most recent action can be undone, from the toast shown right after it:
 *  - add / duplicate → the new entry is deleted (it goes to the server trash)
 *  - edit            → the previous values are written back (references cleared explicitly)
 *  - delete          → the entry is restored from the server trash with the same id, so any
 *                      saving change keyed on it lines up again (AT-05)
 */
import type { QueryClient } from '@tanstack/react-query';
import { transactions } from './api';
import { mkOf } from './format';
import { invalidateMoney } from './queryKeys';
import type { Transaction } from '../types';

export type UndoAction =
  | { kind: 'create'; tx: Transaction }
  | { kind: 'update'; before: Transaction; after: Transaction }
  | { kind: 'delete'; tx: Transaction };

/** Fields written back when an edit is undone. */
export function snapshot(tx: Transaction): Partial<Transaction> {
  return {
    type: tx.type,
    amount_paise: tx.amount_paise,
    date: tx.date,
    time: tx.time,
    account_id: tx.account_id,
    to_account_id: tx.to_account_id ?? null,
    category_id: tx.category_id ?? null,
    subcategory_id: tx.subcategory_id ?? null,
    plan_item_id: tx.plan_item_id ?? null,
    note: tx.note ?? '',
    tags: tx.tags ?? [],
    oneoff: !!tx.oneoff,
    is_hidden: tx.is_hidden,
  };
}

let last: UndoAction | null = null;

export function remember(action: UndoAction): void {
  last = action;
}

/** Undo `action` (default: the last one). Resolves to a short message for a toast. */
export async function undo(qc: QueryClient, action: UndoAction | null = last): Promise<string> {
  if (!action) return 'Nothing to undo.';
  if (last === action) last = null;
  let months: string[];
  if (action.kind === 'create') {
    await transactions.delete(action.tx.id);
    months = [mkOf(action.tx.date)];
  } else if (action.kind === 'update') {
    await transactions.update(action.after.id, snapshot(action.before));
    months = [mkOf(action.before.date), mkOf(action.after.date)];
  } else {
    await transactions.restore(action.tx.id);
    months = [mkOf(action.tx.date)];
  }
  await invalidateMoney(qc, ...months);
  return action.kind === 'delete' ? 'Entry restored.' : 'Undone.';
}
