import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { plans, ApiError } from '../../lib/api';
import { useUIStore } from '../../store';
import { today, mkOf, dLabel } from '../../lib/format';
import { alertMessage } from '../../lib/alerts';
import type { MonthlyPlan, Alert } from '../../types';

const PILL: Record<Alert['level'], string> = {
  'Overspend Risk': 'Overspend-Risk', Watch: 'Watch', Critical: 'Critical', Exceeded: 'Exceeded',
};

export default function AlertsScreen() {
  const { setSub } = useUIStore();
  const qc = useQueryClient();
  const mk = mkOf(today());

  const { data: plan, isLoading } = useQuery<MonthlyPlan | null>({
    queryKey: ['plan', mk],
    queryFn: async () => {
      try { return await plans.get(mk); } catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e; }
    },
  });

  const alerts: Alert[] = [...(plan?.alerts ?? [])].reverse();   // newest first
  const unread = alerts.filter((a) => !a.read).map((a) => a.id);
  const unreadKey = unread.join(',');

  // Opening this screen marks the alerts shown as read (HIS-38).
  useEffect(() => {
    if (!unreadKey) return;
    plans.markAlertsRead(mk, unreadKey.split(','))
      .then(() => qc.invalidateQueries({ queryKey: ['plan', mk] }))
      .catch(() => undefined);
  }, [mk, unreadKey, qc]);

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
          {alerts.map((a) => (
            <div className="card" key={a.id}>
              <div className="sh">
                <span className={'pill s-' + PILL[a.level]}>{a.level}</span>
                <small className="muted">{dLabel(a.date)}{a.read ? '' : ' · New'}</small>
              </div>
              <p>{alertMessage(a.level, a.item_name, a.amt_paise)}</p>
              {a.level === 'Exceeded' && a.amt_paise < 0 && (
                <button className="btn sm" onClick={() => setSub('saving-approvals')}>Review saving change</button>
              )}
            </div>
          ))}
        </div>
      )}

      <p className="note">Each item alerts once at Overspend Risk (forecast above estimate), once at Watch (75%), once at Critical (90%) and once when Exceeded. Status uses your entries, approved or not.</p>
    </div>
  );
}
