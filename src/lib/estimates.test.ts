import { describe, expect, it } from 'vitest';
import { estimateGroups, estimateName } from './estimates';
import { drillFilters, pageSlice, reportCharts } from '../pages/Reports/aggregate';
import type { MonthlyPlan } from '../types';

const plan = (mk: string, items: { id: string; name: string; removed?: boolean }[]) =>
  ({ month_key: mk, items }) as unknown as MonthlyPlan;
const plans = [
  plan('2026-11', [{ id: 'n1', name: 'Food' }, { id: 'n2', name: 'Gift', removed: true }]),
  plan('2026-12', [{ id: 'd1', name: 'Food' }, { id: 'd2', name: 'Rent' }]),
];

describe('Estimate filter on Entries (31 Dec 2026)', () => {
  it('lists each month\'s items, newest month first, without removed ones', () => {
    expect(estimateGroups(plans).map((g) => [g.mk, g.items.map((i) => i.id)])).toEqual([
      ['2026-12', ['d1', 'd2']], ['2026-11', ['n1']],
    ]);
  });
  it('keeps a removed item that is chosen, and a report\'s several-month value', () => {
    expect(estimateGroups(plans, 'n2')[1].items.map((i) => i.name)).toEqual(['Food', 'Gift (removed)']);
    const g = estimateGroups(plans, 'n1,d1');
    expect(g[0]).toEqual({ mk: '', items: [{ id: 'n1,d1', name: 'Food' }] });
  });
  it('names the chosen estimate for the banner', () => {
    expect(estimateName(plans, 'd2')).toBe('Rent');
    expect(estimateName(plans, 'n1,d1')).toBe('Food');
    expect(estimateName(plans, 'none')).toBe('Unplanned');
    expect(estimateName(plans, 'gone')).toBe('');
  });
});

describe('Reports: estimate breakdown and All spends (31 Dec 2026)', () => {
  it('a slice of Estimate share opens its entries; the report estimate filter stays on', () => {
    const f = drillFilters({ k: 'Food', v: [7000], id: 'n1,d1' }, { from: '2026-11-01', to: '2026-12-31', type: 'expense', by: 'item' });
    expect(f).toEqual({ from: '2026-11-01', to: '2026-12-31', type: 'expense', item: 'n1,d1' });
    expect(drillFilters({ k: '5', v: [1], a: '2026-12-05', b: '2026-12-05' }, { from: 'x', to: 'y' }, { item: 'none' }).item).toBe('none');
  });
  it('passes the estimate series through', () => {
    const c = reportCharts({ ive: [], daily: [], cats: [], accts: [], items: [{ k: 'Unplanned', v: [700], id: 'none' }] }, '2026-12-01', '2026-12-31', '2026-12-31');
    expect(c.items).toEqual([{ k: 'Unplanned', v: [700], id: 'none' }]);
  });
  it('pages of 10, clamped to the last page', () => {
    const list = Array.from({ length: 23 }, (_, i) => i);
    expect(pageSlice(list, 0)).toEqual({ rows: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], page: 0, pages: 3 });
    expect(pageSlice(list, 2).rows).toEqual([20, 21, 22]);
    expect(pageSlice(list, 9).page).toBe(2);
    expect(pageSlice([], 0)).toEqual({ rows: [], page: 0, pages: 1 });
  });
});
