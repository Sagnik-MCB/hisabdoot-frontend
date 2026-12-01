import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { reports } from '../../lib/api';
import { short, dLabel, today } from '../../lib/format';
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
  color,
  sub,
}: {
  label: string;
  value: string;
  color?: string;
  sub?: string;
}) {
  return (
    <div className="flex-1 bg-[var(--card)] border border-[var(--line)] rounded-2xl px-3 py-3 card-shadow min-w-0">
      <p className="text-[10px] font-medium text-[var(--mute)] uppercase tracking-wide mb-1 leading-tight">
        {label}
      </p>
      <p
        className="text-[17px] font-bold num leading-tight truncate"
        style={{ color: color ?? 'var(--ink)' }}
      >
        {value}
      </p>
      {sub && <p className="text-[10px] text-[var(--mute)] mt-0.5">{sub}</p>}
    </div>
  );
}

// ─── Chart card ──────────────────────────────────────────────────────────

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-4 card-shadow mb-3">
      <p className="text-[13px] font-semibold text-[var(--ink)] mb-3">{title}</p>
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
      <div className="flex-1 overflow-y-auto overscroll-contain pb-6">
        {/* Period selector */}
        <div className="bg-[var(--card)] border-b border-[var(--line)] px-4 pt-3 pb-3">
          <div className="flex gap-1 bg-[var(--page)] rounded-xl p-1 mb-3">
            {PERIOD_OPTS.map((opt) => (
              <button
                key={opt.id}
                onClick={() => handleKindChange(opt.id)}
                className={clsx(
                  'flex-1 text-[11px] font-medium py-1.5 rounded-lg transition-colors',
                  period.kind === opt.id
                    ? 'bg-[var(--brand)] text-white shadow-sm'
                    : 'text-[var(--mute)] hover:text-[var(--ink)]'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Date input */}
          {period.kind === 'custom' ? (
            <div className="flex gap-2 mb-2">
              <div className="flex-1">
                <label className="block text-[11px] text-[var(--mute)] mb-0.5">From</label>
                <input
                  type="date"
                  value={period.from}
                  onChange={(e) =>
                    setPeriod((p) => ({ ...p, from: e.target.value }))
                  }
                />
              </div>
              <div className="flex-1">
                <label className="block text-[11px] text-[var(--mute)] mb-0.5">To</label>
                <input
                  type="date"
                  value={period.to}
                  onChange={(e) =>
                    setPeriod((p) => ({ ...p, to: e.target.value }))
                  }
                />
              </div>
            </div>
          ) : (
            <div className="mb-2">
              <input
                type={period.kind === 'month' || period.kind === 'fy' ? 'month' : 'date'}
                value={period.kind === 'month' ? period.from.slice(0, 7) : period.date}
                onChange={(e) => handleDateChange(
                  period.kind === 'month' ? e.target.value + '-01' : e.target.value
                )}
              />
            </div>
          )}

          <p className="text-[12px] text-[var(--mute)]">
            Period:{' '}
            <span className="font-semibold text-[var(--ink)]">{periodLabel}</span>
          </p>
        </div>

        {/* Action buttons */}
        <div className="flex gap-2 px-4 pt-3 pb-2">
          <button
            onClick={() => setWaOpen(true)}
            className="flex-1 flex items-center justify-center gap-2 bg-[#E8FDF3] border border-[#25D366] text-[13px] font-medium text-[#1A6E35] rounded-xl py-2.5 active:scale-95 transition-transform"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path
                d="M8 1C4.14 1 1 4.14 1 8c0 1.21.32 2.36.88 3.35L1 15l3.72-.88A7 7 0 1 0 8 1Z"
                fill="#25D366"
              />
              <path
                d="M5.8 6.4c.14-.44.52-.7.9-.7.14 0 .36.07.44.21l.88 1.75c.07.15 0 .36-.14.5l-.44.44c.36.73.95 1.32 1.68 1.68l.44-.44c.14-.14.36-.21.5-.14l1.75.88c.14.07.21.3.21.44 0 .36-.29.73-.73.87-1.9.65-5.33-2.78-4.6-4.69Z"
                fill="white"
              />
            </svg>
            Share on WhatsApp
          </button>
          <button
            onClick={() => setOptionsOpen(true)}
            className="flex-1 flex items-center justify-center gap-2 bg-[var(--card)] border border-[var(--line)] text-[13px] font-medium text-[var(--brand)] rounded-xl py-2.5 active:scale-95 transition-transform"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <rect x="2" y="4" width="12" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
              <line x1="5" y1="7" x2="11" y2="7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
              <line x1="5" y1="9" x2="9" y2="9" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
            Options &amp; preview
          </button>
        </div>

        {/* Loading / error */}
        {isLoading && (
          <div className="flex justify-center py-8">
            <div className="w-6 h-6 border-2 border-[var(--brand)] border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {isError && (
          <div className="mx-4 my-3 bg-[var(--amtint)] border border-[var(--amber)] rounded-xl px-4 py-3">
            <p className="text-[13px] text-[var(--ink)]">
              Could not load report data. Showing sample charts.
            </p>
          </div>
        )}

        {/* Summary cards */}
        <div className="px-4 mt-1 mb-3">
          <div className="grid grid-cols-2 gap-2">
            <StatCard
              label="Income"
              value={data ? short(totalIncome) : '₹1,40,000'}
              color="var(--pos)"
            />
            <StatCard
              label="Expense"
              value={data ? short(totalExpense) : '₹88,500'}
              color="var(--neg)"
            />
            <StatCard
              label="Balance"
              value={data ? short(Math.abs(balance)) : '₹51,500'}
              sub={balance >= 0 ? 'surplus' : 'deficit'}
              color={balance >= 0 ? 'var(--pos)' : 'var(--neg)'}
            />
            <StatCard
              label="Savings rate"
              value={data ? `${savingsRate}%` : '37%'}
              color={savingsRate >= 20 ? 'var(--pos)' : 'var(--amber)'}
            />
          </div>
        </div>

        {/* Charts */}
        <div className="px-4">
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
            <p className="text-[11px] text-[var(--mute)] mt-1">
              Red marker = budget limit
            </p>
          </ChartCard>
        </div>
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
