import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { plans } from '../../lib/api';
import { invalidatePlan } from '../../lib/queryKeys';
import { fmt, mLabel, mkOf, today, dLabel } from '../../lib/format';
import { useUIStore } from '../../store';
import { entryErrorMessage } from '../../lib/entryErrors';
import { requestUnlock } from '../../store/security';
import type { MonthlyPlan } from '../../types';

/** Server-computed pending saving changes, in display shape. */
function pendingOf(plan: MonthlyPlan) {
  return plan.pending_changes.map((c) => ({
    changeId: c.id,
    cause: c.cause ?? 'Estimated saving change',
    itemName: c.item_name,
    esDelta: c.es_delta_paise,
    changedAt: c.changed_at,
  }));
}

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
  const dateStr = changedAt ? dLabel(changedAt.slice(0, 10)) : '';

  return (
    <div className="card chg">
      <div className="kv">
        <span>{cause}{itemName ? <small>{itemName}</small> : null}<small>{dateStr}</small></span>
        <b className={neg ? 'neg' : 'pos'}>{fmt(esDelta, true)}</b>
      </div>
      <div className="acts">
        <button className={'btn sm' + (approving ? ' off' : '')} onClick={onApprove} disabled={approving}>{approving ? '…' : 'Approve'}</button>
      </div>
    </div>
  );
}

// ─── Month section ────────────────────────────────────────────────────────────

interface MonthSectionProps {
  plan: MonthlyPlan;
}

function MonthSection({ plan }: MonthSectionProps) {
  const qc = useQueryClient();
  const { showToast } = useUIStore();
  const mk = plan.month_key;
  const pending = pendingOf(plan);
  const currentES = plan.approved_es_paise ?? plan.start_es_paise;

  // HIS-35: send the amounts shown here; the server refuses any that changed meanwhile
  const approveMut = useMutation({
    mutationFn: (seen: typeof pending) =>
      plans.approve(mk, seen.map((c) => ({ id: c.changeId, es_delta_paise: c.esDelta }))),
    onSuccess: async (r, seen) => {
      await invalidatePlan(qc, mk);
      const n = seen.length - (r?.skipped?.length ?? 0);
      showToast(r?.skipped?.length
        ? `${n} approved. ${r.skipped.length} changed meanwhile: check and approve again.`
        : `${n} change${n === 1 ? '' : 's'} approved for ${mLabel(mk)}`);
    },
    onError: async (error) => {
      await invalidatePlan(qc, mk);
      showToast(entryErrorMessage(error, 'Approval failed. Please retry.'));
    },
  });

  const hiddenN = plan.hidden_pending_count;
  if (pending.length === 0 && hiddenN === 0) return null;

  const totalDelta = plan.pending_delta_paise;   // hidden changes included (BR-06)
  const afterES = currentES + totalDelta;

  return (
    <div>
      <div className="sh" style={{ padding: '0 0 8px' }}>
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{mLabel(mk)}</h2>
        <button className={'btn sm' + (approveMut.isPending ? ' off' : '')} onClick={() => approveMut.mutate(pending)} disabled={approveMut.isPending || pending.length === 0}>
          {approveMut.isPending ? 'Approving…' : 'Approve all'}
        </button>
      </div>
      <div className="list gap">
        {pending.map((c) => (
          <ChangeRow key={c.changeId} cause={c.cause} itemName={c.itemName} esDelta={c.esDelta} changedAt={c.changedAt} onApprove={() => approveMut.mutate([c])} approving={approveMut.isPending} />
        ))}
      </div>
      {hiddenN > 0 && (
        <p className="note">
          {hiddenN} hidden change{hiddenN === 1 ? '' : 's'} also wait{hiddenN === 1 ? 's' : ''} for approval.{' '}
          <button className="link" onClick={() => requestUnlock({ reason: 'Unlock to review hidden changes.' }).catch(() => {})}>Unlock to review</button>
        </p>
      )}
      <div className="card">
        <div className="kv"><span>Current ES</span><b>{fmt(currentES)}</b></div>
        <div className="kv"><span>After approval</span><b className={afterES >= 0 ? 'pos' : 'neg'}>{fmt(afterES)}</b></div>
      </div>
    </div>
  );
}

// ─── Approved section ─────────────────────────────────────────────────────────

function ApprovedSection({ plan }: { plan: MonthlyPlan }) {
  const es = plan.approved_es_paise ?? plan.start_es_paise;
  return (
    <div className="card">
      <b>Approved ES for {mLabel(plan.month_key)}</b>
      <p className={'amt ' + (es >= 0 ? 'income' : 'expense')} style={{ fontSize: 22 }}>{fmt(es)}</p>
      <p className="muted">To reverse a wrong approval, edit or delete the entry that caused it. The reversal then waits here for approval.</p>
    </div>
  );
}

// ─── Main view ────────────────────────────────────────────────────────────────

interface ApprovalsViewProps {
  plans: MonthlyPlan[];
  onBack: () => void;
}

export default function ApprovalsView({
  plans: allPlans,
  onBack,
}: ApprovalsViewProps) {
  // Only show months that have pending changes
  const plansWithPending = allPlans.filter((p) => p.pending_count > 0);
  const currentMonthPlan = allPlans.find(p => p.month_key === mkOf(today())) ?? null;

  return (
    <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
      <div className="shead">
        <button className="hbtn" onClick={onBack} aria-label="Back">‹</button>
        <h1 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Saving approvals</h1>
      </div>

      {plansWithPending.length === 0 && (
        <p className="none">No pending changes right now.</p>
      )}

      {plansWithPending.map((plan) => (
        <MonthSection key={plan.id} plan={plan} />
      ))}
      {currentMonthPlan && (
        <>
          <div className="sh"><h3>Approved this month</h3></div>
          <ApprovedSection plan={currentMonthPlan} />
        </>
      )}
      <p className="note">Approvals update your Estimated Saving. To undo, edit or delete the transaction and re-approve.</p>
    </div>
  );
}

// Shared entry point for header and Home review navigation.
export function SavingApprovalsScreen() {
  const setSub = useUIStore(s => s.setSub);
  const query = useQuery({ queryKey: ['plans'], queryFn: plans.list, refetchOnMount: 'always' });
  if (query.isPending || query.isError) return (
    <div style={{ padding: '14px 16px' }}>
      <div className="shead"><button className="hbtn" onClick={() => setSub(null)} aria-label="Back">‹</button><h1>Saving approvals</h1></div>
      {query.isPending ? <p className="none">Loading…</p> : <><p role="alert">{query.error instanceof Error ? query.error.message : 'Unable to load approvals'}</p><button className="btn" onClick={() => query.refetch()}>Retry</button></>}
    </div>
  );
  return <ApprovalsView plans={query.data} onBack={() => setSub(null)} />;
}
