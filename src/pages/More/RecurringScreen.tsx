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
      <div className="flex-1 overflow-y-auto overscroll-contain pb-6">
        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-4 pb-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSub(null)}
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[var(--page)] transition-colors text-[var(--mute)]"
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M13 4l-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <h1 className="text-[20px] font-bold text-[var(--ink)]">Recurring entries</h1>
          </div>
          <button
            onClick={() => { setEditEntry(undefined); setFormOpen(true); }}
            className="text-[13px] font-semibold text-[var(--brand)] bg-[var(--tint)] px-3 py-1.5 rounded-lg"
          >
            + Add
          </button>
        </div>

        {isLoading && (
          <div className="flex justify-center py-8">
            <div className="w-5 h-5 border-2 border-[var(--brand)] border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {!isLoading && entries.length === 0 && (
          <div className="mx-4 bg-[var(--card)] border border-[var(--line)] rounded-2xl px-4 py-8 flex flex-col items-center text-center">
            <span className="text-[40px] mb-3">🔁</span>
            <p className="text-[15px] font-semibold text-[var(--ink)] mb-1">No recurring entries</p>
            <p className="text-[13px] text-[var(--mute)]">
              Add salary, rent, subscriptions and other regular transactions.
            </p>
          </div>
        )}

        {entries.length > 0 && (
          <div className="bg-[var(--card)] border-y border-[var(--line)] divide-y divide-[var(--line)]">
            {entries.map((e) => (
              <button
                key={e.id}
                onClick={() => { setEditEntry(e); setFormOpen(true); }}
                className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-[var(--page)] transition-colors"
              >
                {/* Icon */}
                <div className="w-10 h-10 rounded-full bg-[var(--tint)] flex items-center justify-center flex-shrink-0">
                  <span className="text-[18px]">{e.category_icon ?? '🔁'}</span>
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[14px] font-medium text-[var(--ink)]">{e.name}</p>
                    {!e.is_active && (
                      <span className="text-[10px] bg-[var(--line)] text-[var(--mute)] px-1.5 py-0.5 rounded-full">
                        Hidden
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] text-[var(--mute)]">
                    {FREQ_LABELS[e.frequency] ?? e.frequency}
                    {e.next_due_date ? ` · Next: ${dLabel(e.next_due_date)}` : ''}
                    {' · '}{e.account_name}
                  </p>
                </div>

                {/* Amount */}
                <div className="text-right flex-shrink-0">
                  <p
                    className={`text-[15px] font-semibold num ${
                      e.type === 'income' ? 'text-[var(--pos)]' : 'text-[var(--neg)]'
                    }`}
                  >
                    {e.type === 'income' ? '+' : '−'}{fmt(e.amount_paise)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}

        <div className="mx-4 mt-4 bg-[var(--tint)] border border-[var(--brand)] rounded-xl px-4 py-3">
          <p className="text-[12px] text-[var(--ink)] leading-snug">
            Recurring entries are auto-recorded on their due date. You can also post them manually from this screen.
          </p>
        </div>
      </div>

      <RecurringFormSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        entry={editEntry}
      />
    </>
  );
}
