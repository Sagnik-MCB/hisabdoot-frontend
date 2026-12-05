import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { QueryClient } from '@tanstack/react-query';
import type { Transaction } from '../types';

const api = vi.hoisted(() => ({
  delete: vi.fn(async () => undefined),
  update: vi.fn(async () => ({})),
  restore: vi.fn(async () => ({})),
}));
vi.mock('./api', () => ({ transactions: api }));

import { remember, snapshot, undo } from './undo';

const tx = (p: Partial<Transaction> = {}): Transaction => ({
  id: 't1', date: '2026-12-03', time: '10:00', type: 'expense', amount_paise: 5000, account_id: 'a',
  account_name: 'Cash', to_account_id: null, to_account_name: null, category_id: 'c', category_name: 'Food',
  category_icon: null, subcategory_id: null, subcategory_name: null, note: 'tea', contact_id: null,
  contact_name: null, plan_item_id: 'i', recurring_id: null, is_hidden: false, tags: ['x'], oneoff: false,
  created_at: '', updated_at: '', ...p,
});

const qc = { invalidateQueries: vi.fn(async () => undefined) } as unknown as QueryClient;

describe('undo (HIS-26)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('undoes an add by deleting the new entry', async () => {
    expect(await undo(qc, { kind: 'create', tx: tx() })).toBe('Undone.');
    expect(api.delete).toHaveBeenCalledWith('t1');
  });

  it('undoes a delete by restoring the same id', async () => {
    expect(await undo(qc, { kind: 'delete', tx: tx() })).toBe('Entry restored.');
    expect(api.restore).toHaveBeenCalledWith('t1');
  });

  it('undoes an edit by writing every old value back, cleared refs as null', async () => {
    const before = tx({ category_id: null, plan_item_id: null });
    await undo(qc, { kind: 'update', before, after: tx({ amount_paise: 9000, date: '2026-11-30' }) });
    expect(api.update).toHaveBeenCalledWith('t1', snapshot(before));
    const sent = (api.update.mock.calls[0] as unknown[])[1] as Record<string, unknown>;
    expect(sent.category_id).toBeNull();
    expect(sent.plan_item_id).toBeNull();
    expect(sent.amount_paise).toBe(5000);
    // both months recalculated
    const keys = (qc.invalidateQueries as unknown as { mock: { calls: [{ queryKey: unknown[] }][] } }).mock.calls.map((c) => c[0].queryKey.join(':'));
    expect(keys).toContain('plan:2026-12');
    expect(keys).toContain('plan:2026-11');
  });

  it('undoes only once', async () => {
    const a = { kind: 'create' as const, tx: tx() };
    remember(a);
    await undo(qc);
    expect(await undo(qc)).toBe('Nothing to undo.');
  });
});
