import type { QueryClient } from '@tanstack/react-query';

/**
 * Invalidate every query whose data depends on money movement: transactions,
 * the month's plan (stats/ES/pending), all plans, account balances, reports and
 * category usage counts (HIS-24: a saved entry shows everywhere at once).
 * Call after creating/updating/deleting a transaction, transfer or recurring post.
 * @param mk month key of the affected entry ("2026-11"); pass several when an
 *           edit moves an entry between months.
 */
export function invalidateMoney(qc: QueryClient, ...mks: string[]): Promise<void> {
  const keys: unknown[][] = [['transactions'], ['transaction'], ['plans'], ['accounts'], ['reports'], ['categories'], ['money-in-hand'], ['pending-days'], ['tags'], ['entry-preview']];
  for (const mk of new Set(mks)) keys.push(['plan', mk]);
  if (mks.length === 0) keys.push(['plan']);
  return Promise.all(keys.map((queryKey) => qc.invalidateQueries({ queryKey }))).then(() => undefined);
}

/**
 * Invalidate plan data only (estimate edits, toggles, approvals): the month's
 * plan and the plans list (pending counts / month records).
 */
export function invalidatePlan(qc: QueryClient, mk: string): Promise<void> {
  return Promise.all([
    qc.invalidateQueries({ queryKey: ['plan', mk] }),
    qc.invalidateQueries({ queryKey: ['plans'] }),
  ]).then(() => undefined);
}
