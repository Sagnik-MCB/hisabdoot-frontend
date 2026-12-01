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
    <div className="flex-1 overflow-y-auto overscroll-contain pb-6">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 pt-4 pb-3">
        <button
          onClick={() => setSub(null)}
          className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[var(--page)] transition-colors text-[var(--mute)]"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path d="M13 4l-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h1 className="text-[20px] font-bold text-[var(--ink)]">Pending days</h1>
      </div>

      {/* Count pill */}
      {pendingDays.length > 0 && (
        <div className="mx-4 mb-3">
          <span className="inline-flex items-center gap-1.5 bg-[var(--amtint)] border border-[var(--amber)] text-[12px] font-medium text-[var(--ink)] px-3 py-1.5 rounded-full">
            <span className="w-2 h-2 rounded-full bg-[var(--amber)]" />
            {pendingDays.length} day{pendingDays.length !== 1 ? 's' : ''} pending confirmation
          </span>
        </div>
      )}

      {/* Empty state */}
      {pendingDays.length === 0 && (
        <div className="mx-4 bg-[var(--card)] border border-[var(--line)] rounded-2xl px-4 py-8 flex flex-col items-center text-center">
          <span className="text-[40px] mb-3">✅</span>
          <p className="text-[15px] font-semibold text-[var(--ink)] mb-1">All days confirmed!</p>
          <p className="text-[13px] text-[var(--mute)]">You're up to date with your entries.</p>
        </div>
      )}

      {/* Pending day cards */}
      <div className="flex flex-col gap-3 px-4">
        {days.map((day) => (
          <div
            key={day.date}
            className={`bg-[var(--card)] border rounded-2xl overflow-hidden ${
              day.confirmed || day.skipped
                ? 'border-[var(--line)] opacity-60'
                : 'border-[var(--amber)]'
            }`}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--line)]">
              <div>
                <p className="text-[14px] font-semibold text-[var(--ink)]">{dFull(day.date)}</p>
                {day.entryCount > 0 ? (
                  <p className="text-[12px] text-[var(--mute)]">
                    {day.entryCount} entr{day.entryCount !== 1 ? 'ies' : 'y'} recorded
                  </p>
                ) : (
                  <p className="text-[12px] text-[var(--mute)]">No entries recorded</p>
                )}
              </div>
              {day.confirmed && (
                <span className="text-[11px] font-medium text-[var(--pos)] bg-[var(--tint)] px-2.5 py-1 rounded-full">
                  Confirmed
                </span>
              )}
              {day.skipped && (
                <span className="text-[11px] font-medium text-[var(--mute)] bg-[var(--page)] px-2.5 py-1 rounded-full">
                  No transactions
                </span>
              )}
            </div>

            {!day.confirmed && !day.skipped && (
              <div className="flex gap-2 px-4 py-3">
                {day.entryCount > 0 && (
                  <button
                    onClick={() => useUIStore.getState().setSheet({ type: 'add-transaction', data: { defaultType: 'expense' } })}
                    className="flex-1 text-[12px] font-medium text-[var(--brand)] bg-[var(--tint)] rounded-xl py-2"
                  >
                    Add entry
                  </button>
                )}
                <button
                  onClick={() => confirmDay(day.date)}
                  className="flex-1 text-[12px] font-medium text-white bg-[var(--brand)] rounded-xl py-2"
                >
                  Confirm done
                </button>
                {day.entryCount === 0 && (
                  <button
                    onClick={() => skipDay(day.date)}
                    className="flex-1 text-[12px] font-medium text-[var(--mute)] border border-[var(--line)] rounded-xl py-2"
                  >
                    No transactions
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
