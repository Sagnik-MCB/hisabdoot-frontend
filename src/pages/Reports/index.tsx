import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ApiError, accounts, categories, plans, reports, transactions } from '../../lib/api';
import { entryErrorMessage } from '../../lib/entryErrors';
import { dFull, fmt, mkOf, addMonth, today } from '../../lib/format';
import { ordered, periodDates, periodLabel, type PeriodKind, type PeriodState } from '../../lib/reportPeriod';
import { useUIStore, hiddenOnScreen } from '../../store';
import type { Account, Category, MonthlyPlan, ReportData } from '../../types';
import BarChart from '../../components/charts/BarChart';
import DonutChart from '../../components/charts/DonutChart';
import LineChart from '../../components/charts/LineChart';
import HBarChart from '../../components/charts/HBarChart';
import ReportOptionsSheet from './ReportOptionsSheet';
import { drillFilters, hasValues, pageSlice, reportCharts, savingsRate, type ReportWire, type Row } from './aggregate';
import CalendarGrid from './CalendarGrid';
import WhatsAppSheet from './WhatsAppSheet';

// ─── Stat card ───────────────────────────────────────────────────────────

function StatCard({
  label,
  value,
  cls,
  note,
}: {
  label: string;
  value: string;
  cls?: string;
  note?: string;
}) {
  return (
    <div className="card">
      <small>{label}</small>
      <strong className={cls ?? ''}>{value}</strong>
      {note && <small>{note}</small>}
    </div>
  );
}

// ─── Chart card ──────────────────────────────────────────────────────────

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card">
      <h3>{title}</h3>
      {children}
    </div>
  );
}

function Empty({ text = 'No entries in this period.' }: { text?: string }) {
  return <p className="muted" style={{ fontSize: 12, padding: '0 4px' }}>{text}</p>;
}

// ─── Period segmented control ────────────────────────────────────────────

const PERIOD_OPTS: { id: PeriodKind; label: string }[] = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'fy', label: 'Fin. year' },
  { id: 'custom', label: 'Custom' },
];

// ─── HIS-108: calendar, top spends, last year, unusual spending ──────────

/** 31 Dec 2026: every expense of the period, largest first, 10 to a page (was Top spends). */
function AllSpends({ data, onRange }: { data: ReportData; onRange: (a: string, b: string, catId?: string | null) => void }) {
  const list = data.top ?? [];
  const [page, setPage] = useState(0);
  // a new period or filter starts on page 1
  const sig = `${data.from}|${data.to}|${data.filter_label ?? ''}|${list.length}`;
  const [seen, setSeen] = useState(sig);
  if (seen !== sig) { setSeen(sig); setPage(0); }
  const pg = pageSlice(list, page);
  return (
    <ChartCard title="All spends">
      {list.length ? (
        <>
          <p className="muted" style={{ fontSize: 12, margin: '0 0 6px' }}>{list.length} expense{list.length === 1 ? '' : 's'}, largest first.</p>
          <div className="list">
            {pg.rows.map((t) => (
              <button key={t.id} type="button" className="row" onClick={() => onRange(t.date, t.date, t.cat_id)}>
                <span className="mid"><b>{t.cat}</b><small>{dFull(t.date)}{t.item ? ` · ${t.item}` : ''}{t.note ? ` · ${t.note}` : ''}</small></span>
                <b>{fmt(t.amt)}</b>
              </button>
            ))}
          </div>
          {pg.pages > 1 && (
            <div className="pager" role="navigation" aria-label="All spends pages">
              <button type="button" className="btn sm ghost" disabled={pg.page === 0} onClick={() => setPage(pg.page - 1)}>‹ Prev</button>
              <span>Page {pg.page + 1} of {pg.pages}</span>
              <button type="button" className="btn sm ghost" disabled={pg.page >= pg.pages - 1} onClick={() => setPage(pg.page + 1)}>Next ›</button>
            </div>
          )}
        </>
      ) : <Empty text="No expenses in this period." />}
    </ChartCard>
  );
}

