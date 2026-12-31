/**
 * Report chart aggregation (BRD RP-04).
 *
 * The server's `/reports/data` response already carries every chart series
 * (ive, daily, trend, cats, accts, budget) for the requested period with the
 * hidden-entry rules applied. `reports.getData` spreads the raw response onto
 * its result, so those fields are read here. When a series is missing from the
 * response, the period series are computed from the real transactions that the
 * same response returned — never from sample or random numbers.
 */
import type { Transaction, ReportData, ReportSeriesRow } from '../../types';
import { MON, addDays, mkOf, addMonth } from '../../lib/format';

export interface Row {
  k: string;
  v: number[];
  c?: string;
  m?: number;
  /** HIS-93: category / account id and the dates a tap opens */
  id?: string;
  a?: string;
  b?: string;
}

type WireRow = ReportSeriesRow;

/**
 * Raw `/reports/data` fields used for charts. These are now typed on `ReportData`
 * itself (`reports.getData` passes them through), so this is just a subset of it.
 * Note `ReportData.expense_trend` (formerly `by_month`) is the summed server `trend`.
 */
export type ReportWire = Partial<Pick<ReportData,
  'from' | 'to' | 'total_income_paise' | 'total_expense_paise' | 'rate' | 'omitted'
  | 'ive' | 'daily' | 'trend' | 'cats' | 'accts' | 'budget' | 'items'>> & {
  top_transactions?: Transaction[] | null;
};

export interface ReportCharts {
  ive: Row[];
  daily: Row[];
  trend: Row[];
  cats: Row[];
  accts: Row[];
  budget: Row[];
  /** 31 Dec 2026: spending per estimate */
  items: Row[];
}

/** Normalise server chart rows (null c/m → undefined, non-numbers → 0). */
export function normRows(rows: WireRow[] | null | undefined): Row[] {
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => {
    const out: Row = { k: String(r.k), v: (r.v ?? []).map((n) => (Number.isFinite(n) ? n : 0)) };
    if (r.c) out.c = r.c;
    if (typeof r.m === 'number') out.m = r.m;
    if (r.id) out.id = r.id;
    if (r.a) out.a = r.a;
    if (r.b) out.b = r.b;
    return out;
  });
}

/** True when at least one bar/point/marker in the series is non-zero. */
export function hasValues(rows: Row[]): boolean {
  return rows.some((r) => r.v.some((n) => n !== 0) || (r.m ?? 0) > 0);
}

function spanDays(from: string, to: string): number {
  const [y1, m1, d1] = from.split('-').map(Number);
  const [y2, m2, d2] = to.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000) + 1;
}

function groupDesc(txs: Transaction[], key: (t: Transaction) => string): Row[] {
  const sums = new Map<string, number>();
  for (const t of txs) sums.set(key(t), (sums.get(key(t)) ?? 0) + t.amount_paise);
  return [...sums.entries()].map(([k, n]) => ({ k, v: [n] })).sort((a, b) => b.v[0] - a.v[0]);
}

/**
 * Period series computed from real transactions — mirrors the server's
 * build_report_data: up to 45 days → one bucket per day (until today),
 * longer → one bucket per month. Transfers are ignored.
 */
