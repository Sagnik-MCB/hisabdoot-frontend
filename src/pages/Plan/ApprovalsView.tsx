import { useMutation, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { plans } from '../../lib/api';
import { fmt, mLabel } from '../../lib/format';
import { pendingList, approvedES } from '../../lib/calc';
import { useUIStore } from '../../store';
import type { MonthlyPlan, Transaction } from '../../types';

// ─── Change row ───────────────────────────────────────────────────────────────

interface ChangeRowProps {
  cause: string;
  itemName: string | null;
  esDelta: number;
  changedAt: string;
  onApprove: () => void;
  approving: boolean;
}

function ChangeRow({
  cause,
  itemName,
  esDelta,
  changedAt,
  onApprove,
  approving,
}: ChangeRowProps) {
  const neg = esDelta < 0;
  const date = new Date(changedAt);
  const dateStr = `${date.getDate()} ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][date.getMonth()]}`;

  return (
    <div className="bg-[var(--card)] border border-[var(--line)] rounded-xl px-4 py-3 flex items-center gap-3">
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-medium text-[var(--ink)] leading-snug">{cause}</p>
        {itemName && (
          <p className="text-[12px] text-[var(--mute)] mt-0.5 truncate">{itemName}</p>
        )}
        <p className="text-[11px] text-[var(--mute)] mt-0.5">{dateStr}</p>
      </div>
      <span
        className={clsx(
          'text-[14px] font-semibold num flex-shrink-0',
          neg ? 'text-[var(--neg)]' : 'text-[var(--pos)]',
        )}
      >
        {neg ? '−' : '+'}
        {fmt(Math.abs(esDelta))}
      </span>
      <button
        onClick={onApprove}
        disabled={approving}
        className={clsx(
          'flex-shrink-0 px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors',
          approving
            ? 'bg-[var(--line)] text-[var(--mute)] cursor-not-allowed'
            : 'bg-[var(--tint)] text-[var(--brand)] active:bg-[var(--mint)]',
        )}
      >
        {approving ? '…' : 'Approve'}
      </button>
    </div>
  );
}

// ─── Month section ────────────────────────────────────────────────────────────

interface MonthSectionProps {
  plan: MonthlyPlan;
  transactions: Transaction[];
}

function MonthSection({ plan, transactions }: MonthSectionProps) {
  const qc = useQueryClient();
  const { showToast } = useUIStore();
  const mk = plan.month_key;
  const pending = pendingList(plan, transactions);
  const currentES = approvedES(plan);

  const approveMut = useMutation({
    mutationFn: () => plans.approve(mk),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['plan', mk] });
      qc.invalidateQueries({ queryKey: ['plans'] });
      showToast(`All changes approved for ${mLabel(mk)}`);
    },
  });

  if (pending.length === 0) return null;

  const totalDelta = pending.reduce((s, c) => s + c.esDelta, 0);
  const afterES = currentES + totalDelta;

  return (
    <div>
      {/* Month heading */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-[15px] font-bold text-[var(--ink)]">{mLabel(mk)}</h2>
        <button
          onClick={() => approveMut.mutate()}
          disabled={approveMut.isPending}
          className={clsx(
            'px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors',
            approveMut.isPending
              ? 'bg-[var(--line)] text-[var(--mute)] cursor-not-allowed'
              : 'bg-[var(--brand)] text-white active:scale-[0.98]',
          )}
        >
          {approveMut.isPending ? 'Approving…' : 'Approve all'}
        </button>
      </div>

      {/* Change rows */}
      <div className="flex flex-col gap-2 mb-3">
        {pending.map((c) => (
          <ChangeRow
            key={c.changeId}
            cause={c.cause}
            itemName={c.itemName}
            esDelta={c.esDelta}
            changedAt={c.changedAt}
            onApprove={() => approveMut.mutate()} // server approves all at once
            approving={approveMut.isPending}
          />
        ))}
      </div>

      {/* Summary line */}
      <div className="bg-[var(--page)] rounded-xl px-4 py-3 flex items-center justify-between">
        <div>
          <p className="text-[12px] text-[var(--mute)]">Current ES</p>
          <p className="text-[14px] font-semibold num text-[var(--ink)]">
            {fmt(currentES)}
          </p>
        </div>
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className="text-[var(--mute)]">
          <path d="M4 10h12M12 6l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div className="text-right">
          <p className="text-[12px] text-[var(--mute)]">After approval</p>
          <p
            className={clsx(
              'text-[14px] font-semibold num',
              afterES >= 0 ? 'text-[var(--pos)]' : 'text-[var(--neg)]',
            )}
          >
            {fmt(afterES)}
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── Approved section ─────────────────────────────────────────────────────────

function ApprovedSection({ plan }: { plan: MonthlyPlan }) {
  // No server endpoint to list approved changes — show placeholder note
  const es = approvedES(plan);
  return (
    <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl px-4 py-4">
      <p className="text-[13px] font-semibold text-[var(--ink)] mb-1">
        Approved ES for {mLabel(plan.month_key)}
      </p>
      <p className="text-[22px] font-bold num text-[var(--pos)]">{fmt(es)}</p>
      <p className="text-[12px] text-[var(--mute)] mt-2 leading-snug">
        To reverse a wrong approval, edit or delete the transaction that caused the
        change, then re-approve.
      </p>
    </div>
  );
}

// ─── Main view ────────────────────────────────────────────────────────────────

interface ApprovalsViewProps {
  plans: MonthlyPlan[];
  transactions: Transaction[];
  onBack: () => void;
}

export default function ApprovalsView({
  plans: allPlans,
  transactions,
  onBack,
}: ApprovalsViewProps) {
  // Only show months that have pending changes
  const plansWithPending = allPlans.filter((p) => p.pending_changes.length > 0);
  const currentMonthPlan = allPlans[0] ?? null;

  return (
    <div className="flex-1 overflow-y-auto overscroll-contain pb-6">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-4 border-b border-[var(--line)] bg-[var(--card)]">
        <button
          onClick={onBack}
          className="w-8 h-8 flex items-center justify-center rounded-full text-[var(--mute)] active:bg-[var(--page)] transition-colors"
          aria-label="Back"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path
              d="M13 4L7 10l6 6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <h1 className="text-[17px] font-bold text-[var(--ink)]">Saving approvals</h1>
      </div>

      <div className="px-4 pt-5 flex flex-col gap-6">
        {/* Pending months */}
        {plansWithPending.length === 0 && (
          <div className="bg-[var(--tint)] border border-[var(--brand)]/20 rounded-2xl px-5 py-6 text-center">
            <p className="text-[15px] font-semibold text-[var(--ink)] mb-1">
              All caught up
            </p>
            <p className="text-[13px] text-[var(--mute)] leading-snug">
              No pending changes need approval right now.
            </p>
          </div>
        )}

        {plansWithPending.map((plan) => (
          <MonthSection key={plan.id} plan={plan} transactions={transactions} />
        ))}

        {/* Approved section — show for current month if it exists */}
        {currentMonthPlan && (
          <>
            <div className="border-t border-[var(--line)] -mx-4" />
            <div>
              <h2 className="text-[14px] font-semibold text-[var(--mute)] uppercase tracking-wide mb-3">
                Approved this month
              </h2>
              <ApprovedSection plan={currentMonthPlan} />
            </div>
          </>
        )}

        {/* Help note */}
        <div className="bg-[var(--page)] rounded-xl px-4 py-3 text-[12px] text-[var(--mute)] leading-snug">
          Approvals update your Estimated Saving. To remove a wrong change, edit or
          delete the transaction, then re-approve the resulting change.
        </div>
      </div>
    </div>
  );
}
