import type { PlanItem, PlanItemStatus } from '../types';

/** HIS-40 (ES-09): safe to spend today = what is left today on open daily items. */
export function safeToSpend(items: Pick<PlanItem, 'kind' | 'is_done' | 'removed' | 'hidden' | 'today_can_paise'>[]): number {
  return items   // HIS-43: a hidden item counts nowhere, also when shown after unlock
    .filter((i) => i.kind === 'daily' && !i.is_done && !i.removed && !i.hidden)
    .reduce((s, i) => s + Math.max(0, i.today_can_paise), 0);
}

const ORDER: PlanItemStatus[] = ['Exceeded', 'Critical', 'Watch', 'Overspend Risk', 'Safe', 'Completed'];

/** Item count per status, most severe first, statuses with no item left out. */
export function statusCounts(items: Pick<PlanItem, 'status' | 'removed' | 'hidden'>[]): Array<[PlanItemStatus, number]> {
  const n = new Map<PlanItemStatus, number>();
  for (const i of items) if (!i.removed && !i.hidden) n.set(i.status, (n.get(i.status) ?? 0) + 1);
  return ORDER.filter((s) => n.has(s)).map((s) => [s, n.get(s)!]);
}
