import { fmt, mLabel } from '../../lib/format';
import { startES } from '../../lib/calc';
import { Sheet } from '../../components/ui';
import type { MonthlyPlan } from '../../types';

// ─── Main sheet ───────────────────────────────────────────────────────────────

interface RecordSheetProps {
  open: boolean;
  onClose: () => void;
  plan: MonthlyPlan;
}

export default function RecordSheet({ open, onClose, plan }: RecordSheetProps) {
  const es = startES(plan);
  const actualSaving = plan.actual_saving_paise;
  const hasPending = plan.pending_changes.length > 0;

  return (
    <Sheet open={open} onClose={onClose} title={`${mLabel(plan.month_key)} record`}>
      <div className="card">
        <div className="kv"><span>Money in hand</span><b>{fmt(plan.income_paise)}</b></div>
        <div className="kv"><span>Total estimated</span><b>{fmt(plan.total_budget_paise)}</b></div>
        <div className="kv"><span>Total actual</span><b>{fmt(plan.total_spent_paise)}</b></div>
        <div className="kv"><span>Saving at start</span><b className={es >= 0 ? 'pos' : 'neg'}>{fmt(es)}</b></div>
        <div className="kv"><span>Actual saving</span>
          {actualSaving !== null ? <b className={actualSaving >= 0 ? 'pos' : 'neg'}>{fmt(actualSaving)}</b> : <span className="muted">Pending close</span>}
        </div>
      </div>
      {hasPending && <p className="note" style={{ padding: '0 16px' }}>{plan.pending_changes.length} pending change{plan.pending_changes.length !== 1 ? 's' : ''} may affect the final saving.</p>}
      <div className="card">
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--line)' }}>
              <th style={{ textAlign: 'left', padding: '6px 0', fontWeight: 600, color: 'var(--mute)' }}>Item</th>
              <th style={{ textAlign: 'right', padding: '6px 0', fontWeight: 600, color: 'var(--mute)' }}>Est.</th>
              <th style={{ textAlign: 'right', padding: '6px 0', fontWeight: 600, color: 'var(--mute)' }}>Actual</th>
              <th style={{ textAlign: 'right', padding: '6px 0', fontWeight: 600, color: 'var(--mute)' }}>Next</th>
            </tr>
          </thead>
          <tbody>
            {plan.items.map((item) => {
              const exceeded = !!plan.exceeded.find((e) => e.item_id === item.id);
              const suggestion = Math.round(((item.budget_paise + item.spent_paise) / 2 / 100) * 100);
              const over = item.spent_paise > item.budget_paise;
              return (
                <tr key={item.id} style={{ borderBottom: '1px solid var(--line)' }}>
                  <td style={{ padding: '8px 4px 8px 0' }}>{item.name}{exceeded && <span className="hid">Over</span>}</td>
                  <td style={{ textAlign: 'right', padding: '8px 4px', fontFamily: 'var(--num)' }}>{fmt(item.budget_paise)}</td>
                  <td style={{ textAlign: 'right', padding: '8px 4px', fontFamily: 'var(--num)', color: over ? 'var(--neg)' : undefined }}>{fmt(item.spent_paise)}</td>
                  <td style={{ textAlign: 'right', padding: '8px 0 8px 4px', fontFamily: 'var(--num)' }}>{fmt(suggestion)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div style={{ height: 24 }} />
    </Sheet>
  );
}
