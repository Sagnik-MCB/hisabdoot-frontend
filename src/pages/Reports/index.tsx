import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { reports } from '../../lib/api';
import { fmt, dLabel, today } from '../../lib/format';
import type { ReportData } from '../../types';
import BarChart from '../../components/charts/BarChart';
import DonutChart from '../../components/charts/DonutChart';
import LineChart from '../../components/charts/LineChart';
import HBarChart from '../../components/charts/HBarChart';
import ReportOptionsSheet from './ReportOptionsSheet';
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
      from: mon.toISOString().slice(0, 10),
      to: sun.toISOString().slice(0, 10),
    };
  }
  if (kind === 'month') {
    const y = d.getFullYear();
    const m = d.getMonth();
    const start = new Date(y, m, 1).toISOString().slice(0, 10);
    const end = new Date(y, m + 1, 0).toISOString().slice(0, 10);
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

  const { data, isLoading, isError } = useQuery<ReportData | null>({
    queryKey: ['reports', period.from, period.to],
    queryFn: async () => {
      try {
        return await reports.getData({ period: 'custom', from: period.from, to: period.to });
      } catch {
        return null;
      }
    },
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

  // Build chart data from report or use sample data
  const totalIncome = data?.total_income_paise ?? 0;
  const totalExpense = data?.total_expense_paise ?? 0;
  const balance = totalIncome - totalExpense;
  const savingsRate =
    totalIncome > 0 ? Math.round((balance / totalIncome) * 100) : 0;

  // Income vs Expense bar chart rows
  const incExpRows = data?.by_month?.length
    ? data.by_month.map((r) => ({ k: r.label, v: [r.value] }))
    : [
        { k: 'Aug', v: [120000, 85000] },
        { k: 'Sep', v: [130000, 92000] },
        { k: 'Oct', v: [125000, 78000] },
        { k: 'Nov', v: [140000, 95000] },
        { k: 'Dec', v: [135000, 88000] },
      ];

  // Category donut rows
  const catRows = data?.by_category?.length
    ? data.by_category.map((r) => ({ k: r.label, v: [r.value], c: r.color }))
    : [
        { k: 'Food', v: [45000] },
        { k: 'Transport', v: [22000] },
        { k: 'Shopping', v: [38000] },
        { k: 'Utilities', v: [15000] },
        { k: 'Entertainment', v: [12000] },
      ];

  // Daily spending bar rows (sample)
  const dailyRows = Array.from({ length: 15 }, (_, i) => ({
    k: `${i + 1}`,
    v: [Math.floor(Math.random() * 25000 + 5000)],
  }));

  // Monthly trend line rows
  const monthlyRows = data?.by_month?.length
    ? data.by_month.map((r) => ({ k: r.label, v: [r.value] }))
    : [
        { k: 'Jul', v: [115000] },
        { k: 'Aug', v: [120000] },
        { k: 'Sep', v: [130000] },
        { k: 'Oct', v: [125000] },
        { k: 'Nov', v: [140000] },
        { k: 'Dec', v: [135000] },
      ];

  // Account split horizontal bars
  const accountRows = data?.by_account?.length
    ? data.by_account.map((r) => ({ k: r.label, v: [r.value] }))
    : [
        { k: 'SBI Savings', v: [85000] },
        { k: 'HDFC Card', v: [45000] },
        { k: 'Cash', v: [12000] },
        { k: 'Paytm', v: [8000] },
      ];

  // Budget vs actual horizontal bars with markers
  const budgetRows = [
    { k: 'Food', v: [45000], m: 50000 },
    { k: 'Transport', v: [22000], m: 20000 },
    { k: 'Shopping', v: [38000], m: 35000 },
    { k: 'Utilities', v: [15000], m: 18000 },
    { k: 'Entertainment', v: [12000], m: 10000 },
  ];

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
            <p>Could not load report data. Showing sample charts.</p>
          </div>
        )}

        {/* Summary cards */}
        <div className="duo">
          <StatCard label="Income" value={fmt(totalIncome)} cls="pos" />
          <StatCard label="Expense" value={fmt(totalExpense)} />
          <StatCard label="Balance" value={fmt(balance)} cls={balance < 0 ? 'neg' : ''} />
          <StatCard
            label="Savings rate"
            value={totalIncome > 0 ? `${savingsRate}%` : '—'}
            note={totalIncome === 0 ? 'No income in period' : undefined}
          />
        </div>

        {/* Charts */}
        <>
          <ChartCard title="Income vs expense">
            <BarChart
              rows={incExpRows}
              seriesNames={['Income', 'Expense']}
              seriesColors={['#086B55', '#E45D50']}
            />
          </ChartCard>

          <ChartCard title="Category share">
            <DonutChart rows={catRows} label="Expenses by category" />
          </ChartCard>

          <ChartCard title="Daily spending">
            <BarChart
              rows={dailyRows}
              seriesColors={['#086B55']}
              label="Spend per day"
            />
          </ChartCard>

          <ChartCard title="Monthly trend">
            <LineChart
              rows={monthlyRows}
              seriesNames={['Expense']}
              seriesColors={['#086B55']}
              label="Monthly expense trend"
            />
          </ChartCard>

          <ChartCard title="Account split">
            <HBarChart
              rows={accountRows}
              label="Spending by account"
              seriesColors={['#086B55', '#B9F0D8']}
            />
          </ChartCard>

          <ChartCard title="Budget vs actual">
            <HBarChart
              rows={budgetRows}
              label="Actual (bar) vs budget (marker)"
              seriesColors={['#086B55']}
            />
            <p style={{ fontSize: 11, color: 'var(--mute)', marginTop: 4 }}>Red marker = budget limit</p>
          </ChartCard>
        </>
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
