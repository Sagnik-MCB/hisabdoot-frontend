import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { transactions, plans } from '../../lib/api';
import { invalidatePlan } from '../../lib/queryKeys';
import { dLabel, fmt, daysIn } from '../../lib/format';
import { useUIStore } from '../../store';
import StatusInfo from '../../components/entries/StatusInfo';
import { Sheet } from '../../components/ui';
import TransactionRow from '../../components/entries/TransactionRow';
import ItemFormSheet from './ItemFormSheet';
import PendingDaysWarning from '../../components/PendingDaysWarning';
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
  const { showToast, setFilters, setShowFilters, setTab, setDrillFromReport } = useUIStore();
  // 31 Dec 2026: every entry of this item, on Entries with the Estimate filter on
  const seeAll = () => { onClose(); setFilters({ item: item.id }); setShowFilters(false); setDrillFromReport(false); setTab('entries'); };
  const [editOpen, setEditOpen] = useState(false);
  const mk = plan.month_key;

  // Fetch linked transactions for this item
  const txQuery = useQuery<Transaction[]>({
    queryKey: ['transactions', 'item', item.id, mk],
    queryFn: () =>
      transactions.list({
        plan_item_id: item.id,
        from: `${mk}-01`,
        to: `${mk}-${daysIn(mk)}`,
        limit: 50,
      }),
    enabled: open,
  });

  const txs = txQuery.data ?? [];

  // Toggle done mutation
  const toggleMut = useMutation({
    mutationFn: () => plans.toggleDone(mk, item.id),
    onSuccess: () => {
      void invalidatePlan(qc, mk);
      showToast(item.is_done ? 'Item reopened' : 'Item marked complete');
      onClose();
    },
  });


  // Exceeded record
  const exceededRec = plan.exceeded.find((e) => e.item_id === item.id);

  return (
    <>
      <Sheet open={open} onClose={onClose} title={<>{item.name} <StatusInfo item={item} /></>}>
        <div className="card">
          <div className="kv"><span>Estimate</span><b>{fmt(item.budget_paise)}</b></div>
          <div className="kv"><span>Spent</span><b>{fmt(item.spent_paise)} ({(item.spent_ratio * 100).toFixed(2)}%)</b></div>
          <div className="kv"><span>Remaining</span><b>{fmt(Math.max(0, item.reserved_paise))}{item.reserved_paise < 0 && <small className="neg"> ({fmt(-item.reserved_paise)} over)</small>}</b></div>
          {item.kind === 'daily' && !item.is_done && (
            <>
              <div className="kv"><span>Today's limit</span><b>{fmt(item.daily_limit_paise)}</b></div>
              <div className="kv"><span>Spent today</span><b>{fmt(item.today_spent_paise)}</b></div>
              <div className="kv"><span>Can still spend today</span><b>{fmt(item.today_can_paise)}</b></div>
            </>
          )}
          <div className="kv"><span>Month-end forecast</span><b className={item.forecast_paise > item.budget_paise ? 'neg' : ''}>{fmt(item.forecast_paise)}</b></div>
          {!plan.is_closed && <PendingDaysWarning plan={plan} compact />}
        </div>
        {item.hidden && (
          <p className="note">Hidden item: it and its entries are not counted in estimated saving, balances or any total.</p>
        )}
        {exceededRec && (
          <div className="card">
            <b>Exceeded record</b>
            <p>First exceeded {dLabel(exceededRec.date)} · over by {fmt(exceededRec.over_paise)}</p>
            {!item.hidden && <p className="muted">Saving {fmt(exceededRec.es_before_paise)} → {fmt(exceededRec.es_after_paise)}</p>}
            {exceededRec.corrected && (
              <p className="muted">Corrected · {exceededRec.now_over_paise > 0 ? `now over by ${fmt(exceededRec.now_over_paise)}` : 'no longer over'}</p>
            )}
          </div>
        )}
        <div className="acts">
          <button className="btn sm" onClick={() => toggleMut.mutate()} disabled={toggleMut.isPending}>
            {item.is_done ? 'Reopen' : item.kind === 'fixed' ? 'Mark paid' : 'Mark complete'}
          </button>
          <button className="btn sm ghost" onClick={() => setEditOpen(true)}>Edit item</button>
        </div>
        <div className="sh">
          <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>Entries</h3>
          {txs.length > 0 && <button type="button" className="link" onClick={seeAll}>See all</button>}
        </div>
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
