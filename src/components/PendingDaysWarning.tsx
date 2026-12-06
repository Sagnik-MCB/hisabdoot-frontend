import { useUIStore } from '../store';
import type { MonthlyPlan } from '../types';

/**
 * HIS-87 (RM-10): while any day is Pending, budgets and forecasts may be off because that
 * day's entries may be missing. Shown wherever those figures are; gone when no day is Pending.
 */
export default function PendingDaysWarning({ plan, compact = false }: { plan: MonthlyPlan | null | undefined; compact?: boolean }) {
  const { setTab, setSub } = useUIStore();
  const n = plan?.pending_days_total ?? 0;
  if (!n) return null;
  const text = `${n} day${n !== 1 ? 's' : ''} pending: budgets and forecast may be off until ${n !== 1 ? 'they are' : 'it is'} confirmed.`;
  if (compact) return <p className="note" role="status" style={{ margin: '6px 0' }}>⚠ {text}</p>;
  return (
    <div className="banner warn" role="status">
      <span style={{ flex: 1 }}>{text}</span>
      <button type="button" className="btn sm" onClick={() => { setTab('more'); setSub('pending-days'); }}>Check days</button>
    </div>
  );
}
