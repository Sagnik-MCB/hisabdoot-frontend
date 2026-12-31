import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { transactions, categories, accounts, plans as plansApi } from '../../lib/api';
import { fmt, dFull, today, mkOf, addMonth, addDays, mLabel } from '../../lib/format';
import { estimateGroups, estimateName } from '../../lib/estimates';
import { rupeeInputToPaise } from '../../lib/calc';
import { useUIStore } from '../../store';
import TransactionRow from '../../components/entries/TransactionRow';
import { groupByDate, summaryTotals, type DayGroup } from '../../lib/dayDone';
import type { Transaction, TransactionFilters, Category, Account, MonthlyPlan } from '../../types';

const PAGE = 200;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function dateHeading(date: string, todayDate: string): string {
  if (date === todayDate) return 'Today';
  if (date === addDays(todayDate, -1)) return 'Yesterday';
  return dFull(date);
}

/** Filter keys counted as "a filter is on" (search text is counted separately). */
const FILTER_KEYS = ['type', 'category_id', 'subcategory_id', 'account_id', 'item', 'from', 'to', 'min_amount', 'max_amount', 'tag'] as const;
const activeFilterCount = (f: Record<string, string>) => FILTER_KEYS.filter((k) => (f[k] ?? '') !== '').length;

// ─── Filter panel ─────────────────────────────────────────────────────────────

interface FilterPanelProps {
  filters: Record<string, string>;
  onFilter: (key: string, val: string) => void;
  onClear: () => void;
  cats: Category[];
  accs: Account[];
  plans: MonthlyPlan[];
}

