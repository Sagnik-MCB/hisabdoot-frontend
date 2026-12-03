import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { reports } from '../../lib/api';
import { fmt, dLabel, today, isoDate } from '../../lib/format';
import type { ReportData } from '../../types';
import BarChart from '../../components/charts/BarChart';
import DonutChart from '../../components/charts/DonutChart';
import LineChart from '../../components/charts/LineChart';
import HBarChart from '../../components/charts/HBarChart';
import ReportOptionsSheet from './ReportOptionsSheet';
import { hasValues, reportCharts, savingsRate, type ReportWire } from './aggregate';
import WhatsAppSheet from './WhatsAppSheet';

// ─── Period types ─────────────────────────────────────────────────────────

type PeriodKind = 'day' | 'week' | 'month' | 'fy' | 'custom';

interface PeriodState {
  kind: PeriodKind;
  date: string;
  from: string;
  to: string;
}

function getPeriodDates(kind: PeriodKind, date: string): { from: string; to: string } {
  const d = new Date(date + 'T00:00:00');
  if (kind === 'day') {
    return { from: date, to: date };
  }
  if (kind === 'week') {
    const day = d.getDay();
    const mon = new Date(d);
    mon.setDate(d.getDate() - day + (day === 0 ? -6 : 1));
    const sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    return {
      from: isoDate(mon),
      to: isoDate(sun),
    };
  }
  if (kind === 'month') {
    const y = d.getFullYear();
    const m = d.getMonth();
    const start = isoDate(new Date(y, m, 1));
    const end = isoDate(new Date(y, m + 1, 0));
    return { from: start, to: end };
  }
  if (kind === 'fy') {
    const y = d.getFullYear();
    const m = d.getMonth();
    const fyStart = m >= 3 ? y : y - 1;
    return {
      from: `${fyStart}-04-01`,
      to: `${fyStart + 1}-03-31`,
    };
  }
  return { from: date, to: date };
}

function getPeriodLabel(state: PeriodState): string {
  const { kind, from, to } = state;
  if (kind === 'day') return dLabel(from);
  if (kind === 'week') return `${dLabel(from)} – ${dLabel(to)}`;
  if (kind === 'month') {
    const d = new Date(from + 'T00:00:00');
    return d.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
  }
  if (kind === 'fy') {
    const y1 = from.slice(0, 4);
    const y2 = to.slice(2, 4);
    return `FY ${y1}–${y2}`;
  }
  return `${dLabel(from)} – ${dLabel(to)}`;
}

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

// ─── Reports screen ──────────────────────────────────────────────────────

export default function Reports() {
  const todayStr = today();
  const [period, setPeriod] = useState<PeriodState>(() => {
    const dates = getPeriodDates('month', todayStr);
    return { kind: 'month', date: todayStr, ...dates };
  });
  const [waOpen, setWaOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);

  const periodLabel = getPeriodLabel(period);

  // Custom ranges may be entered backwards; the server swaps them too.
  const [qFrom, qTo] = period.from <= period.to ? [period.from, period.to] : [period.to, period.from];

  const { data, isLoading, isError } = useQuery<ReportData>({
    queryKey: ['reports', qFrom, qTo],
    queryFn: () => reports.getData({ period: 'custom', from: qFrom, to: qTo }),
    enabled: Boolean(qFrom && qTo),
  });

  function handleKindChange(kind: PeriodKind) {
    if (kind === 'custom') {
      setPeriod((p) => ({ ...p, kind: 'custom' }));
      return;
    }
    const dates = getPeriodDates(kind, todayStr);
    setPeriod({ kind, date: todayStr, ...dates });
  }

  function handleDateChange(val: string) {
    const dates = getPeriodDates(period.kind, val);
    setPeriod((p) => ({ ...p, date: val, ...dates }));
  }

  // Every figure below comes from the server's /reports/data response for this
  // period (hidden entries already left out by the server). No sample data.
  const wire = data as (ReportData & ReportWire) | undefined;
  const totalIncome = wire?.total_income_paise ?? 0;
  const totalExpense = wire?.total_expense_paise ?? 0;
  const balance = totalIncome - totalExpense;
  const rate = savingsRate(totalIncome, totalExpense, wire?.rate);
  // Like the shared report: with hidden entries left out, balance and savings
  // rate would be misleading, so they are not shown.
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
          <div className="span2"><b>{periodLabel}</b></div>
        </div>

        {/* Action buttons */}
        <button className="btn wide wa" onClick={() => setWaOpen(true)}>Share on WhatsApp</button>
        <div className="acts center">
          <button className="btn sm ghost" onClick={() => setOptionsOpen(true)}>Report options and preview</button>
          <button className="btn sm ghost" onClick={() => {}}>Contacts</button>
        </div>

        {/* Loading / error */}
        {isLoading && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '32px 0' }}>
            <div style={{ width: 24, height: 24, border: '2px solid var(--brand)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
          </div>
        )}

        {isError && (
          <div className="banner" style={{ borderLeftColor: 'var(--amber)' }}>
            <p>Could not load report data. Check your connection and try again.</p>
          </div>
        )}

        {data && (
          <>
            {/* Summary cards */}
            <div className="duo">
              <StatCard label="Income" value={fmt(totalIncome)} cls="pos" />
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
                    />
                  ) : <Empty />}
                </ChartCard>

                <ChartCard title="Category share">
                  {hasValues(charts.cats) ? (
                    <DonutChart rows={charts.cats} label="Expenses by category" />
                  ) : <Empty text="No expenses in this period." />}
                </ChartCard>

                <ChartCard title="Daily spending">
                  {hasValues(charts.daily) ? (
                    <BarChart
                      rows={charts.daily}
                      seriesColors={['#086B55']}
                      label={/^\d+$/.test(charts.daily[0]?.k ?? '') ? 'Spend per day' : 'Spend per month'}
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
                    />
                  ) : <Empty text="No expenses in the last 7 months." />}
                </ChartCard>

                <ChartCard title="Account split">
                  {hasValues(charts.accts) ? (
                    <HBarChart
                      rows={charts.accts}
                      label="Spending by account"
                      seriesColors={['#086B55', '#B9F0D8']}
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
              </>
            )}
          </>
        )}
      </div>

      <WhatsAppSheet open={waOpen} onClose={() => setWaOpen(false)} />
      <ReportOptionsSheet
        open={optionsOpen}
        onClose={() => setOptionsOpen(false)}
        periodLabel={periodLabel}
      />
    </>
  );
}
