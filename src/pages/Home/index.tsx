import { useQuery } from '@tanstack/react-query';
import { plans, transactions, ApiError } from '../../lib/api';
import { safeToSpend as safeSum, statusCounts } from '../../lib/dashboard';
import { fmt, today, mkOf, mLabel } from '../../lib/format';
import { daySummary } from '../../lib/reminders';
import { useUIStore } from '../../store';
import ItemCard from '../../components/entries/ItemCard';
import TransactionRow from '../../components/entries/TransactionRow';
import PendingDaysWarning from '../../components/PendingDaysWarning';
import type { MonthlyPlan, Transaction } from '../../types';

export default function Home() {
  const { setTab, setSheet, setSub } = useUIStore();
  const todayStr = today();
  const mk = mkOf(todayStr);

  const planQuery = useQuery<MonthlyPlan | null>({
    queryKey: ['plan', mk],
    queryFn: async () => {
      try { return await plans.get(mk); } catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e; }
    },
  });

  const txQuery = useQuery<Transaction[]>({
    queryKey: ['transactions', 'today', todayStr],
    // 27 Dec 2026: no limit, so today's In / Out counts every entry
    queryFn: () => transactions.list({ from: todayStr, to: todayStr }),
  });

  const plan = planQuery.data ?? null;
  const todayTxs = txQuery.data ?? [];
  // 1 Jan 2027: hidden entries count while they are shown (the list has them only then),
  // like the Entries day totals; the day-end alarm still leaves them out
  const todaySum = daySummary(todayStr, todayTxs, true);

  const safeToSpend = safeSum(plan?.items ?? []);
  const counts = statusCounts(plan?.items ?? []);
  const forecastSaving = plan ? plan.forecast_saving_paise : 0;
  const forecastNeg = forecastSaving < 0;
  const pendingCount = plan?.pending_count ?? 0;
  const noPlan = planQuery.isSuccess && !plan;

  return (
    <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>

      {/* Warning banner: pending changes */}
      {pendingCount > 0 && (
        <div className="banner warn">
          <span>{pendingCount} saving change{pendingCount !== 1 ? 's' : ''} waiting for approval.</span>
          <button className="btn sm" onClick={() => setSub('saving-approvals')}>Review</button>
        </div>
      )}

      {/* No plan state */}
      {noPlan && (
        <>
          <div className="none">
            <p>No plan for {mLabel(mk)} yet. Enter money in hand and your estimate list to create the estimated saving.</p>
            <button className="btn wide" onClick={() => setTab('plan')}>
              Create this month's plan
            </button>
          </div>
          <div className="quick">
            <button className="btn" onClick={() => setSheet({ type: 'add-transaction', data: { defaultType: 'expense' } })}>+ Add expense</button>
            <button className="btn ghost" onClick={() => setSheet({ type: 'add-transaction', data: { defaultType: 'income' } })}>+ Add income</button>
            <button className="btn ghost" onClick={() => setSheet({ type: 'add-transaction', data: { defaultType: 'transfer' } })}>⇄ Transfer</button>
          </div>
        </>
      )}

      {/* Stats duo */}
      {plan && (
        <div className="duo">
          <div className="card tint">
            <small>Safe to spend today</small>
            <strong>{fmt(safeToSpend)}</strong>
            <small>across daily items</small>
          </div>
          <div className="card">
            <small>Forecast saving</small>
            <strong className={forecastNeg ? 'neg' : ''}>{fmt(forecastSaving)}</strong>
            <small>at month end</small>
          </div>
        </div>
      )}

      {/* HIS-87: budgets and forecast may be off while a day is Pending */}
      {plan && <PendingDaysWarning plan={plan} />}

      {/* HIS-40: item status at a glance */}
      {plan && counts.length > 0 && (
        <button type="button" className="card status-row" onClick={() => setTab('plan')}
          style={{ display: 'flex', flexWrap: 'wrap', gap: 6, width: '100%', textAlign: 'left', marginTop: 10 }}
          aria-label={'Item status: ' + counts.map(([s, n]) => `${n} ${s}`).join(', ') + '. Open Plan'}>
          {counts.map(([s, n]) => (
            <span key={s} className={'pill s-' + s.replaceAll(' ', '-')}>{n} {s}</span>
          ))}
        </button>
      )}

      {/* Quick actions */}
      {plan && (
        <div className="quick">
          <button className="btn" onClick={() => setSheet({ type: 'add-transaction', data: { defaultType: 'expense' } })}>+ Add expense</button>
          <button className="btn ghost" onClick={() => setSheet({ type: 'add-transaction', data: { defaultType: 'income' } })}>+ Add income</button>
          <button className="btn ghost" onClick={() => setSheet({ type: 'add-transaction', data: { defaultType: 'transfer' } })}>⇄ Transfer</button>
        </div>
      )}

      {/* Estimate items */}
      {plan && plan.items.length > 0 && (
        <>
          <div className="sh">
            <h3>Estimate items</h3>
            <button className="link" onClick={() => setTab('plan')}>Manage</button>
          </div>
          <div className="list gap">
            {plan.items.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        </>
      )}

      {/* Today's transactions */}
      <div className="sh">
        <h3>Today</h3>
        <span className="muted daytot" aria-label={`Today in ${fmt(todaySum.income)}, out ${fmt(todaySum.expense)}`}>
          In {fmt(todaySum.income)} · Out {fmt(todaySum.expense)}
        </span>
      </div>

      {txQuery.isLoading && (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '24px 0' }}>
          <div style={{ width: 24, height: 24, border: '2px solid var(--brand)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        </div>
      )}

      {txQuery.isSuccess && todayTxs.length === 0 && (
        <div className="none">
          <p>Nothing recorded today.</p>
        </div>
      )}

      {todayTxs.length > 0 && (
        <div className="list">
          {todayTxs.map((tx) => (
            <TransactionRow key={tx.id} tx={tx} />
          ))}
        </div>
      )}
    </div>
  );
}