function Extras({ data, from, to, onRange }: {
  data: ReportData;
  from: string;
  to: string;
  onRange: (a: string, b: string, catId?: string | null) => void;
}) {
  const days = Object.fromEntries((data.calendar ?? []).map((r) => [r.d, r.v]));
  const months: string[] = [];
  for (let mk = mkOf(from); mk <= mkOf(to) && months.length < 3; mk = addMonth(mk, 1)) months.push(mk);
  const y = data.yoy;
  const pct = (now: number, prev: number) => (prev ? `${now >= prev ? '+' : '−'}${Math.round((Math.abs(now - prev) * 100) / prev)}%` : '');
  return (
    <>
      <ChartCard title="Calendar">
        {months.length <= 2
          ? months.map((mk) => <CalendarGrid key={mk} mk={mk} days={days} onDay={(d) => onRange(d, d)} />)
          : <Empty text="Choose a month or a shorter range to see the calendar." />}
      </ChartCard>

      <AllSpends data={data} onRange={onRange} />

      <ChartCard title="Compared with last year">
        {y && (y.exp || y.inc) ? (
          <>
            <p className="muted" style={{ fontSize: 12 }}>{dFull(y.from_date)} to {dFull(y.to_date)}</p>
            <div className="list">
              <div className="row" style={{ pointerEvents: 'none' }}>
                <span className="mid"><b>Expense</b><small>Last year {fmt(y.exp)}</small></span>
                <b>{fmt(data.total_expense_paise)} <small>{pct(data.total_expense_paise, y.exp)}</small></b>
              </div>
              <div className="row" style={{ pointerEvents: 'none' }}>
                <span className="mid"><b>Income</b><small>Last year {fmt(y.inc)}</small></span>
                <b>{fmt(data.total_income_paise)} <small>{pct(data.total_income_paise, y.inc)}</small></b>
              </div>
              {y.cats.map((c) => (
                <div key={c.id ?? c.k} className="row" style={{ pointerEvents: 'none' }}>
                  <span className="mid"><b>{c.k}</b><small>Last year {fmt(c.prev)}</small></span>
                  <b>{fmt(c.now)} <small>{pct(c.now, c.prev)}</small></b>
                </div>
              ))}
            </div>
          </>
        ) : <Empty text="Nothing recorded in the same period last year." />}
      </ChartCard>

      <ChartCard title="Unusual spending">
        {(data.unusual ?? []).length ? (
          <div className="list">
            {(data.unusual ?? []).map((u, i) => (
              <button key={i} type="button" className="row" onClick={() => onRange(u.a, u.b, u.id)}>
                <span className="mid">
                  <b>{u.k}</b>
                  <small>{u.kind === 'category'
                    ? `Well above the last 3 months: ${fmt(u.now)} against about ${fmt(u.avg)}`
                    : `One large entry on ${dFull(u.a)}: ${fmt(u.now)}, usually about ${fmt(u.avg)}`}</small>
                </span>
                <span className="chip">Check</span>
              </button>
            ))}
          </div>
        ) : <Empty text="No unusual spending." />}
        <p className="muted" style={{ fontSize: 11 }}>Unusual: a category at 1.5 times its 3-month average and ₹500 more, or one entry 3 times the usual.</p>
      </ChartCard>
    </>
  );
}

// ─── Reports screen ──────────────────────────────────────────────────────

