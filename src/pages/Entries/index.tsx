import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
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
    <div className="card grid2">
      <label className="f">Type
        <select value={filters.type ?? ''} onChange={(e) => onFilter('type', e.target.value)}>
          <option value="">All</option>
          <option value="expense">Expense</option>
          <option value="income">Income</option>
          <option value="transfer">Transfer</option>
        </select>
      </label>
      <label className="f">Category
        <select value={filters.category_id ?? ''} onChange={(e) => onFilter('category_id', e.target.value)}>
          <option value="">All</option>
          {cats.map((c) => <option key={c.id} value={String(c.id)}>{c.icon} {c.name}</option>)}
        </select>
      </label>
      <label className="f">From date<input type="date" value={filters.from ?? ''} onChange={(e) => onFilter('from', e.target.value)} /></label>
      <label className="f">To date<input type="date" value={filters.to ?? ''} onChange={(e) => onFilter('to', e.target.value)} /></label>
      <label className="f">Min ₹<input type="number" min="0" placeholder="0" value={filters.min_amount ?? ''} onChange={(e) => onFilter('min_amount', e.target.value)} /></label>
      <label className="f">Max ₹<input type="number" min="0" placeholder="Any" value={filters.max_amount ?? ''} onChange={(e) => onFilter('max_amount', e.target.value)} /></label>
      <label className="f">Account
        <select value={filters.account_id ?? ''} onChange={(e) => onFilter('account_id', e.target.value)}>
          <option value="">All</option>
          {accs.map((a) => <option key={a.id} value={String(a.id)}>{a.name}</option>)}
        </select>
      </label>
      <span />
      {hasAny && <div className="span2"><button className="btn ghost sm" onClick={onClear}>Clear filters</button></div>}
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
    <p style={{ padding: '2px 0 8px', fontSize: 12, color: 'var(--mute)' }}>
      {count} {count === 1 ? 'entry' : 'entries'} · In {fmt(income)} · Out {fmt(expense)} · {periodLabel}
    </p>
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
    <>
      <h3 className="day">{heading}</h3>
      <div className="list">
        {items.map((tx) => (
          <TransactionRow key={tx.id} tx={tx} />
        ))}
      </div>
    </>
  );
}

// ─── Entries screen ───────────────────────────────────────────────────────────

export default function Entries() {
  const { showFilters, setShowFilters, filters, setFilter, clearFilters } =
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
    <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
      {/* Header */}
      <div className="ph">
        <h2>Entries</h2>
        <button
          type="button"
          className={'btn ghost sm' + (showFilters || hasFilters ? '' : '')}
          onClick={() => setShowFilters(!showFilters)}
        >
          Filters{hasFilters ? ` (${Object.values(filters).filter((v) => v !== '').length})` : ''}
        </button>
      </div>

      {/* Search */}
      <input
        className="search"
        type="search"
        placeholder="Search note, category, account or tag"
        value={filters.search ?? ''}
        onChange={(e) => setFilter('search', e.target.value)}
      />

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

      {/* Summary */}
      <SummaryBar
        count={filtered.length}
        income={income}
        expense={expense}
        periodLabel={periodLabel}
      />

      {txQuery.isLoading && <p className="none">Loading…</p>}

      {txQuery.isError && (
        <div className="card">
          <p className="err">Failed to load entries.</p>
          <div className="acts"><button className="btn sm ghost" onClick={() => txQuery.refetch()}>Retry</button></div>
        </div>
      )}

      {/* Empty state */}
      {txQuery.isSuccess && filtered.length === 0 && (
        <div className="none">
          <p>{hasFilters ? 'No entry matches. Clear a filter and try again.' : 'No transactions in this period.'}</p>
          {hasFilters && <button className="btn sm ghost" onClick={clearFilters}>Clear filters</button>}
        </div>
      )}

      {/* Transaction groups */}
      {txQuery.isSuccess && groups.length > 0 && (
        <>
          {groups.map(({ date, items }) => (
            <DateGroup
              key={date}
              date={date}
              items={items}
              todayDate={todayDate}
            />
          ))}
          {filtered.length >= 200 && (
            <p className="note" style={{ textAlign: 'center', padding: '8px 0' }}>
              Showing 200 most recent. Use filters to narrow.
            </p>
          )}
        </>
      )}

    </div>
  );
}
