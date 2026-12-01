import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { transactions, plans } from '../../lib/api';
import { fmt, today } from '../../lib/format';
import { itemStats } from '../../lib/calc';
import { useUIStore } from '../../store';
import { Sheet, Pill } from '../../components/ui';
import TransactionRow from '../../components/entries/TransactionRow';
import ItemFormSheet from './ItemFormSheet';
import type { PlanItem, MonthlyPlan, Transaction } from '../../types';

// ─── Stat row ─────────────────────────────────────────────────────────────────

function StatRow({ label, value, neg, pos }: { label: string; value: string; neg?: boolean; pos?: boolean }) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-[var(--line)] last:border-0">
      <span className="text-[13px] text-[var(--mute)]">{label}</span>
      <span
        className={clsx(
          'text-[14px] font-semibold num',
          neg ? 'text-[var(--neg)]' : pos ? 'text-[var(--pos)]' : 'text-[var(--ink)]',
        )}
      >
        {value}
      </span>
    </div>
  );
}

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
      <Sheet open={open} onClose={onClose}>
        <div className="px-4 pb-8 flex flex-col gap-5">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2 min-w-0">
              {item.category_icon && (
                <span className="text-[22px] leading-none flex-shrink-0">
                  {item.category_icon}
                </span>
              )}
              <h2 className="text-[18px] font-bold text-[var(--ink)] truncate">
                {item.name}
              </h2>
            </div>
            <Pill status={item.status} />
          </div>

          {/* Stats card */}
          <div className="bg-[var(--page)] rounded-2xl px-4 py-1">
            <StatRow label="Estimate" value={fmt(item.budget_paise)} />
            <StatRow
              label="Spent"
              value={fmt(item.spent_paise)}
              neg={item.spent_paise > item.budget_paise}
            />
            <StatRow
              label="Remaining"
              value={fmt(Math.max(0, stats.remaining))}
              pos={stats.remaining > 0}
              neg={stats.remaining < 0}
            />
            {item.kind === 'daily' && (
              <>
                <StatRow
                  label="Today's limit"
                  value={fmt(stats.limit)}
                />
                <StatRow
                  label="Spent today"
                  value={fmt(spentToday)}
                  neg={spentToday > stats.limit}
                />
                <StatRow
                  label="Can still spend today"
                  value={fmt(Math.max(0, stats.can))}
                  pos={stats.can > 0}
                  neg={stats.can < 0}
                />
              </>
            )}
            <StatRow
              label="Month-end forecast"
              value={fmt(stats.F)}
              neg={stats.F > item.budget_paise}
              pos={stats.F <= item.budget_paise && !item.is_done}
            />
          </div>

          {/* Exceeded record */}
          {exceededRec && (
            <div className="bg-[#FDECEA] border border-[var(--neg)]/20 rounded-xl px-4 py-3">
              <p className="text-[13px] font-semibold text-[var(--neg)] mb-1">
                Over budget by {fmt(exceededRec.over_paise)}
              </p>
              <p className="text-[12px] text-[var(--mute)]">
                Budget {fmt(exceededRec.budget_paise)} · Spent {fmt(exceededRec.spent_paise)}
              </p>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex gap-2">
            <button
              onClick={() => toggleMut.mutate()}
              disabled={toggleMut.isPending}
              className={clsx(
                'flex-1 py-3 rounded-xl text-[14px] font-semibold border transition-colors active:scale-[0.98]',
                item.is_done
                  ? 'border-[var(--mute)] text-[var(--mute)]'
                  : 'border-[var(--brand)] text-[var(--brand)] bg-[var(--tint)]',
              )}
            >
              {toggleMut.isPending
                ? '…'
                : item.is_done
                ? 'Reopen'
                : item.kind === 'fixed'
                ? 'Mark paid'
                : 'Mark complete'}
            </button>
            <button
              onClick={() => setEditOpen(true)}
              className="flex-1 py-3 rounded-xl text-[14px] font-semibold border border-[var(--line)] text-[var(--ink)] active:bg-[var(--page)] transition-colors"
            >
              Edit item
            </button>
          </div>

          {/* Remove button */}
          <button
            onClick={() => {
              if (confirm(`Remove "${item.name}" from plan?`)) {
                removeMut.mutate();
              }
            }}
            disabled={removeMut.isPending}
            className="text-[13px] font-medium text-[var(--neg)] active:opacity-70 self-center"
          >
            {removeMut.isPending ? 'Removing…' : 'Remove from plan'}
          </button>

          {/* Linked transactions */}
          <div>
            <h3 className="text-[13px] font-semibold text-[var(--mute)] uppercase tracking-wide mb-3">
              Linked transactions ({txs.length})
            </h3>
            {txQuery.isLoading && (
              <div className="flex justify-center py-4">
                <div className="w-5 h-5 border-2 border-[var(--brand)] border-t-transparent rounded-full animate-spin" />
              </div>
            )}
            {txs.length === 0 && !txQuery.isLoading && (
              <p className="text-[13px] text-[var(--mute)] text-center py-4">
                No transactions linked to this item yet.
              </p>
            )}
            {txs.length > 0 && (
              <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl overflow-hidden divide-y divide-[var(--line)]">
                {txs.map((tx) => (
                  <TransactionRow key={tx.id} tx={tx} />
                ))}
              </div>
            )}
          </div>
        </div>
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
