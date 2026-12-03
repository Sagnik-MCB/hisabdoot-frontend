import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { recurring } from '../../lib/api';
import { fmt, dLabel } from '../../lib/format';
import { useUIStore } from '../../store';
import type { RecurringEntry } from '../../types';
import RecurringFormSheet from './RecurringFormSheet';

const FREQ_LABELS: Record<string, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
};

export default function RecurringScreen() {
  const { setSub } = useUIStore();
  const [formOpen, setFormOpen] = useState(false);
  const [editEntry, setEditEntry] = useState<RecurringEntry | undefined>();

  const { data: entries = [], isLoading } = useQuery<RecurringEntry[]>({
    queryKey: ['recurring'],
    queryFn: () => recurring.list(),
  });

  return (
    <>
      <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
        {/* Header */}
        <div className="shead">
                      <button className="hbtn" onClick={() => setSub(null)} aria-label="Back">‹</button>
            <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Recurring entries</h2>
          <button
            onClick={() => { setEditEntry(undefined); setFormOpen(true); }}
            className="btn sm"
          >
            + Add
          </button>
        </div>

        {isLoading && <p className="none">Loading…</p>}

        {!isLoading && entries.length === 0 && (
          <p className="none">No recurring entry yet.</p>
        )}

        {entries.length > 0 && (
          <div className="list">
            {entries.map((e) => (
              <button className="row" key={e.id} onClick={() => { setEditEntry(e); setFormOpen(true); }}>
                <span className="av">{e.category_icon ?? '🔁'}</span>
                <span className="mid">
                  <b>{e.name}</b>
                  <small>{FREQ_LABELS[e.frequency] ?? e.frequency} · {e.next_due_date ? `next ${dLabel(e.next_due_date)}` : 'Paused'} · {e.account_name}</small>
                </span>
                <span className={'amt ' + e.type}>{e.type === 'income' ? '+' : '−'}{fmt(e.amount_paise)}</span>
              </button>
            ))}
          </div>
        )}

        <p className="note">A recurring entry is recorded automatically on its date.</p>
      </div>

      <RecurringFormSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        entry={editEntry}
      />
    </>
  );
}