export function seriesFromTransactions(
  txs: Transaction[],
  from: string,
  to: string,
  todayStr: string,
): Pick<ReportCharts, 'ive' | 'daily' | 'cats' | 'accts'> {
  if (from > to) [from, to] = [to, from];
  const inRange = txs.filter((t) => t.date >= from && t.date <= to);
  const inc = inRange.filter((t) => t.type === 'income');
  const exp = inRange.filter((t) => t.type === 'expense');
  const sum = (list: Transaction[], pred: (t: Transaction) => boolean) =>
    list.reduce((s, t) => (pred(t) ? s + t.amount_paise : s), 0);

  const ive: Row[] = [];
  const daily: Row[] = [];
  if (spanDays(from, to) <= 45) {
    for (let d = from; d <= to && d <= todayStr; d = addDays(d, 1)) {
      const k = String(Number(d.slice(8, 10)));
      const e = sum(exp, (t) => t.date === d);
      ive.push({ k, v: [sum(inc, (t) => t.date === d), e] });
      daily.push({ k, v: [e] });
    }
  } else {
    for (let mk = mkOf(from); mk <= mkOf(to); mk = addMonth(mk, 1)) {
      const k = MON[Number(mk.slice(5, 7)) - 1];
      const e = sum(exp, (t) => mkOf(t.date) === mk);
      ive.push({ k, v: [sum(inc, (t) => mkOf(t.date) === mk), e] });
      daily.push({ k, v: [e] });
    }
  }

  return {
    ive,
    daily,
    cats: groupDesc(exp, (t) => t.category_name ?? 'Other'),
    accts: groupDesc(exp, (t) => t.account_name || '—'),
  };
}

/**
 * All report charts for one period. Server series win; missing period series
 * fall back to the response's transactions. Trend (7 months) and budget
 * (plan estimates) cannot be derived from period transactions, so they are
 * empty when the server omits them.
 */
export function reportCharts(data: ReportWire | null | undefined, from: string, to: string, todayStr: string): ReportCharts {
  if (!data) return { ive: [], daily: [], trend: [], cats: [], accts: [], budget: [], items: [] };
  const needLocal = !Array.isArray(data.ive) || !Array.isArray(data.daily) || !Array.isArray(data.cats) || !Array.isArray(data.accts);
  const local = needLocal ? seriesFromTransactions(data.top_transactions ?? [], from, to, todayStr) : null;
  return {
    ive: Array.isArray(data.ive) ? normRows(data.ive) : local!.ive,
    daily: Array.isArray(data.daily) ? normRows(data.daily) : local!.daily,
    cats: Array.isArray(data.cats) ? normRows(data.cats) : local!.cats,
    accts: Array.isArray(data.accts) ? normRows(data.accts) : local!.accts,
    trend: normRows(data.trend),
    budget: normRows(data.budget),
    items: normRows(data.items),
  };
}

/** Savings rate in whole percent (half-up, like the server), or null without income. */
export function savingsRate(income: number, expense: number, serverRate?: number | null): number | null {
  if (typeof serverRate === 'number') return serverRate;
  if (income <= 0) return null;
  const x = ((income - expense) * 100) / income;
  return x >= 0 ? Math.floor(x + 0.5) : -Math.floor(-x + 0.5);
}

/**
 * HIS-93 (RP-05): the Entries filters that list the entries behind one chart part.
 * `kind` limits the entries to the chart's own type (expense charts open expenses).
 */
export function drillFilters(row: Row, opts: { from: string; to: string; type?: 'expense' | 'income'; by?: 'category' | 'account' | 'item' },
  reportFilters: { cat?: string; acc?: string; tag?: string; item?: string } = {}): Record<string, string> {
  const f: Record<string, string> = { from: row.a ?? opts.from, to: row.b ?? opts.to };
  if (opts.type) f.type = opts.type;
  // the report's own filters stay on, so the list adds up to the figure that was tapped
  if (reportFilters.cat) f.category_id = reportFilters.cat;
  if (reportFilters.acc) f.account_id = reportFilters.acc;
  if (reportFilters.tag) f.tag = reportFilters.tag;
  if (reportFilters.item) f.item = reportFilters.item;
  if (opts.by === 'category' && row.id) f.category_id = row.id;
  if (opts.by === 'account' && row.id) f.account_id = row.id;
  if (opts.by === 'item' && row.id) f.item = row.id;
  return f;
}

/** 31 Dec 2026: All spends, 10 to a page (the shared file uses the same size). */
export const SPENDS_PER_PAGE = 10;
export function pageSlice<T>(list: T[], page: number, per = SPENDS_PER_PAGE): { rows: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(list.length / per));
  const p = Math.min(Math.max(0, Math.floor(page) || 0), pages - 1);
  return { rows: list.slice(p * per, (p + 1) * per), page: p, pages };
}