function FilterPanel({ filters, onFilter, onClear, cats, accs, plans }: FilterPanelProps) {
  const groups = estimateGroups(plans, filters.item);
  const hasAny = activeFilterCount(filters) > 0 || !!filters.search;
  const selectedCat = cats.find((c) => c.id === filters.category_id);
  const type = filters.type ?? '';
  const catOptions = type === 'expense' || type === 'income' ? cats.filter((c) => c.type === type) : cats;
  return (
    <div className="card grid2">
      <label className="f">Type
        <select value={type} onChange={(e) => {
          onFilter('type', e.target.value);
          const c = cats.find((x) => x.id === filters.category_id);
          if (c && e.target.value && c.type !== e.target.value) { onFilter('category_id', ''); onFilter('subcategory_id', ''); }
        }}>
          <option value="">All</option>
          <option value="expense">Expense</option>
          <option value="income">Income</option>
          <option value="transfer">Transfer</option>
        </select>
      </label>
      <label className="f">Account
        <select value={filters.account_id ?? ''} onChange={(e) => onFilter('account_id', e.target.value)}>
          <option value="">All</option>
          {accs.map((a) => <option key={a.id} value={a.id}>{a.name}{a.is_active ? '' : ' (archived)'}</option>)}
        </select>
      </label>
      <label className="f">Category
        <select value={filters.category_id ?? ''} onChange={(e) => { onFilter('category_id', e.target.value); onFilter('subcategory_id', ''); }}>
          <option value="">All</option>
          {catOptions.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
        </select>
      </label>
      <label className="f">Subcategory
        <select value={filters.subcategory_id ?? ''} disabled={!selectedCat || selectedCat.subcategories.length === 0}
          onChange={(e) => onFilter('subcategory_id', e.target.value)}>
          <option value="">All</option>
          {(selectedCat?.subcategories ?? []).map((s) => <option key={s.id} value={s.id}>{s.icon} {s.name}</option>)}
        </select>
      </label>
      {/* 31 Dec 2026: filter by estimate item (each month has its own items), or Unplanned */}
      <label className="f span2">Estimate
        <select value={filters.item ?? ''} onChange={(e) => {
          onFilter('item', e.target.value);
          if (e.target.value && filters.type === 'transfer') onFilter('type', '');
        }}>
          <option value="">All</option>
          <option value="none">Unplanned (no estimate)</option>
          {groups.map((g) => (
            <optgroup key={g.mk} label={g.mk ? mLabel(g.mk) : 'Selected'}>
              {g.items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      <label className="f">From date<input type="date" value={filters.from ?? ''} max={filters.to || today()} onChange={(e) => onFilter('from', e.target.value)} /></label>
      <label className="f">To date<input type="date" value={filters.to ?? ''} min={filters.from || undefined} max={today()} onChange={(e) => onFilter('to', e.target.value)} /></label>
      <label className="f">Min ₹<input type="text" inputMode="decimal" placeholder="0" value={filters.min_amount ?? ''} onChange={(e) => onFilter('min_amount', e.target.value)} /></label>
      <label className="f">Max ₹<input type="text" inputMode="decimal" placeholder="Any" value={filters.max_amount ?? ''} onChange={(e) => onFilter('max_amount', e.target.value)} /></label>
      <label className="f span2">Tag<input type="text" placeholder="Exact tag, e.g. office" value={filters.tag ?? ''} onChange={(e) => onFilter('tag', e.target.value)} /></label>
      {hasAny && <div className="span2"><button className="btn ghost sm" onClick={onClear}>Clear all</button></div>}
    </div>
  );
}

// ─── Date group ───────────────────────────────────────────────────────────────

function DateGroup({ group, todayDate }: { group: DayGroup; todayDate: string }) {
  const { date, items, income, expense, complete } = group;
  const parts = complete ? [income ? `In ${fmt(income)}` : '', expense ? `Out ${fmt(expense)}` : ''].filter(Boolean) : [];
  return (
    <>
      <h3 className="day">
        {dateHeading(date, todayDate)}
        {/* 27 Dec 2026: the day's In / Out (not shown while the day is only partly loaded) */}
        {parts.length > 0 && <span className="daytot">{parts.join(' · ')}</span>}
      </h3>
      <div className="list">
        {items.map((tx) => <TransactionRow key={tx.id} tx={tx} />)}
      </div>
    </>
  );
}

// ─── Entries screen ───────────────────────────────────────────────────────────

export default function Entries() {
  const { showFilters, setShowFilters, filters, setFilter, clearFilters, drillFromReport, setDrillFromReport, setTab } = useUIStore();
  const todayDate = today();
  const mk = mkOf(todayDate);

  // Search box: debounced into the store filter
  const [searchText, setSearchText] = useState(filters.search ?? '');
  useEffect(() => {
    const t = setTimeout(() => { if ((filters.search ?? '') !== searchText) setFilter('search', searchText); }, 300);
    return () => clearTimeout(t);
  }, [searchText, filters.search, setFilter]);

  // Without any search or filter: this month + last month. With one: all dates (find any record).
  const narrowed = activeFilterCount(filters) > 0 || !!(filters.search ?? '').trim();
  const defaultFrom = addMonth(mk, -1).slice(0, 7) + '-01';

  const baseFilters = useMemo<TransactionFilters>(() => {
    const f: TransactionFilters = {};
    if (filters.from) f.from = filters.from;
    else if (!narrowed) f.from = defaultFrom;
    if (filters.to) f.to = filters.to;
    if (filters.type) f.type = filters.type as Transaction['type'];
    if (filters.category_id) f.category_id = filters.category_id;
    if (filters.subcategory_id) f.subcategory_id = filters.subcategory_id;
    if (filters.account_id) f.account_id = filters.account_id;
    if (filters.item) f.plan_item_id = filters.item;
    if (filters.search?.trim()) f.search = filters.search.trim();
    if (filters.tag?.trim()) f.tag = filters.tag.trim();
    if (filters.min_amount) f.min_paise = rupeeInputToPaise(filters.min_amount);
    if (filters.max_amount) f.max_paise = rupeeInputToPaise(filters.max_amount);
    return f;
  }, [filters, narrowed, defaultFrom]);

  // "Load more" grows the page; a new search starts from the first page again
  const filterKey = JSON.stringify(baseFilters);
  const [paging, setPaging] = useState({ key: filterKey, limit: PAGE });
  const limit = paging.key === filterKey ? paging.limit : PAGE;
  const apiFilters = useMemo(() => ({ ...baseFilters, limit }), [baseFilters, limit]);

  const txQuery = useQuery({
    queryKey: ['transactions', 'page', apiFilters],
    queryFn: () => transactions.page(apiFilters),
    placeholderData: keepPreviousData,
  });
  const catsQuery = useQuery<Category[]>({ queryKey: ['categories'], queryFn: () => categories.list(), staleTime: 5 * 60_000 });
  const accsQuery = useQuery<Account[]>({ queryKey: ['accounts'], queryFn: () => accounts.list(), staleTime: 5 * 60_000 });
  // 31 Dec 2026: every month's estimate items, for the Estimate filter
  const plansQuery = useQuery<MonthlyPlan[]>({ queryKey: ['plans'], queryFn: () => plansApi.list(), staleTime: 60_000 });

  const rows = useMemo(() => txQuery.data?.rows ?? [], [txQuery.data]);
  const total = txQuery.data?.total ?? 0;
  const groups = useMemo(() => groupByDate(rows, rows.length < total), [rows, total]);
  const { income, expense } = summaryTotals(rows);

  const periodLabel = filters.from || filters.to
    ? `${filters.from ? dFull(filters.from) : 'start'} – ${filters.to ? dFull(filters.to) : 'today'}`
    : narrowed ? 'all dates' : 'this & last month';

  const nFilters = activeFilterCount(filters);
  const minP = filters.min_amount ? rupeeInputToPaise(filters.min_amount) : null;
  const maxP = filters.max_amount ? rupeeInputToPaise(filters.max_amount) : null;
  const rangeBad = minP !== null && maxP !== null && minP > maxP;

  const clearAll = () => { setSearchText(''); clearFilters(); };

  return (
    <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
      <div className="ph">
        <h2>Entries</h2>
        <button type="button" className={'btn sm' + (showFilters || nFilters ? '' : ' ghost')} aria-expanded={showFilters}
          onClick={() => setShowFilters(!showFilters)}>
          Filters{nFilters ? ` (${nFilters})` : ''}
        </button>
      </div>

      {drillFromReport && (
        // HIS-93: opened from a report graph; the filters show what was tapped
        <div className="banner">
          <span style={{ flex: 1 }}>Entries behind the report figure you tapped.</span>
          <button type="button" className="btn sm ghost" onClick={() => { setDrillFromReport(false); clearFilters(); setTab('reports'); }}>Back to report</button>
          <button type="button" className="btn sm ghost" onClick={() => { setDrillFromReport(false); clearFilters(); }}>Clear</button>
        </div>
      )}

      {!drillFromReport && filters.item && (
        // 31 Dec 2026: opened with "See all" on a Plan item, or the Estimate filter is on
        <div className="banner">
          <span style={{ flex: 1 }}>Entries of the estimate <b>{estimateName(plansQuery.data ?? [], filters.item) || 'you chose'}</b>.</span>
          <button type="button" className="btn sm ghost" onClick={() => setFilter('item', '')}>Clear</button>
        </div>
      )}

      <input className="search" type="search" aria-label="Search entries"
        placeholder="Search note, category, account or tag" value={searchText}
        onChange={(e) => setSearchText(e.target.value)} />

      {showFilters && (
        <FilterPanel filters={filters} onFilter={setFilter} onClear={clearAll}
          cats={catsQuery.data ?? []} accs={accsQuery.data ?? []} plans={plansQuery.data ?? []} />
      )}

      {rangeBad && <p className="err">Min amount is above max amount.</p>}

      <p style={{ padding: '2px 0 8px', fontSize: 12, color: 'var(--mute)' }}>
        {total} {total === 1 ? 'entry' : 'entries'}
        {rows.length < total ? ` (showing ${rows.length})` : ''} · In {fmt(income)} · Out {fmt(expense)} · {periodLabel}
      </p>

      {txQuery.isLoading && <p className="none">Loading…</p>}

      {txQuery.isError && !txQuery.isFetching && (
        <p className="none">Couldn't load entries. <button className="link" onClick={() => txQuery.refetch()}>Retry</button></p>
      )}

      {txQuery.isSuccess && rows.length === 0 && (
        <div className="none">
          <p>{narrowed ? 'No entry matches. Change or clear a filter.' : 'No entries this month or last month.'}</p>
          {narrowed && <button className="btn sm ghost" onClick={clearAll}>Clear all</button>}
        </div>
      )}

      {groups.map((g) => <DateGroup key={g.date} group={g} todayDate={todayDate} />)}

      {rows.length < total && (
        <div style={{ textAlign: 'center', padding: '12px 0' }}>
          <button className="btn ghost sm" disabled={txQuery.isFetching} onClick={() => setPaging({ key: filterKey, limit: limit + PAGE })}>
            {txQuery.isFetching ? 'Loading…' : `Load more (${total - rows.length} left)`}
          </button>
        </div>
      )}
    </div>
  );
}
