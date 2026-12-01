import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { transactions, categories, accounts } from '../../lib/api';
import { fmt, dFull, today, mkOf, addMonth } from '../../lib/format';
import { useUIStore } from '../../store';
import TransactionRow from '../../components/entries/TransactionRow';
import type { Transaction, TransactionFilters, Category, Account } from '../../types';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function groupByDate(txs: Transaction[]): { date: string; items: Transaction[] }[] {
  const map = new Map<string, Transaction[]>();
  for (const tx of txs) {
    const list = map.get(tx.date) ?? [];
    list.push(tx);
    map.set(tx.date, list);
  }
  // Sort descending by date
  return Array.from(map.entries())
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([date, items]) => ({ date, items }));
}

function dateHeading(date: string, todayDate: string): string {
  if (date === todayDate) return 'Today';
  const yesterday = new Date(todayDate + 'T00:00:00');
  yesterday.setDate(yesterday.getDate() - 1);
  if (date === yesterday.toISOString().slice(0, 10)) return 'Yesterday';
  return dFull(date);
}

function summaryTotals(txs: Transaction[]): { income: number; expense: number } {
  let income = 0;
  let expense = 0;
  for (const tx of txs) {
    if (tx.type === 'income') income += tx.amount_paise;
    else if (tx.type === 'expense') expense += tx.amount_paise;
  }
  return { income, expense };
}

// ─── Filter panel ─────────────────────────────────────────────────────────────

interface FilterPanelProps {
  filters: Record<string, string>;
  onFilter: (key: string, val: string) => void;
  onClear: () => void;
  cats: Category[];
  accs: Account[];
}

