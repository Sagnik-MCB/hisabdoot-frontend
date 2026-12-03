import { useQuery } from '@tanstack/react-query';
import { plans } from '../../lib/api';
import { useUIStore } from '../../store';
import { today, mkOf } from '../../lib/format';
import type { MonthlyPlan, Alert } from '../../types';

const STATUS_LABEL: Record<string, string> = {
  warning: 'Warning',
  info: 'Info',
  error: 'Exceeded',
};

export default function AlertsScreen() {
  const { setSub, setTab } = useUIStore();
  const mk = mkOf(today());

  const { data: plan, isLoading } = useQuery<MonthlyPlan | null>({
    queryKey: ['plan', mk],
    queryFn: async () => {
      try {
        return await plans.get(mk);
      } catch {
        return null;
      }
    },
  });

  const alerts: Alert[] = plan?.alerts ?? [];

  return (
    <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
      <div className="shead">
        <button className="hbtn" onClick={() => setSub(null)} aria-label="Back">‹</button>
        <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Alerts</h2>
      </div>

      {!isLoading && alerts.length === 0 && (
        <div className="none"><p>Alerts appear when an item nears or passes its estimate.</p></div>
      )}

      {alerts.length > 0 && (
        <div className="list gap">
          {alerts.map((alert, i) => {
            const pillCls = alert.type === 'error' ? 'Exceeded' : alert.type === 'warning' ? 'Watch' : 'Safe';
            return (
              <div className="card" key={i}>
                <div className="sh">
                  <span className={'pill s-' + pillCls}>{STATUS_LABEL[alert.type] ?? 'Info'}</span>
                  <small className="muted">{alert.item_name ?? ''}</small>
                </div>
                <p>{alert.message}</p>
                {alert.type === 'error' && (
                  <button className="btn sm" onClick={() => setTab('plan')}>Review saving change</button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <p className="note">Each item alerts once at Overspend Risk (forecast above estimate), once at Watch (75%), once at Critical (90%) and once when Exceeded.</p>
    </div>
  );
}
