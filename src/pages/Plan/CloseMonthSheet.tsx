import { useMutation, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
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
      <div className="px-4 pb-8 flex flex-col gap-5">
        {/* Open items warning */}
        {!allComplete && (
          <>
            <div className="bg-[var(--amtint)] border border-[var(--amber)] rounded-xl px-4 py-3 text-[13px] text-[var(--ink)] leading-snug">
              {openItems.length} item{openItems.length !== 1 ? 's' : ''} still open.
              Mark them complete before closing the month.
            </div>

            <div>
              <h3 className="text-[13px] font-semibold text-[var(--mute)] uppercase tracking-wide mb-3">
                Open items
              </h3>
              <div className="flex flex-col gap-2">
                {openItems.map((item) => (
                  <div
                    key={item.id}
                    className="bg-[var(--card)] border border-[var(--line)] rounded-xl px-4 py-3 flex items-center justify-between"
                  >
                    <div>
                      <p className="text-[14px] font-medium text-[var(--ink)]">
                        {item.name}
                      </p>
                      <p className="text-[12px] text-[var(--mute)]">
                        {fmt(item.spent_paise)} / {fmt(item.budget_paise)} spent
                      </p>
                    </div>
                    <span className="text-[12px] font-semibold text-[var(--amber)] bg-[var(--amtint)] px-2 py-1 rounded-full">
                      Open
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-full py-3.5 rounded-xl text-[15px] font-semibold bg-[var(--page)] text-[var(--ink)] active:scale-[0.98] transition-transform"
            >
              Go back and complete items
            </button>
          </>
        )}

        {/* All complete — show pending changes or confirm close */}
        {allComplete && (
          <>
            {/* Pending changes */}
            {hasPending && (
              <div>
                <div className="bg-[var(--amtint)] border border-[var(--amber)] rounded-xl px-4 py-3 text-[13px] text-[var(--ink)] leading-snug mb-4">
                  {pending.length} pending change{pending.length !== 1 ? 's' : ''} need
                  approval before closing.
                </div>

                <div className="flex flex-col gap-2">
                  {pending.map((c) => {
                    const neg = c.esDelta < 0;
                    return (
                      <div
                        key={c.changeId}
                        className="bg-[var(--card)] border border-[var(--line)] rounded-xl px-4 py-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1">
                            <p className="text-[13px] font-medium text-[var(--ink)]">
                              {c.cause}
                            </p>
                            {c.itemName && c.cause !== c.itemName && (
                              <p className="text-[12px] text-[var(--mute)]">
                                {c.itemName}
                              </p>
                            )}
                          </div>
                          <span
                            className={clsx(
                              'text-[13px] font-semibold num flex-shrink-0',
                              neg ? 'text-[var(--neg)]' : 'text-[var(--pos)]',
                            )}
                          >
                            {neg ? '−' : '+'}
                            {fmt(Math.abs(c.esDelta))}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* No pending */}
            {!hasPending && (
              <div className="bg-[var(--tint)] border border-[var(--brand)]/20 rounded-xl px-4 py-4 text-center">
                <p className="text-[15px] font-semibold text-[var(--ink)] mb-1">
                  All items complete
                </p>
                <p className="text-[13px] text-[var(--mute)] leading-snug">
                  No pending changes. Ready to close {mLabel(mk)}.
                </p>
              </div>
            )}

            {/* API error */}
            {apiError && (
              <p className="text-[13px] text-[var(--neg)]">
                {apiError instanceof Error ? apiError.message : 'Failed to close month.'}
              </p>
            )}

            {/* Close button */}
            <button
              onClick={hasPending ? handleApproveAndClose : handleCompleteAndClose}
              disabled={isBusy}
              className={clsx(
                'w-full py-3.5 rounded-xl text-[15px] font-semibold transition-all',
                isBusy
                  ? 'bg-[var(--line)] text-[var(--mute)] cursor-not-allowed'
                  : 'bg-[var(--brand)] text-white active:scale-[0.98]',
              )}
            >
              {isBusy
                ? 'Closing…'
                : hasPending
                ? 'Approve all & close month'
                : `Close ${mLabel(mk)}`}
            </button>
          </>
        )}
      </div>
    </Sheet>
  );
}
