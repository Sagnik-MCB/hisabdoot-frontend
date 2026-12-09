import { dFull, dLabel, isoDate, mLabel } from './format';

/** Sprint 7 (HIS-62): report periods. Labels match the server's (app/services/report.py _range). */
export type PeriodKind = 'day' | 'week' | 'month' | 'fy' | 'custom';

export interface PeriodState {
  kind: PeriodKind;
  date: string;
  from: string;
  to: string;
}

const at = (s: string) => new Date(s + 'T00:00:00');

/** From/to for a period containing `date`. Decision 06 Dec 2026: weeks run Sunday to Saturday. */
export function periodDates(kind: PeriodKind, date: string): { from: string; to: string } {
  let d = at(date);
  if (Number.isNaN(d.getTime())) { d = new Date(); date = isoDate(d); }   // break testing 09 Dec 2026
  if (kind === 'week') {
    const sun = new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay());
    const sat = new Date(sun.getFullYear(), sun.getMonth(), sun.getDate() + 6);
    return { from: isoDate(sun), to: isoDate(sat) };
  }
  if (kind === 'month') {
    return { from: isoDate(new Date(d.getFullYear(), d.getMonth(), 1)), to: isoDate(new Date(d.getFullYear(), d.getMonth() + 1, 0)) };
  }
  if (kind === 'fy') {
    const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;   // April to March
    return { from: `${y}-04-01`, to: `${y + 1}-03-31` };
  }
  return { from: date, to: date };
}

/** Custom ranges may be entered backwards; the server swaps them too. */
export function ordered(p: PeriodState): [string, string] {
  return p.from <= p.to ? [p.from, p.to] : [p.to, p.from];
}

export function periodLabel(p: PeriodState): string {
  const [from, to] = ordered(p);
  if (p.kind === 'day') return dFull(from);
  if (p.kind === 'week') return `${dLabel(from)} – ${dFull(to)}`;
  if (p.kind === 'month') return mLabel(from.slice(0, 7));
  if (p.kind === 'fy') return `FY ${from.slice(0, 4)}–${to.slice(2, 4)}`;
  return `${dFull(from)} to ${dFull(to)}`;
}

/** The body the server expects for /reports/data and /reports/html. */
export function periodBody(p: PeriodState) {
  const [from_date, to_date] = ordered(p);
  return p.kind === 'custom' ? { kind: p.kind, from_date, to_date } : { kind: p.kind, date: p.date, from_date, to_date };
}

/** "HisabDoot_6_Dec_12_Dec_2026.html": the same name the server gives in Content-Disposition. */
export function reportFileName(label: string): string {
  const core = label.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80);
  return `HisabDoot_${core || 'report'}.html`;
}
