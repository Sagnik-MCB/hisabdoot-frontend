import { useMutation, useQueryClient } from '@tanstack/react-query';
import { plans } from '../../lib/api';
import { fmt, mLabel } from '../../lib/format';
import { pendingList } from '../../lib/calc';
import { useUIStore } from '../../store';
import { Sheet } from '../../components/ui';
import type { MonthlyPlan, Transaction } from '../../types';

// ─── Main sheet ───────────────────────────────────────────────────────────────

interface CloseMonthSheetProps {
  open: boolean;
  onClose: () => void;
  plan: MonthlyPlan;
  transactions: Transaction[];
}

export default function CloseMonthSheet({
  open,
  onClose,
  plan,
  transactions,
}: CloseMonthSheetProps) {
  const qc = useQueryClient();
  const { showToast } = useUIStore();
  const mk = plan.month_key;

  const openItems = plan.items.filter((i) => !i.is_done);
  const allComplete = openItems.length === 0;
  const pending = pendingList(plan, transactions);
  const hasPending = pending.length > 0;

  // Approve mutation
  const approveMut = useMutation({
    mutationFn: () => plans.approve(mk),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['plan', mk] });
    },
  });

  // Close mutation
  const closeMut = useMutation({
    mutationFn: () => plans.closeMonth(mk),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['plan', mk] });
      qc.invalidateQueries({ queryKey: ['plans'] });
      showToast(`${mLabel(mk)} closed`);
      onClose();
    },
  });

  const handleApproveAndClose = async () => {
    if (hasPending) {
      await approveMut.mutateAsync();
    }
    closeMut.mutate();
  };

  const handleCompleteAndClose = () => {
    // All items complete already — just close
    closeMut.mutate();
  };

  const isBusy = approveMut.isPending || closeMut.isPending;
  const apiError = approveMut.error || closeMut.error;

  return (
    <Sheet open={open} onClose={onClose} title={`Close ${mLabel(mk)}`}>
      {!allComplete && (
        <>
          <p className="note">Mark all items complete before closing the month.</p>
          <div className="list gap">
            {openItems.map((item) => (
              <div className="card" key={item.id}>
                <div className="kv">
                  <b>{item.name}</b>
                  <span className="chip on">Open</span>
                </div>
                <p className="muted">{fmt(item.spent_paise)} / {fmt(item.budget_paise)} spent</p>
              </div>
            ))}
          </div>
          <button className="btn wide" onClick={onClose}>Go back and complete items</button>
        </>
      )}
      {allComplete && (
        <>
          {hasPending ? (
            <>
              <p className="note">{pending.length} pending change{pending.length !== 1 ? 's' : ''} will be approved when you close.</p>
              <div className="list gap">
                {pending.map((c) => (
                  <div className="card" key={c.changeId}>
                    <div className="kv">
                      <span>{c.cause}{c.itemName && c.cause !== c.itemName ? <small>{c.itemName}</small> : null}</span>
                      <b className={c.esDelta < 0 ? 'neg' : 'pos'}>{c.esDelta < 0 ? '−' : '+'}{fmt(Math.abs(c.esDelta))}</b>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="note">All items complete. No pending changes. Ready to close.</p>
          )}
          {apiError && <p className="err">{apiError instanceof Error ? apiError.message : 'Failed to close month.'}</p>}
          <button className="btn wide" onClick={hasPending ? handleApproveAndClose : handleCompleteAndClose} disabled={isBusy}>
            {isBusy ? 'Closing…' : hasPending ? 'Approve all & close month' : `Close ${mLabel(mk)}`}
          </button>
        </>
      )}
      <div style={{ height: 24 }} />
    </Sheet>
  );
}
