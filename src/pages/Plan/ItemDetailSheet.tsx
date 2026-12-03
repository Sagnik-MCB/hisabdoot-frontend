import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { transactions, plans } from '../../lib/api';
import { fmt, today } from '../../lib/format';
import { itemStats } from '../../lib/calc';
import { useUIStore } from '../../store';
import { Sheet, Pill } from '../../components/ui';
import TransactionRow from '../../components/entries/TransactionRow';
import ItemFormSheet from './ItemFormSheet';
import type { PlanItem, MonthlyPlan, Transaction } from '../../types';

// ─── Main sheet ───────────────────────────────────────────────────────────────

interface ItemDetailSheetProps {
  open: boolean;
  onClose: () => void;
  item: PlanItem;
  plan: MonthlyPlan;
}

export default function ItemDetailSheet({
  open,
  onClose,
  item,
  plan,
}: ItemDetailSheetProps) {
  const qc = useQueryClient();
  const { showToast } = useUIStore();
  const [editOpen, setEditOpen] = useState(false);
  const todayDate = today();
  const mk = plan.month_key;

  // Fetch linked transactions for this item
  const txQuery = useQuery<Transaction[]>({
    queryKey: ['transactions', 'item', item.id, mk],
    queryFn: () =>
      transactions.list({
        plan_item_id: item.id,
        from: `${mk}-01`,
        to: `${mk}-31`,
        limit: 50,
      }),
    enabled: open,
  });

  const txs = txQuery.data ?? [];

  // Compute stats
  const stats = itemStats(item, txs, mk, todayDate);

  // Spent today
  const spentToday = txs
    .filter((tx) => tx.date === todayDate && tx.type === 'expense')
    .reduce((s, tx) => s + tx.amount_paise, 0);

  // Toggle done mutation
  const toggleMut = useMutation({
    mutationFn: () => plans.toggleDone(mk, item.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['plan', mk] });
      showToast(item.is_done ? 'Item reopened' : 'Item marked complete');
      onClose();
    },
  });

  // Remove item mutation
  const removeMut = useMutation({
    mutationFn: () => plans.removeItem(mk, item.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['plan', mk] });
      showToast(`"${item.name}" removed`);
      onClose();
    },
  });

  // Exceeded record
  const exceededRec = plan.exceeded.find((e) => e.item_id === item.id);

  return (
    <>
      <Sheet open={open} onClose={onClose} title={<>{item.name} <Pill status={item.status} /></>}>
        <div className="card">
          <div className="kv"><span>Estimate</span><b>{fmt(item.budget_paise)}</b></div>
          <div className="kv"><span>Spent</span><b>{fmt(item.spent_paise)} ({Math.round(stats.pct * 100)}%)</b></div>
          <div className="kv"><span>Remaining</span><b className={stats.remaining < 0 ? 'neg' : ''}>{fmt(stats.remaining)}</b></div>
          {item.kind === 'daily' && !item.is_done && (
            <>
              <div className="kv"><span>Today's limit</span><b>{fmt(stats.limit)}</b></div>
              <div className="kv"><span>Spent today</span><b>{fmt(spentToday)}</b></div>
              <div className="kv"><span>Can still spend today</span><b>{fmt(Math.max(0, stats.can))}</b></div>
            </>
          )}
          <div className="kv"><span>Month-end forecast</span><b className={stats.F > item.budget_paise ? 'neg' : ''}>{fmt(stats.F)}</b></div>
        </div>
        {exceededRec && (
          <div className="card"><b>Exceeded record</b><p>Over {fmt(exceededRec.over_paise)} · Budget {fmt(exceededRec.budget_paise)} · Spent {fmt(exceededRec.spent_paise)}</p></div>
        )}
        <div className="acts">
          <button className="btn sm" onClick={() => toggleMut.mutate()} disabled={toggleMut.isPending}>
            {item.is_done ? 'Reopen' : item.kind === 'fixed' ? 'Mark paid' : 'Mark complete'}
          </button>
          <button className="btn sm ghost" onClick={() => setEditOpen(true)}>Edit item</button>
        </div>
        <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>Entries</h3>
        {txs.length === 0 && !txQuery.isLoading ? (
          <p className="none">No entry linked yet.</p>
        ) : (
          <div className="list">
            {txs.map((tx) => <TransactionRow key={tx.id} tx={tx} />)}
          </div>
        )}
      </Sheet>

      {/* Edit sheet */}
      <ItemFormSheet
        open={editOpen}
        onClose={() => setEditOpen(false)}
        monthKey={mk}
        existingItem={item}
      />
    </>
  );
}
