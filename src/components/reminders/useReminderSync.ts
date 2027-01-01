import { useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { App as CapApp } from '@capacitor/app';
import { settings, transactions, type SettingsWithSecurity } from '../../lib/api';
import { alarm, alarmsAvailable } from '../../lib/alarm';
import { configFrom, daySummary, mergeDays } from '../../lib/reminders';
import { today } from '../../lib/format';
import { useUIStore } from '../../store';
import type { Transaction } from '../../types';

/**
 * Sprint 6 (HIS-50..HIS-60), on app start and each return to the app:
 * - sends the saved reminder settings to the phone;
 * - merges day states (a day confirmed on the phone or in the app stays confirmed; a day the
 *   phone marked Pending is saved on the server for the Pending days list);
 * - opens Add expense / Add income when an alarm button brought the user here;
 * - keeps today's visible entry count and totals on the phone for the alarm (HIS-56).
 */
export function useReminderSync(enabled: boolean) {
  const qc = useQueryClient();
  const native = alarmsAvailable();
  const { data: s } = useQuery<SettingsWithSecurity>({
    queryKey: ['settings'], queryFn: () => settings.get(), enabled: enabled && native,
  });
  const td = today();
  // fetched without hidden entries: hidden ones are never shown or counted on the alarm
  const dayQ = useQuery<Transaction[]>({
    queryKey: ['transactions', 'day', td],
    queryFn: () => transactions.list({ from: td, to: td }),
    enabled: enabled && native,
  });
  useEffect(() => {
    if (dayQ.data) void alarm.setDaySummary(daySummary(td, dayQ.data));
  }, [dayQ.data, td]);

  const sRef = useRef(s);
  sRef.current = s;
  const loaded = !!s;

  useEffect(() => {
    if (!enabled || !native || !loaded) return;
    let busy = false;
    const run = async () => {
      const cur = sRef.current;
      if (!cur || busy) return;
      busy = true;
      try {
        await alarm.configure(configFrom(cur.reminder));
        const st = await alarm.getState();
        if (st) {
          const { toServer, toPhone } = mergeDays(cur.days ?? {}, st.days, today());
          for (const [d, k] of Object.entries(toPhone)) await alarm.confirmDay(d, k);
          if (Object.keys(toServer).length > 0) {
            await settings.updateDays(toServer).catch(() => undefined);
            void qc.invalidateQueries({ queryKey: ['settings'] });
            void qc.invalidateQueries({ queryKey: ['pending-days'] });
            void qc.invalidateQueries({ queryKey: ['plan'] });   // HIS-87 warning
          }
        }
        const a = await alarm.takeAction();
        if (a?.action) {
          const back = a.date && a.date < today() ? a.date : undefined;
          useUIStore.getState().setSheet({
            type: 'add-transaction',
            data: { defaultType: a.action === 'add-income' ? 'income' : 'expense', defaultDate: back },
          });
        }
        void qc.invalidateQueries({ queryKey: ['transactions', 'day'] });
      } finally {
        busy = false;
      }
    };
    void run();
    const h = CapApp.addListener('appStateChange', ({ isActive }) => { if (isActive) void run(); });
    return () => { void h.then((x) => x.remove()); };
  }, [enabled, native, loaded, qc]);
}
