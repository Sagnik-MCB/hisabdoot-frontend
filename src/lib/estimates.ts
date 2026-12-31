import type { MonthlyPlan } from '../types';

/**
 * 31 Dec 2026: the Estimate filter on Entries. Each month has its own estimate items, so the
 * choices are grouped by month, newest first. A filter value is one item id, several ids of one
 * estimate (from a report: "id1,id2"), or "none" for Unplanned entries.
 */
export interface EstimateGroup { mk: string; items: { id: string; name: string }[] }

export function estimateGroups(plans: MonthlyPlan[], selected?: string): EstimateGroup[] {
  const out: EstimateGroup[] = [...plans]
    .sort((a, b) => b.month_key.localeCompare(a.month_key))
    .map((p) => ({
      mk: p.month_key,
      items: p.items
        .filter((i) => (!i.removed || i.id === selected) && !!i.name)
        .map((i) => ({ id: i.id, name: i.removed ? `${i.name} (removed)` : i.name })),
    }))
    .filter((g) => g.items.length > 0);
  // a value that is not one listed item (several months' ids from a report) gets its own choice
  if (selected && selected !== 'none' && !out.some((g) => g.items.some((i) => i.id === selected))) {
    out.unshift({ mk: '', items: [{ id: selected, name: estimateName(plans, selected) || 'Selected estimate' }] });
  }
  return out;
}

/** The estimate's name for a filter value ('' when no listed item matches). */
export function estimateName(plans: MonthlyPlan[], value?: string): string {
  if (!value) return '';
  if (value === 'none') return 'Unplanned';
  const ids = new Set(value.split(','));
  const names = plans.flatMap((p) => p.items.filter((i) => ids.has(i.id)).map((i) => i.name));
  return [...new Set(names)].join(' / ');
}
