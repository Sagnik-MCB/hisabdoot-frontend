import { useQuery } from '@tanstack/react-query';
import { plans, transactions } from '../../lib/api';
import { fmt, today, mkOf, mLabel } from '../../lib/format';
import { useUIStore } from '../../store';
import ItemCard from '../../components/entries/ItemCard';
import TransactionRow from '../../components/entries/TransactionRow';
import type { MonthlyPlan, Transaction } from '../../types';

export default function Home() {
  const { setTab, setSheet } = useUIStore();
  const todayStr = today();
  const mk = mkOf(todayStr);

  const planQuery = useQuery<MonthlyPlan | null>({
    queryKey: ['plan', mk],
    queryFn: async () => {
      try { return await plans.get(mk); } catch { return null; }
    },
  });

  const txQuery = useQuery<Transaction[]>({
    queryKey: ['transactions', 'today', todayStr],
    queryFn: () => transactions.list({ from: todayStr, to: todayStr, limit: 50 }),
  });

  const plan = planQuery.data ?? null;
  const todayTxs = txQuery.data ?? [];

  const dailyItems = plan?.items.filter((i) => i.kind === 'daily') ?? [];
  const safeToSpend = dailyItems.reduce((s, i) => s + Math.max(0, i.today_can_paise), 0);
  const forecastSaving = plan ? plan.estimated_saving_paise : 0;
  const forecastNeg = forecastSaving < 0;
  const pendingCount = plan?.pending_changes?.length ?? 0;
  const noPlan = planQuery.isSuccess && !plan;

  return (
    <div className="flex-1 overflow-y-auto overscroll-contain" style={{ padding: '14px 16px 28px' }}>

      {/* Warning banner: pending changes */}
      {pendingCount > 0 && (
        <div className="banner warn" style={{ marginBottom: 12 }}>
          <span>{pendingCount} pending day{pendingCount !== 1 ? 's' : ''}: saving changes waiting.</span>
          <button className="btn sm" onClick={() => setTab('plan')}>Review</button>
        </div>
      )}

      {/* No plan state */}
      {noPlan && (
        <>
          <div className="none" style={{ marginBottom: 12 }}>
            <p>No plan for {mLabel(mk)} yet. Enter money in hand and your estimate list to create the estimated saving.</p>
            <button className="btn wide" style={{ marginTop: 8 }} onClick={() => setTab('plan')}>
              Create this month's plan
            </button>
          </div>
          <div className="quick" style={{ marginBottom: 12 }}>
            <button className="btn" onClick={() => setSheet({ type: 'add-transaction', data: { defaultType: 'expense' } })}>+ Add expense</button>
            <button className="btn ghost" onClick={() => setSheet({ type: 'add-transaction', data: { defaultType: 'income' } })}>+ Add income</button>
            <button className="btn ghost" onClick={() => setSheet({ type: 'add-transaction', data: { defaultType: 'transfer' } })}>⇄ Transfer</button>
          </div>
        </>
      )}

      {/* Stats duo */}
      {plan && (
        <div className="duo" style={{ marginBottom: 12 }}>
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

      {/* Quick actions */}
      {plan && (
        <div className="quick" style={{ marginBottom: 12 }}>
          <button className="btn" onClick={() => setSheet({ type: 'add-transaction', data: { defaultType: 'expense' } })}>+ Add expense</button>
          <button className="btn ghost" onClick={() => setSheet({ type: 'add-transaction', data: { defaultType: 'income' } })}>+ Add income</button>
          <button className="btn ghost" onClick={() => setSheet({ type: 'add-transaction', data: { defaultType: 'transfer' } })}>⇄ Transfer</button>
        </div>
      )}

      {/* Estimate items */}
      {plan && plan.items.length > 0 && (
        <>
          <div className="sh" style={{ marginBottom: 8 }}>
            <h3>Estimate items</h3>
            <button className="link" onClick={() => setTab('plan')}>Manage</button>
          </div>
          <div className="list gap" style={{ marginBottom: 12 }}>
            {plan.items.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        </>
      )}

      {/* Today's transactions */}
      <div className="sh" style={{ marginBottom: 6 }}>
        <h3>Today</h3>
        <span className="muted" />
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
