/**
 * Formatting utilities for HisabDoot
 * All monetary values are stored as paise (integer, 100 paise = ₹1)
 */

export const MON: string[] = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/**
 * Format paise as Indian rupee string.
 * e.g. 10000000 paise → ₹1,00,000.00
 * @param paise  integer paise value (can be negative)
 * @param sign   if true, prefix positive values with + and negative with −
 */
export function fmt(paise: number, sign = false): string {
  const negative = paise < 0;
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100);
  const paiseRem = abs % 100;

  // Indian number system grouping: last 3 digits, then groups of 2
  const str = rupees.toString();
  let formatted: string;
  if (str.length <= 3) {
    formatted = str;
  } else {
    const last3 = str.slice(-3);
    const rest = str.slice(0, -3);
    const groups: string[] = [];
    let i = rest.length;
    while (i > 0) {
      groups.unshift(rest.slice(Math.max(0, i - 2), i));
      i -= 2;
    }
    formatted = groups.join(',') + ',' + last3;
  }

  const decimal = paiseRem.toString().padStart(2, '0');
  const amount = `₹${formatted}.${decimal}`;

  if (sign) {
    if (negative) return `−${amount}`;
    return `+${amount}`;
  }
  if (negative) return `−${amount}`;
  return amount;
}

/**
 * Format paise rounded to nearest 100 paise (₹1).
 * No decimal places shown.
 */
export function fmtR(paise: number): string {
  const rounded = Math.round(paise / 100) * 100;
  const negative = rounded < 0;
  const abs = Math.abs(rounded);
  const rupees = Math.floor(abs / 100);

  const str = rupees.toString();
  let formatted: string;
  if (str.length <= 3) {
    formatted = str;
  } else {
    const last3 = str.slice(-3);
    const rest = str.slice(0, -3);
    const groups: string[] = [];
    let i = rest.length;
    while (i > 0) {
      groups.unshift(rest.slice(Math.max(0, i - 2), i));
      i -= 2;
    }
    formatted = groups.join(',') + ',' + last3;
  }

  const amount = `₹${formatted}`;
  if (negative) return `−${amount}`;
  return amount;
}

/**
 * Short form: ₹10k, ₹2.5L, ₹1.2Cr
 */
export function short(paise: number): string {
  const negative = paise < 0;
  const abs = Math.abs(paise);
  const rupees = abs / 100;

  let result: string;
  if (rupees >= 1_00_00_000) {
    const val = rupees / 1_00_00_000;
    result = `₹${+val.toFixed(2)}Cr`;
  } else if (rupees >= 1_00_000) {
    const val = rupees / 1_00_000;
    result = `₹${+val.toFixed(1)}L`;
  } else if (rupees >= 1_000) {
    const val = rupees / 1_000;
    result = `₹${+val.toFixed(1)}k`;
  } else {
    result = `₹${Math.round(rupees)}`;
  }

  return negative ? `−${result}` : result;
}

/**
 * Zero-pad a number to 2 digits.
 */
export function pad(n: number): string {
  return n.toString().padStart(2, '0');
}

/**
 * "5 Nov" from an ISO date string "2026-11-05"
 */
export function dLabel(date: string): string {
  const d = new Date(date + 'T00:00:00');
  return `${d.getDate()} ${MON[d.getMonth()]}`;
}

/**
 * "5 Nov 2026" from an ISO date string "2026-11-05"
 */
export function dFull(date: string): string {
  const d = new Date(date + 'T00:00:00');
  return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * "Nov 2026" from a month-key "2026-11"
 */
export function mLabel(mk: string): string {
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
  const [year, mon] = mk.split('-').map(Number);
  return new Date(year, mon, 0).getDate();
}

/**
 * Add n days to an ISO date string, returns ISO date string.
 */
export function addDays(d: string, n: number): string {
  const date = new Date(d + 'T00:00:00');
  date.setDate(date.getDate() + n);
  return date.toISOString().slice(0, 10);
}

/**
 * Add n months to a month-key "2026-11", returns month-key.
 */
export function addMonth(mk: string, n: number): string {
  const [year, mon] = mk.split('-').map(Number);
  const d = new Date(year, mon - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

/**
 * Returns today's ISO date string "2026-12-01"
 */
export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Convert "HH:MM" to 12-hour format "9:30 PM"
 */
export function t12(hm: string): string {
  const [hStr, mStr] = hm.split(':');
  let h = parseInt(hStr, 10);
  const m = mStr ?? '00';
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${m} ${suffix}`;
}
