import type { ReminderSettings, Transaction } from '../types';
import type { AlarmConfig, DayState } from './alarm';
import { addDays } from './format';

/** Sprint 6 rules shared with plugins/hisab-alarm/.../Schedule.java (keep them in step). */
export const MIN_REMINDERS = 10;
export const MAX_REMINDERS = 30;
export const VIBRATE_LAST = 3;

/** "HH:MM" plus minutes; a time past midnight wraps (it still belongs to the same day). */
export function addMinutes(hm: string, mins: number): string {
  if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(hm ?? '')) return hm ?? '';
  const [h, m] = hm.split(':').map(Number);
  const total = (((h * 60 + m + mins) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function to12(hm: string): string {
  if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(hm ?? '')) return hm ?? '';
  const [hStr, mStr] = hm.split(':');
  const h = parseInt(hStr, 10);
  return `${h % 12 || 12}:${mStr} ${h >= 12 ? 'PM' : 'AM'}`;
}

/** HIS-51/52: the day's reminder times (count is never below 10). */
export function reminderTimes(start: string, gap: number, count: number, shift = 0): string[] {
  const n = Math.max(MIN_REMINDERS, count);
  return Array.from({ length: n }, (_, i) => addMinutes(start, shift + i * gap));
}

/** HIS-50: the last three also vibrate. */
export const vibrates = (i: number, count: number) => i >= Math.max(MIN_REMINDERS, count) - VIBRATE_LAST;

export const clampCount = (n: number) => Math.min(MAX_REMINDERS, Math.max(MIN_REMINDERS, Math.round(n) || MIN_REMINDERS));
export const clampGap = (n: number) => Math.min(60, Math.max(5, Math.round(n) || 15));

/**
 * HIS-56: what the alarm shows. Pass the day's list fetched without hidden entries; any
 * hidden entry that still slips in is left out (hidden counts nowhere). Transfers count as
 * entries but are neither income nor spending.
 * 1 Jan 2027: Home passes `withShown` so the hidden entries the user is showing count too
 * (the list only has them while they are shown). The alarm never does.
 */
export function daySummary(date: string, txs: Transaction[], withShown = false) {
  const visible = txs.filter((t) => (withShown || !t.is_hidden) && t.date === date);
  let income = 0;
  let expense = 0;
  for (const t of visible) {
    if (t.type === 'income') income += t.amount_paise;
    else if (t.type === 'expense') expense += t.amount_paise;
  }
  return { date, count: visible.length, income, expense };
}

/** How far back the phone looks for days to remind about (Schedule.LOOKBACK_DAYS). */
export const PHONE_LOOKBACK_DAYS = 31;

/**
 * Merge the phone's day states with the server's. A day confirmed anywhere stays confirmed:
 * returns what to send to the server and which days to confirm on the phone.
 * 2 Jan 2027: a day confirmed on the server is confirmed on the phone even when the phone has
 * no state for it yet (it reports only days with a state, so today had none before 9 PM, and
 * a reinstalled app has none at all). Before, "Done for today" showed as done while that
 * day's reminders still rang. Only days the phone can still remind about (the last 31 up to
 * `today`) are sent.
 */
export function mergeDays(server: Record<string, string>, phone: Record<string, DayState>, today: string) {
  const confirmed = (v?: string) => v === 'done' || v === 'none';
  const toServer: Record<string, DayState> = {};
  const toPhone: Record<string, 'done' | 'none'> = {};
  const oldest = addDays(today, -PHONE_LOOKBACK_DAYS);
  for (const [d, v] of Object.entries(phone)) {
    if (confirmed(server[d])) continue;
    if (server[d] !== v) toServer[d] = v;
  }
  for (const [d, v] of Object.entries(server)) {
    if (confirmed(v) && !confirmed(phone[d]) && d <= today && d >= oldest) toPhone[d] = v as 'done' | 'none';
  }
  return { toServer, toPhone };
}

/** The saved settings in the shape the phone plugin takes. */
export const configFrom = (r: ReminderSettings): AlarmConfig => ({
  count: clampCount(r.count), start: r.start, gap: r.gap, morning: r.morning, tone: r.tone, toneName: r.tone_name,
});
