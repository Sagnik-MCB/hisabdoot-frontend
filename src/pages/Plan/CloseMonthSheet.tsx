import { useMutation, useQueryClient } from '@tanstack/react-query';
import { plans } from '../../lib/api';
import { addMonth, fmt, mkOf, mLabel, today } from '../../lib/format';
import { useUIStore } from '../../store';
import { Sheet } from '../../components/ui';
import { invalidatePlan } from '../../lib/queryKeys';
import { entryErrorMessage } from '../../lib/entryErrors';
import type { MonthlyPlan } from '../../types';

interface CloseMonthSheetProps {
  open: boolean;
  onClose: () => void;
  plan: MonthlyPlan;
}

/**
 * HIS-35 (decision 05 Dec 2026): a month closes only when every item is complete and every
 * pending saving change is approved. The app never approves a change on the user's behalf,
 * so this sheet sends the user to Saving approvals instead of approving here.
 */
export default function CloseMonthSheet({ open, onClose, plan }: CloseMonthSheetProps) {
  const qc = useQueryClient();
  const { showToast, setSub } = useUIStore();
  const mk = plan.month_key;

  const openItems = plan.items.filter((i) => !i.is_done);
  const pendingN = plan.pending_count;
  // HIS-41 (decision 06 Dec 2026): a month can be closed only after it ends
  const notEnded = mk >= mkOf(today());

  const closeMut = useMutation({
    mutationFn: () => plans.closeMonth(mk),
    onSuccess: () => {
      void invalidatePlan(qc, mk);
      showToast(`${mLabel(mk)} closed`);
      onClose();
    },
    onError: () => { void invalidatePlan(qc, mk); },
  });

  // An ended month is not on the Plan screen, so its items are completed here.
  const doneMut = useMutation({
    mutationFn: (itemId: string) => plans.toggleDone(mk, itemId),
    onSettled: () => { void invalidatePlan(qc, mk); },
  });

  const reviewApprovals = () => { onClose(); setSub('saving-approvals'); };

  return (
    <Sheet open={open} onClose={onClose} title={`Close ${mLabel(mk)}`}>
      {notEnded ? (
        <>
          <p className="note">
            You can close {mLabel(mk)} from 1 {mLabel(addMonth(mk, 1))}. Until then, keep recording entries and
            approving changes.
          </p>
          <button className="btn wide" onClick={onClose}>OK</button>
        </>
      ) : openItems.length > 0 ? (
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
                <button className="btn sm" onClick={() => doneMut.mutate(item.id)} disabled={doneMut.isPending}>
                  {item.kind === 'fixed' ? 'Mark paid' : 'Mark complete'}
                </button>
              </div>
            ))}
          </div>
          <button className="btn ghost wide" onClick={onClose}>Back</button>
        </>
      ) : pendingN > 0 ? (
        <>
          <p className="note">
            {pendingN} pending change{pendingN === 1 ? '' : 's'} ({fmt(plan.pending_delta_paise, true)}) must be
            approved before {mLabel(mk)} can close. Estimated saving changes only when you approve.
          </p>
          <button className="btn wide" onClick={reviewApprovals}>Review pending changes</button>
        </>
      ) : (
        <>
          <p className="note">All items complete. No pending changes. Ready to close.</p>
          <div className="card tint">
            <div className="kv"><span>Estimated saving at close</span><b>{fmt(plan.approved_es_paise ?? plan.start_es_paise)}</b></div>
          </div>
          {closeMut.error && <p className="err">{entryErrorMessage(closeMut.error, 'Failed to close month.')}</p>}
          <button className="btn wide" onClick={() => closeMut.mutate()} disabled={closeMut.isPending}>
            {closeMut.isPending ? 'Closing…' : `Close ${mLabel(mk)}`}
          </button>
        </>
      )}
      <div style={{ height: 24 }} />
    </Sheet>
  );
}
