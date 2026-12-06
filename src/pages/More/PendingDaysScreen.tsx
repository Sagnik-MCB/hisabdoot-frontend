import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUIStore } from '../../store';
import { dFull } from '../../lib/format';
import { settings } from '../../lib/api';
import { alarm } from '../../lib/alarm';
import { entryErrorMessage } from '../../lib/entryErrors';
import type { PendingDay } from '../../types';

/**
 * HIS-58: days whose reminders were all ignored stay here until their entries are confirmed
 * or the day is marked as having none. Decision 06 Dec 2026: a day that has entries cannot
 * be marked "no transactions"; it is completed instead (nothing is deleted).
 */
export default function PendingDaysScreen() {
  const { setSub, showToast, setSheet } = useUIStore();
  const qc = useQueryClient();
  const { data: days = [], isLoading, error } = useQuery<PendingDay[]>({
    queryKey: ['pending-days'],
    queryFn: () => settings.pendingDays(),
  });

  const mark = useMutation({
    mutationFn: async ({ date, kind }: { date: string; kind: 'done' | 'none' }) => {
      await settings.updateDays({ [date]: kind });
      await alarm.confirmDay(date, kind);     // no morning reminder for it any more
    },
    onSuccess: (_d, v) => {
      void qc.invalidateQueries({ queryKey: ['pending-days'] });
      void qc.invalidateQueries({ queryKey: ['settings'] });
      void qc.invalidateQueries({ queryKey: ['plan'] });   // HIS-87: the warning clears
      showToast(v.kind === 'none' ? `${dFull(v.date)}: no transactions` : `${dFull(v.date)} completed`);
    },
    onError: (e) => showToast(entryErrorMessage(e, 'Could not update the day.')),
  });

  return (
    <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
      <div className="shead">
        <button className="hbtn" onClick={() => setSub(null)} aria-label="Back">‹</button>
        <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Pending days</h2>
      </div>

      <p className="muted">A day becomes Pending when all its day-end reminders are ignored.</p>

      {isLoading && <p className="muted">Loading…</p>}
      {error && <p className="err">{entryErrorMessage(error, 'Could not load pending days.')}</p>}
      {!isLoading && !error && days.length === 0 && (
        <p className="none">No pending days. You're up to date.</p>
      )}

      <div className="list gap">
        {days.map((day) => (
          <div className="card" key={day.date}>
            <div className="sh">
              <span>
                <b>{dFull(day.date)}</b>
                <small>{day.count > 0 ? `${day.count} entr${day.count === 1 ? 'y' : 'ies'} recorded` : 'No entries recorded'}</small>
              </span>
              <span className="chip">Pending</span>
            </div>
            <div className="acts">
              <button className="btn sm ghost"
                onClick={() => setSheet({ type: 'add-transaction', data: { defaultType: 'expense', defaultDate: day.date } })}>
                Add entry
              </button>
              <button className="btn sm" disabled={mark.isPending} onClick={() => mark.mutate({ date: day.date, kind: 'done' })}>
                Entries are complete
              </button>
              {day.count === 0 && (
                <button className="btn sm ghost" disabled={mark.isPending} onClick={() => mark.mutate({ date: day.date, kind: 'none' })}>
                  No transactions
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
