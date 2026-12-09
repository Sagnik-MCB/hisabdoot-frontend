/**
 * Formatting utilities for HisabDoot
 * All monetary values are stored as paise (integer, 100 paise = ₹1)
 */

export const MON: string[] = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/** Indian digit grouping for a non-negative integer: 12345678 → "1,23,45,678" */
function groupIN(n: number): string {
  const str = Math.trunc(n).toString();
  if (str.length <= 3) return str;
  const last3 = str.slice(-3);
  const rest = str.slice(0, -3);
  return rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3;
}

/**
 * Format paise as Indian rupee string. Paise are shown only when non-zero.
 * e.g. 10000000 → ₹1,00,000 ; 10000050 → ₹1,00,000.50
 * @param paise  integer paise value (can be negative; non-integers are rounded)
 * @param sign   if true, prefix positive values with +
 */
export function fmt(paise: number, sign = false): string {
  const p = Math.round(Number.isFinite(paise) ? paise : 0);
  const abs = Math.abs(p);
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  const amount = `₹${groupIN(rupees)}${rem ? '.' + rem.toString().padStart(2, '0') : ''}`;
  if (p < 0) return `−${amount}`;
  if (sign && p > 0) return `+${amount}`;
  return amount;
}

/**
 * Short form for chart axis ticks only: ₹950, ₹10k, ₹2.5L, ₹1.2Cr
 */
export function short(paise: number): string {
  const p = Number.isFinite(paise) ? paise : 0;
  const rupees = Math.abs(p) / 100;
  const trim = (v: number, d: number) => String(+v.toFixed(d));

  let result: string;
  if (rupees >= 1_00_00_000) result = `₹${trim(rupees / 1_00_00_000, 2)}Cr`;
  else if (rupees >= 1_00_000) result = `₹${trim(rupees / 1_00_000, 2)}L`;
  else if (rupees >= 1_000) result = `₹${trim(rupees / 1_000, 1)}k`;
  else result = `₹${Math.round(rupees)}`;

  return p < 0 && result !== '₹0' ? `−${result}` : result;
}

/**
 * Zero-pad a number to 2 digits.
 */
// Break testing 09 Dec 2026: a bad date or time from old data showed "NaN undefined".
// Helpers now give back what they got when it is not a real date / time.
const okDate = (d: Date) => !Number.isNaN(d.getTime());
const MK_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const HM_RE = /^([01]?\d|2[0-3]):[0-5]\d$/;

export function pad(n: number): string {
  return n.toString().padStart(2, '0');
}

/**
 * "5 Nov" from an ISO date string "2026-11-05"
 */
export function dLabel(date: string): string {
  const d = new Date(date + 'T00:00:00');
  if (!okDate(d)) return date ?? '';
  return `${d.getDate()} ${MON[d.getMonth()]}`;
}

/**
 * "5 Nov 2026" from an ISO date string "2026-11-05"
 */
export function dFull(date: string): string {
  const d = new Date(date + 'T00:00:00');
  if (!okDate(d)) return date ?? '';
  return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * "Nov 2026" from a month-key "2026-11"
 */
export function mLabel(mk: string): string {
  if (!MK_RE.test(mk ?? '')) return mk ?? '';
  const [year, mon] = mk.split('-').map(Number);
  return `${MON[mon - 1]} ${year}`;
}

/**
 * Returns "2026-11" from an ISO date string "2026-11-05"
 */
export function mkOf(date: string): string {
  return date.slice(0, 7);
}

/**
 * Returns the number of days in a month given "2026-11"
 */
export function daysIn(mk: string): number {
  if (!MK_RE.test(mk ?? '')) return 30;
  const [year, mon] = mk.split('-').map(Number);
  return new Date(year, mon, 0).getDate();
}

/**
 * Add n days to an ISO date string, returns ISO date string.
 */
export function addDays(d: string, n: number): string {
  const [y, m, day] = (d ?? '').split('-').map(Number);
  const out = new Date(y, m - 1, day + n);
  return okDate(out) ? isoDate(out) : d ?? '';
}

/**
 * Local calendar date of a Date object as "YYYY-MM-DD" (never UTC).
 */
export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Add n months to a month-key "2026-11", returns month-key.
 */
export function addMonth(mk: string, n: number): string {
  if (!MK_RE.test(mk ?? '')) return mk ?? '';
  const [year, mon] = mk.split('-').map(Number);
  const d = new Date(year, mon - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

/**
 * Returns today's ISO date string "2026-12-01"
 */
export function today(now: Date = new Date()): string {
  return isoDate(now);
}

/**
 * Convert "HH:MM" to 12-hour format "9:30 PM"
 */
export function t12(hm: string): string {
  if (!HM_RE.test(hm ?? '')) return hm ?? '';
  const [hStr, mStr] = hm.split(':');
  let h = parseInt(hStr, 10);
  const m = mStr ?? '00';
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${m} ${suffix}`;
}
