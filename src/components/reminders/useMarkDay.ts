import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useUIStore } from '../../store';
import { dFull } from '../../lib/format';
import { settings } from '../../lib/api';
import { alarm } from '../../lib/alarm';
import { entryErrorMessage } from '../../lib/entryErrors';

/**
 * Confirms a day, the same as the alarm's "Done for today" / "No transactions today":
 * saved on the server, then on the phone, which stops that day's remaining day-end alarms
 * and its morning reminder (HisabAlarm.confirmDay). Used by Pending days and the
 * Done for today bar (27 Dec 2026).
 */
export function useMarkDay(doneText?: (date: string) => string) {
  const showToast = useUIStore((s) => s.showToast);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ date, kind }: { date: string; kind: 'done' | 'none' }) => {
      await settings.updateDays({ [date]: kind });
      await alarm.confirmDay(date, kind);     // no more reminders for it
    },
    onSuccess: (_d, v) => {
      void qc.invalidateQueries({ queryKey: ['pending-days'] });
      void qc.invalidateQueries({ queryKey: ['settings'] });
      void qc.invalidateQueries({ queryKey: ['plan'] });   // HIS-87: the warning clears
      showToast(v.kind === 'none' ? `${dFull(v.date)}: no transactions`
        : doneText ? doneText(v.date) : `${dFull(v.date)} completed`);
    },
    onError: (e) => showToast(entryErrorMessage(e, 'Could not update the day.')),
  });
}