function FilterPanel({ filters, onFilter, onClear, cats, accs }: FilterPanelProps) {
  const hasAny = Object.values(filters).some((v) => v !== '');

  return (
    <div className="bg-[var(--card)] border-b border-[var(--line)] px-4 py-4 flex flex-col gap-3">
      {/* Row 1: type + category */}
      <div className="flex gap-2">
        <div className="flex-1">
          <label className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-1 block">
            Type
          </label>
          <select
            value={filters.type ?? ''}
            onChange={(e) => onFilter('type', e.target.value)}
            className="text-[14px] py-2"
          >
            <option value="">All types</option>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
            <option value="transfer">Transfer</option>
          </select>
        </div>
        <div className="flex-1">
          <label className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-1 block">
            Category
          </label>
          <select
            value={filters.category_id ?? ''}
            onChange={(e) => onFilter('category_id', e.target.value)}
            className="text-[14px] py-2"
          >
            <option value="">All categories</option>
            {cats.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.icon} {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Row 2: date range */}
      <div className="flex gap-2">
        <div className="flex-1">
          <label className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-1 block">
            From
          </label>
          <input
            type="date"
            value={filters.from ?? ''}
            onChange={(e) => onFilter('from', e.target.value)}
            className="text-[14px] py-2"
          />
        </div>
        <div className="flex-1">
          <label className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-1 block">
            To
          </label>
          <input
            type="date"
            value={filters.to ?? ''}
            onChange={(e) => onFilter('to', e.target.value)}
            className="text-[14px] py-2"
          />
        </div>
      </div>

      {/* Row 3: account + amount range */}
      <div className="flex gap-2">
        <div className="flex-1">
          <label className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-1 block">
            Account
          </label>
          <select
            value={filters.account_id ?? ''}
            onChange={(e) => onFilter('account_id', e.target.value)}
            className="text-[14px] py-2"
          >
            <option value="">All accounts</option>
            {accs.map((a) => (
              <option key={a.id} value={String(a.id)}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1">
          <label className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-1 block">
            Min amount (₹)
          </label>
          <input
            type="number"
            min="0"
            step="1"
            placeholder="0"
            value={filters.min_amount ?? ''}
            onChange={(e) => onFilter('min_amount', e.target.value)}
            className="text-[14px] py-2"
          />
        </div>
      </div>

      {/* Row 4: max amount */}
      <div className="flex gap-2">
        <div className="flex-1">
          <label className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-1 block">
            Max amount (₹)
          </label>
          <input
            type="number"
            min="0"
            step="1"
            placeholder="Any"
            value={filters.max_amount ?? ''}
            onChange={(e) => onFilter('max_amount', e.target.value)}
            className="text-[14px] py-2"
          />
        </div>
        <div className="flex-1" />
      </div>

      {/* Clear */}
      {hasAny && (
        <button
          onClick={onClear}
          className="self-start text-[13px] font-semibold text-[var(--neg)] active:opacity-70"
        >
          Clear all filters
        </button>
      )}
    </div>
  );
}

// ─── Summary bar ─────────────────────────────────────────────────────────────

function SummaryBar({
  count,
  income,
  expense,
  periodLabel,
}: {
  count: number;
  income: number;
  expense: number;
  periodLabel: string;
}) {
  return (
    <div className="bg-[var(--card)] border-b border-[var(--line)] px-4 py-2.5 flex items-center justify-between gap-2">
      <span className="text-[12px] text-[var(--mute)]">
        {count} {count === 1 ? 'entry' : 'entries'} · {periodLabel}
      </span>
      <div className="flex items-center gap-3">
        <span className="text-[12px] font-semibold text-[var(--pos)] num">
          +{fmt(income)}
        </span>
        <span className="text-[12px] font-semibold text-[var(--neg)] num">
          −{fmt(expense)}
        </span>
      </div>
    </div>
  );
}

// ─── Date group ───────────────────────────────────────────────────────────────

function DateGroup({
  date,
  items,
  todayDate,
}: {
  date: string;
  items: Transaction[];
  todayDate: string;
}) {
  const heading = dateHeading(date, todayDate);
  return (
    <div>
      <div className="px-4 pt-4 pb-1.5">
        <span className="text-[12px] font-semibold text-[var(--mute)] uppercase tracking-wide">
          {heading}
        </span>
      </div>
      <div className="bg-[var(--card)] border-y border-[var(--line)] divide-y divide-[var(--line)]">
        {items.map((tx) => (
          <TransactionRow key={tx.id} tx={tx} />
        ))}
      </div>
    </div>
  );
}

// ─── Entries screen ───────────────────────────────────────────────────────────

export default function Entries() {
  const { showFilters, setShowFilters, filters, setFilter, clearFilters, setSheet } =
    useUIStore();
  const todayDate = today();
  const mk = mkOf(todayDate);

  // Default date range: this month + last month
  const defaultFrom = addMonth(mk, -1).slice(0, 7) + '-01';
  const defaultTo = todayDate;

  // Build API filters from store filters
  const apiFilters = useMemo<TransactionFilters>(() => {
    const f: TransactionFilters = {
      limit: 200,
      from: filters.from || defaultFrom,
      to: filters.to || defaultTo,
    };
    if (filters.type) f.type = filters.type as Transaction['type'];
    if (filters.category_id) f.category_id = parseInt(filters.category_id, 10);
    if (filters.account_id) f.account_id = parseInt(filters.account_id, 10);
    if (filters.search) f.search = filters.search;
    return f;
  }, [filters, defaultFrom, defaultTo]);

  const txQuery = useQuery<Transaction[]>({
    queryKey: ['transactions', 'list', apiFilters],
    queryFn: () => transactions.list(apiFilters),
  });

  const catsQuery = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: () => categories.list(),
    staleTime: 5 * 60_000,
  });

  const accsQuery = useQuery<Account[]>({
    queryKey: ['accounts'],
    queryFn: () => accounts.list(),
    staleTime: 5 * 60_000,
  });

  // Client-side amount filter (not in API)
  const allTxs = txQuery.data ?? [];
  const filtered = useMemo(() => {
    let list = allTxs;
    if (filters.min_amount) {
      const minP = parseFloat(filters.min_amount) * 100;
      list = list.filter((tx) => tx.amount_paise >= minP);
    }
    if (filters.max_amount) {
      const maxP = parseFloat(filters.max_amount) * 100;
      list = list.filter((tx) => tx.amount_paise <= maxP);
    }
    return list;
  }, [allTxs, filters.min_amount, filters.max_amount]);

  const groups = useMemo(() => groupByDate(filtered), [filtered]);
  const { income, expense } = summaryTotals(filtered);

  // Period label
  const fromLabel = filters.from || defaultFrom;
  const toLabel = filters.to || defaultTo;
  const periodLabel =
    fromLabel === defaultFrom && toLabel === defaultTo
      ? 'this & last month'
      : `${dFull(fromLabel)} – ${dFull(toLabel)}`;

  const hasFilters = Object.values(filters).some((v) => v !== '');

  return (
    <div className="flex-1 overflow-y-auto overscroll-contain flex flex-col">
      {/* Search + filter toggle bar */}
      <div className="bg-[var(--card)] border-b border-[var(--line)] px-4 py-3 flex items-center gap-3 flex-shrink-0">
        {/* Search input */}
        <div className="flex-1 relative">
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--mute)]"
          >
            <circle cx="6.5" cy="6.5" r="5" stroke="currentColor" strokeWidth="1.5" />
            <path
              d="M10.5 10.5L14 14"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          <input
            type="search"
            placeholder="Search entries…"
            value={filters.search ?? ''}
            onChange={(e) => setFilter('search', e.target.value)}
            className="pl-9 pr-3 py-2 rounded-full text-[14px] bg-[var(--page)] border-transparent"
          />
        </div>

        {/* Filters toggle */}
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={clsx(
            'flex items-center gap-1.5 px-3 py-2 rounded-full text-[13px] font-medium transition-colors',
            showFilters || hasFilters
              ? 'bg-[var(--brand)] text-white'
              : 'bg-[var(--page)] text-[var(--mute)]',
          )}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path
              d="M1 3h12M3 7h8M5 11h4"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          Filters
          {hasFilters && (
            <span className="w-4 h-4 bg-white/30 rounded-full text-[10px] flex items-center justify-center">
              {Object.values(filters).filter((v) => v !== '').length}
            </span>
          )}
        </button>
      </div>

      {/* Filter panel */}
      {showFilters && (
        <FilterPanel
          filters={filters}
          onFilter={setFilter}
          onClear={clearFilters}
          cats={catsQuery.data ?? []}
          accs={accsQuery.data ?? []}
        />
      )}

      {/* Summary bar */}
      <SummaryBar
        count={filtered.length}
        income={income}
        expense={expense}
        periodLabel={periodLabel}
      />

      {/* Loading spinner */}
      {txQuery.isLoading && (
        <div className="flex-1 flex items-center justify-center py-12">
          <div className="w-6 h-6 border-2 border-[var(--brand)] border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {/* Error */}
      {txQuery.isError && (
        <div className="mx-4 my-4 bg-[var(--card)] border border-[var(--line)] rounded-2xl px-4 py-5 text-center">
          <p className="text-[13px] text-[var(--neg)]">Failed to load entries.</p>
          <button
            onClick={() => txQuery.refetch()}
            className="mt-2 text-[13px] font-semibold text-[var(--brand)]"
          >
            Retry
          </button>
        </div>
      )}

      {/* Empty state */}
      {txQuery.isSuccess && filtered.length === 0 && (
        <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 text-center">
          <svg
            width="48"
            height="48"
            viewBox="0 0 48 48"
            fill="none"
            className="mb-4 opacity-30"
          >
            <rect x="8" y="12" width="32" height="28" rx="4" stroke="var(--mute)" strokeWidth="2" />
            <path d="M16 22h16M16 29h10" stroke="var(--mute)" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <p className="text-[15px] font-semibold text-[var(--ink)] mb-1">No entries found</p>
          <p className="text-[13px] text-[var(--mute)] leading-snug">
            {hasFilters
              ? 'No entry matches. Clear a filter and try again.'
              : 'No transactions in this period.'}
          </p>
          {hasFilters && (
            <button
              onClick={clearFilters}
              className="mt-4 text-[13px] font-semibold text-[var(--brand)]"
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* Transaction groups */}
      {txQuery.isSuccess && groups.length > 0 && (
        <div className="flex-1 pb-4">
          {groups.map(({ date, items }) => (
            <DateGroup
              key={date}
              date={date}
              items={items}
              todayDate={todayDate}
            />
          ))}
          {filtered.length >= 200 && (
            <p className="text-center text-[12px] text-[var(--mute)] py-4">
              Showing 200 most recent entries. Use filters to narrow results.
            </p>
          )}
        </div>
      )}

      {/* FAB: Add transaction */}
      <button
        onClick={() =>
          setSheet({ type: 'add-transaction', data: { defaultType: 'expense' } })
        }
        className="fixed bottom-20 right-4 w-14 h-14 rounded-full bg-[var(--brand)] text-white shadow-lg flex items-center justify-center active:scale-95 transition-transform z-30"
        aria-label="Add transaction"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 5v14M5 12h14"
            stroke="white"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  );
}