export default function Reports() {
  const todayStr = today();
  const [period, setPeriod] = useState<PeriodState>(() => {
    const dates = periodDates('month', todayStr);
    return { kind: 'month', date: todayStr, ...dates };
  });
  const [waOpen, setWaOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);

  const label = periodLabel(period);
  const { setTab, setSub, setReportIncHidden, reportFilters, setReportFilters, reportOptions, drillToEntries } = useUIStore();
  const incHidden = useUIStore((s) => s.reportIncHidden && hiddenOnScreen(s));
  // HD-07: hidden data is included only for the report being looked at; leaving Reports drops it.
  useEffect(() => () => setReportIncHidden(false), [setReportIncHidden]);

  // Custom ranges may be entered backwards; the server swaps them too.
  const [qFrom, qTo] = ordered(period);

  const { data, isLoading, isError, error } = useQuery<ReportData>({
    queryKey: ['reports', period.kind, qFrom, qTo, incHidden, reportFilters],
    queryFn: () => reports.getData(period),
    enabled: Boolean(qFrom && qTo),
  });

  // HIS-94: lists for the filter row
  // Income card = the money in hand on the Plan screen for the report's month
  const planMk = mkOf(period.to || period.date);
  const planQ = useQuery<MonthlyPlan | null>({
    queryKey: ['plan', planMk],
    queryFn: async () => { try { return await plans.get(planMk); } catch { return null; } },
  });
  const planMoney = planQ.data ? planQ.data.income_paise : null;
  const catsQ = useQuery<Category[]>({ queryKey: ['categories'], queryFn: () => categories.list(), staleTime: 5 * 60_000 });
  const accsQ = useQuery<Account[]>({ queryKey: ['accounts'], queryFn: () => accounts.list(), staleTime: 5 * 60_000 });
  const tagsQ = useQuery<string[]>({ queryKey: ['tags'], queryFn: () => transactions.tags(), staleTime: 60_000 });
  const filtered = !!(reportFilters.cat || reportFilters.acc || reportFilters.tag || reportFilters.item);
  const setF = (k: 'cat' | 'acc' | 'tag' | 'item', v: string) => setReportFilters({ ...reportFilters, [k]: v || undefined });
  // 31 Dec 2026: the period's estimates (one name = one estimate across months); the chosen
  // one stays listed while a new period loads
  const estOpts = data?.estimates ?? [];
  const estChoices = reportFilters.item && !estOpts.some((e) => e.id === reportFilters.item)
    ? [...estOpts, { k: 'Chosen estimate', id: reportFilters.item }] : estOpts;

  // HIS-93: tapping a chart part lists its entries
  const drill = (row: Row | undefined, opts: { type?: 'expense' | 'income'; by?: 'category' | 'account' | 'item' }) => {
    if (row) drillToEntries(drillFilters(row, { from: qFrom, to: qTo, ...opts }, reportFilters));
  };

  function handleKindChange(kind: PeriodKind) {
    if (kind === 'custom') {
      setPeriod((p) => ({ ...p, kind: 'custom' }));
      return;
    }
    const dates = periodDates(kind, todayStr);
    setPeriod({ kind, date: todayStr, ...dates });
  }

  function handleDateChange(val: string) {
    const dates = periodDates(period.kind, val);
    setPeriod((p) => ({ ...p, date: val, ...dates }));
  }

  // Every figure below comes from the server's /reports/data response for this
  // period (hidden entries already left out by the server). No sample data.
  const wire = data as (ReportData & ReportWire) | undefined;
  const totalIncome = wire?.total_income_paise ?? 0;
  const totalExpense = wire?.total_expense_paise ?? 0;
  // Income, Balance and Savings rate all use this income (decision 07 Dec 2026)
  // Decision 08 Dec 2026: Income = the plan's money in hand + the income entries of the period
  const shownIncome = (planMoney ?? 0) + totalIncome;
  const balance = shownIncome - totalExpense;
  const rate = planMoney ? savingsRate(shownIncome, totalExpense) : savingsRate(totalIncome, totalExpense, wire?.rate);
  // Decision 06 Dec 2026 (replaces OD-1): hidden counts nowhere, so balance and savings rate are
  // always shown; the server keeps `omitted` false.
  const omitted = wire?.omitted === true;
  const charts = reportCharts(wire, qFrom, qTo, todayStr);
  const hasEntries = hasValues(charts.ive) || hasValues(charts.cats) || totalIncome > 0 || totalExpense > 0;

  return (
    <>
      <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
        {/* Heading */}
        <div className="ph"><h2>Reports</h2></div>

        {/* Period selector */}
        <div className="seg" role="group" aria-label="Period">
          {PERIOD_OPTS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={period.kind === opt.id ? 'on' : ''}
              onClick={() => handleKindChange(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Date card */}
        <div className="card grid2">
          {period.kind === 'custom' ? (
            <>
              <label className="f">
                From
                <input type="date" value={period.from} onChange={(e) => setPeriod((p) => ({ ...p, from: e.target.value }))} />
              </label>
              <label className="f">
                To
                <input type="date" value={period.to} onChange={(e) => setPeriod((p) => ({ ...p, to: e.target.value }))} />
              </label>
            </>
          ) : (
            <label className="f">
              {period.kind === 'month' ? 'Any date in the month' : period.kind === 'fy' ? 'Any date in the year' : 'Date'}
              <input
                type={period.kind === 'month' || period.kind === 'fy' ? 'month' : 'date'}
                value={period.kind === 'month' ? period.from.slice(0, 7) : period.date}
                onChange={(e) => handleDateChange(period.kind === 'month' ? e.target.value + '-01' : e.target.value)}
              />
            </label>
          )}
          <div className="span2"><b>{label}</b>{incHidden && <span className="chip">Includes hidden entries</span>}</div>
        </div>

        {/* HIS-94: filters (they apply to the charts and to the shared file) */}
        <div className="card">
          <div className="grid2">
            <label className="f">Category
              <select value={reportFilters.cat ?? ''} onChange={(e) => setF('cat', e.target.value)}>
                <option value="">All</option>
                {(catsQ.data ?? []).filter((c) => c.type !== 'transfer').map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
            <label className="f">Account
              <select value={reportFilters.acc ?? ''} onChange={(e) => setF('acc', e.target.value)}>
                <option value="">All</option>
                {(accsQ.data ?? []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </label>
            <label className="f">Tag
              <select value={reportFilters.tag ?? ''} onChange={(e) => setF('tag', e.target.value)}>
                <option value="">All</option>
                {(tagsQ.data ?? []).map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <label className="f">Estimate
              <select value={reportFilters.item ?? ''} onChange={(e) => setF('item', e.target.value)}>
                <option value="">All</option>
                {estChoices.map((x) => <option key={x.id} value={x.id}>{x.k}</option>)}
              </select>
            </label>
            {filtered && (
              <button type="button" className="btn sm ghost" onClick={() => setReportFilters({})}>Clear filters</button>
            )}
          </div>
          {filtered && <p className="muted" style={{ fontSize: 12 }}>Filtered: {data?.filter_label || '…'}. Shared reports use this filter too.</p>}
        </div>

        {/* Action buttons */}
        <button className="btn wide wa" onClick={() => setWaOpen(true)}>Share on WhatsApp</button>
        <div className="acts center">
          <button className="btn sm ghost" onClick={() => setOptionsOpen(true)}>Report options and preview</button>
          <button className="btn sm ghost" onClick={() => { setTab('more'); setSub('contacts'); }}>Contacts</button>
        </div>

        {/* Loading / error */}
        {isLoading && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '32px 0' }}>
            <div style={{ width: 24, height: 24, border: '2px solid var(--brand)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
          </div>
        )}

        {isError && (
          <div className="banner" style={{ borderLeftColor: 'var(--amber)' }}>
            <p>{error instanceof ApiError && error.message === 'range_too_long'
              ? entryErrorMessage(error)
              : 'Could not load report data. Check your connection and try again.'}</p>
          </div>
        )}

        {data && (
          <>
            {/* Summary cards */}
            <div className="duo">
              {/* Decision 07 Dec 2026: Income shows the Plan screen's money in hand for the month */}
              <StatCard label="Income" value={fmt(shownIncome)} cls="pos" />
              <StatCard label="Expense" value={fmt(totalExpense)} />
              {!omitted && (
                <>
                  <StatCard label="Balance" value={fmt(balance)} cls={balance < 0 ? 'neg' : ''} />
                  <StatCard
                    label="Savings rate"
                    value={rate === null ? '—' : `${rate}%`}
                    note={rate === null ? 'No income in period' : undefined}
                  />
                </>
              )}
            </div>

            {!hasEntries ? (
              <div className="none">
                <p>No entries in this period.</p>
              </div>
            ) : (
              <>
                <ChartCard title="Income vs expense">
                  {hasValues(charts.ive) ? (
                    <BarChart
                      rows={charts.ive}
                      seriesNames={['Income', 'Expense']}
                      seriesColors={['#086B55', '#E45D50']}
                      onSelect={(i) => drill(charts.ive[i], {})}
                    />
                  ) : <Empty />}
                </ChartCard>

                <ChartCard title="Category share">
                  {hasValues(charts.cats) ? (
                    <DonutChart rows={charts.cats} label="Expenses by category"
                      onSelect={(i) => drill(charts.cats[i], { type: 'expense', by: 'category' })} />
                  ) : <Empty text="No expenses in this period." />}
                </ChartCard>

                {/* 31 Dec 2026: spending by estimate item; a slice opens its entries */}
                <ChartCard title="Estimate share">
                  {hasValues(charts.items) ? (
                    <DonutChart rows={charts.items} label="Expenses by estimate"
                      onSelect={(i) => drill(charts.items[i], { type: 'expense', by: 'item' })} />
                  ) : <Empty text="No expenses in this period." />}
                </ChartCard>

                <ChartCard title="Daily spending">
                  {hasValues(charts.daily) ? (
                    <BarChart
                      rows={charts.daily}
                      seriesColors={['#086B55']}
                      label={/^\d+$/.test(charts.daily[0]?.k ?? '') ? 'Spend per day' : 'Spend per month'}
                      onSelect={(i) => drill(charts.daily[i], { type: 'expense' })}
                    />
                  ) : <Empty text="No expenses in this period." />}
                </ChartCard>

                <ChartCard title="Monthly trend">
                  {hasValues(charts.trend) ? (
                    <LineChart
                      rows={charts.trend}
                      seriesNames={['Expense']}
                      seriesColors={['#086B55']}
                      label="Monthly expense trend (last 7 months)"
                      onSelect={(i) => drill(charts.trend[i], { type: 'expense' })}
                    />
                  ) : <Empty text="No expenses in the last 7 months." />}
                </ChartCard>

                <ChartCard title="Account split">
                  {hasValues(charts.accts) ? (
                    <HBarChart
                      rows={charts.accts}
                      label="Spending by account"
                      seriesColors={['#086B55', '#B9F0D8']}
                      onSelect={(i) => drill(charts.accts[i], { type: 'expense', by: 'account' })}
                    />
                  ) : <Empty text="No expenses in this period." />}
                </ChartCard>

                <ChartCard title="Budget vs actual">
                  {charts.budget.length > 0 ? (
                    <>
                      <HBarChart
                        rows={charts.budget}
                        label="Actual (bar) vs budget (marker)"
                        seriesColors={['#086B55']}
                      />
                      <p style={{ fontSize: 11, color: 'var(--mute)', marginTop: 4 }}>Red marker = budget limit</p>
                    </>
                  ) : <Empty text="No estimate items planned for this period." />}
                </ChartCard>

                <Extras data={data} from={qFrom} to={qTo}
                  onRange={(a, b, catId) => drillToEntries(drillFilters({ k: '', v: [], a, b, id: catId ?? undefined },
                    { from: qFrom, to: qTo, type: 'expense', by: catId ? 'category' : undefined }, reportFilters))} />
                <p className="muted" style={{ fontSize: 11, textAlign: 'center' }}>Tap a bar, slice or day to see its entries.</p>
              </>
            )}
          </>
        )}
      </div>

      <WhatsAppSheet open={waOpen} onClose={() => setWaOpen(false)} period={period} options={reportOptions} />
      <ReportOptionsSheet open={optionsOpen} onClose={() => setOptionsOpen(false)} period={period} />
    </>
  );
}
