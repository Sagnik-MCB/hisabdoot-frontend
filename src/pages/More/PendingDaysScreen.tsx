import { useState } from 'react';
import { useUIStore } from '../../store';
import { dFull, addDays, today } from '../../lib/format';

interface PendingDay {
  date: string;
  entryCount: number;
  confirmed: boolean;
  skipped: boolean;
}

function buildPendingDays(): PendingDay[] {
  const days: PendingDay[] = [];
  const t = today();
  for (let i = 7; i >= 1; i--) {
    const date = addDays(t, -i);
    days.push({
      date,
      entryCount: Math.floor(Math.random() * 5),
      confirmed: false,
      skipped: false,
    });
  }
  return days;
}

export default function PendingDaysScreen() {
  const { setSub, showToast } = useUIStore();
  const [days, setDays] = useState<PendingDay[]>(buildPendingDays);

  function confirmDay(date: string) {
    setDays((prev) =>
      prev.map((d) => (d.date === date ? { ...d, confirmed: true } : d))
    );
    showToast('Day confirmed.');
  }

  function skipDay(date: string) {
    setDays((prev) =>
      prev.map((d) => (d.date === date ? { ...d, skipped: true } : d))
    );
    showToast('Day marked with no transactions.');
  }

  const pendingDays = days.filter((d) => !d.confirmed && !d.skipped);

  return (
    <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
      <div className="shead">
        <button className="hbtn" onClick={() => setSub(null)} aria-label="Back">‹</button>
        <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Pending days</h2>
      </div>

      {pendingDays.length === 0 && (
        <p className="none">All days confirmed! You're up to date.</p>
      )}

      <div className="list gap">
        {days.map((day) => (
          <div className="card" key={day.date} style={{ opacity: day.confirmed || day.skipped ? 0.6 : 1 }}>
            <div className="sh">
              <span>
                <b>{dFull(day.date)}</b>
                <small>{day.entryCount > 0 ? `${day.entryCount} entr${day.entryCount !== 1 ? 'ies' : 'y'} recorded` : 'No entries recorded'}</small>
              </span>
              {day.confirmed && <span className="chip on">Confirmed</span>}
              {day.skipped && <span className="chip">No transactions</span>}
            </div>
            {!day.confirmed && !day.skipped && (
              <div className="acts">
                {day.entryCount > 0 && (
                  <button className="btn sm ghost" onClick={() => useUIStore.getState().setSheet({ type: 'add-transaction', data: { defaultType: 'expense' } })}>Add entry</button>
                )}
                <button className="btn sm" onClick={() => confirmDay(day.date)}>Confirm done</button>
                {day.entryCount === 0 && (
                  <button className="btn sm ghost" onClick={() => skipDay(day.date)}>No transactions</button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
