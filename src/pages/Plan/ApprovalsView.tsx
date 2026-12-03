import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { plans } from '../../lib/api';
import { fmt, mLabel, mkOf, today } from '../../lib/format';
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
    <div className="card chg">
      <div className="kv">
        <span>{cause}{itemName ? <small>{itemName}</small> : null}<small>{dateStr}</small></span>
        <b className={neg ? 'neg' : 'pos'}>{neg ? '−' : '+'}{fmt(Math.abs(esDelta))}</b>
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
  transactions: Transaction[];
}

function MonthSection({ plan, transactions }: MonthSectionProps) {
  const qc = useQueryClient();
  const { showToast } = useUIStore();
  const mk = plan.month_key;
  const pending = pendingList(plan, transactions);
  const currentES = approvedES(plan);

  const approveMut = useMutation({
    mutationFn: (keys: string[]) => plans.approve(mk, keys),
    onSuccess: async (_, keys) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['plan', mk] }),
        qc.invalidateQueries({ queryKey: ['plans'] }),
      ]);
      showToast(`${keys.length} change(s) approved for ${mLabel(mk)}`);
    },
    onError: (error) => showToast(error instanceof Error ? error.message : "Approval failed. Please retry."),
  });

  if (pending.length === 0) return null;

  const totalDelta = pending.reduce((s, c) => s + c.esDelta, 0);
  const afterES = currentES + totalDelta;

  return (
    <div>
      <div className="sh" style={{ padding: '0 0 8px' }}>
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{mLabel(mk)}</h2>
        <button className={'btn sm' + (approveMut.isPending ? ' off' : '')} onClick={() => approveMut.mutate(pending.map(c => c.changeId))} disabled={approveMut.isPending}>
          {approveMut.isPending ? 'Approving…' : 'Approve all'}
        </button>
      </div>
      <div className="list gap">
        {pending.map((c) => (
          <ChangeRow key={c.changeId} cause={c.cause} itemName={c.itemName} esDelta={c.esDelta} changedAt={c.changedAt} onApprove={() => approveMut.mutate([c.changeId])} approving={approveMut.isPending} />
        ))}
      </div>
      <div className="card">
        <div className="kv"><span>Current ES</span><b>{fmt(currentES)}</b></div>
        <div className="kv"><span>After approval</span><b className={afterES >= 0 ? 'pos' : 'neg'}>{fmt(afterES)}</b></div>
      </div>
    </div>
  );
}

// ─── Approved section ─────────────────────────────────────────────────────────

function ApprovedSection({ plan }: { plan: MonthlyPlan }) {
  const es = approvedES(plan);
  return (
    <div className="card">
      <b>Approved ES for {mLabel(plan.month_key)}</b>
      <p className={'amt ' + (es >= 0 ? 'income' : 'expense')} style={{ fontSize: 22 }}>{fmt(es)}</p>
      <p className="muted">To reverse a wrong approval, edit or delete the transaction that caused the change, then re-approve.</p>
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
        <MonthSection key={plan.id} plan={plan} transactions={transactions} />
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
  return <ApprovalsView plans={query.data} transactions={[]} onBack={() => setSub(null)} />;
}
