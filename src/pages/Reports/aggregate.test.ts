import { describe, expect, it } from 'vitest';
import type { Transaction } from '../../types';
import { drillFilters, hasValues, normRows, reportCharts, savingsRate, seriesFromTransactions } from './aggregate';

function tx(p: Partial<Transaction> & Pick<Transaction, 'date' | 'type' | 'amount_paise'>): Transaction {
  return {
    id: Math.floor(p.amount_paise).toString() + p.date, time: null, account_id: 'a', account_name: 'Cash',
    to_account_id: null, to_account_name: null, category_id: null, category_name: 'Food', category_icon: null,
    subcategory_id: null, subcategory_name: null, note: null, contact_id: null, contact_name: null,
    plan_item_id: null, recurring_id: null, is_hidden: false, tags: [], oneoff: false, created_at: '', updated_at: '', ...p,
  };
}

describe('report aggregation', () => {
  it('normalises server rows (null colour/marker dropped)', () => {
    expect(normRows([{ k: 'Food', v: [500], c: null, m: null }, { k: 'Rent', v: [100], c: '#E45D50', m: 200 }])).toEqual([
      { k: 'Food', v: [500] },
      { k: 'Rent', v: [100], c: '#E45D50', m: 200 },
    ]);
    expect(normRows(undefined)).toEqual([]);
  });

  it('hasValues is false for all-zero series', () => {
    expect(hasValues([{ k: '1', v: [0, 0] }])).toBe(false);
    expect(hasValues([])).toBe(false);
    expect(hasValues([{ k: '1', v: [0, 5] }])).toBe(true);
    expect(hasValues([{ k: 'Rent', v: [0], m: 100 }])).toBe(true);
  });

  it('builds daily buckets up to today for short periods', () => {
    const txs = [
      tx({ date: '2026-12-01', type: 'expense', amount_paise: 1000 }),
      tx({ date: '2026-12-01', type: 'income', amount_paise: 5000 }),
      tx({ date: '2026-12-03', type: 'expense', amount_paise: 250, category_name: 'Travel', account_name: 'Bank' }),
      tx({ date: '2026-12-03', type: 'transfer', amount_paise: 9999 }),
      tx({ date: '2026-11-30', type: 'expense', amount_paise: 7777 }), // outside period
    ];
    const s = seriesFromTransactions(txs, '2026-12-01', '2026-12-31', '2026-12-04');
    expect(s.daily.map((r) => r.k)).toEqual(['1', '2', '3', '4']);
    expect(s.daily.map((r) => r.v[0])).toEqual([1000, 0, 250, 0]);
    expect(s.ive[0]).toEqual({ k: '1', v: [5000, 1000] });
    expect(s.cats).toEqual([{ k: 'Food', v: [1000] }, { k: 'Travel', v: [250] }]);
    expect(s.accts).toEqual([{ k: 'Cash', v: [1000] }, { k: 'Bank', v: [250] }]);
  });

  it('builds monthly buckets for a financial year', () => {
    const txs = [
      tx({ date: '2026-04-10', type: 'expense', amount_paise: 300 }),
      tx({ date: '2027-03-31', type: 'income', amount_paise: 900 }),
    ];
    const s = seriesFromTransactions(txs, '2026-04-01', '2027-03-31', '2027-03-31');
    expect(s.ive).toHaveLength(12);
    expect(s.ive[0]).toEqual({ k: 'Apr', v: [0, 300] });
    expect(s.ive[11]).toEqual({ k: 'Mar', v: [900, 0] });
  });

  it('prefers server series and never invents trend/budget', () => {
    const c = reportCharts({ ive: [], daily: [], cats: [], accts: [] }, '2026-12-01', '2026-12-31', '2026-12-04');
    expect(c).toEqual({ ive: [], daily: [], trend: [], cats: [], accts: [], budget: [], items: [] });
    expect(reportCharts(null, '2026-12-01', '2026-12-31', '2026-12-04').daily).toEqual([]);
  });

  it('savings rate rounds half away from zero, null without income', () => {
    expect(savingsRate(0, 100)).toBeNull();
    expect(savingsRate(200, 199)).toBe(1); // 0.5% → 1
    expect(savingsRate(200, 201)).toBe(-1); // −0.5% → −1
    expect(savingsRate(100, 50, 42)).toBe(42);
  });
});

describe('drillFilters (HIS-93)', () => {
  const opts = { from: '2026-12-01', to: '2026-12-31' };
  it('opens a category slice for the whole period', () => {
    expect(drillFilters({ k: 'Food', v: [5], id: 'c1', a: '2026-12-01', b: '2026-12-31' }, { ...opts, type: 'expense', by: 'category' }))
      .toEqual({ from: '2026-12-01', to: '2026-12-31', type: 'expense', category_id: 'c1' });
  });
  it('opens one day of a bar chart, keeping the report filters', () => {
    expect(drillFilters({ k: '6', v: [5], a: '2026-12-06', b: '2026-12-06' }, { ...opts, type: 'expense' }, { acc: 'a1', tag: 'office' }))
      .toEqual({ from: '2026-12-06', to: '2026-12-06', type: 'expense', account_id: 'a1', tag: 'office' });
  });
  it('keeps server ids and dates when normalising rows', () => {
    expect(normRows([{ k: 'Cash', v: [1], id: 'a1', a: '2026-12-01', b: '2026-12-31' }])[0])
      .toEqual({ k: 'Cash', v: [1], id: 'a1', a: '2026-12-01', b: '2026-12-31' });
  });
});
