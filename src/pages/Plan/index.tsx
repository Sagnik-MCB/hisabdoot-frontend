import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { plans as plansApi, transactions as txApi } from '../../lib/api';
import {
  fmt,
  short,
  today,
  mkOf,
  mLabel,
  addMonth,
} from '../../lib/format';
import {
  startES,
  approvedES,
  forecastES,
  previewSaving,
  rupeeInputToPaise,
  paiseToRupeeStr,
} from '../../lib/calc';
import { useUIStore } from '../../store';
import ItemCard from '../../components/entries/ItemCard';
import ItemFormSheet from './ItemFormSheet';
import ItemDetailSheet from './ItemDetailSheet';
import RecordSheet from './RecordSheet';
import CloseMonthSheet from './CloseMonthSheet';
import ApprovalsView from './ApprovalsView';
import type { MonthlyPlan, PlanItem, Transaction } from '../../types';

// ─── Shared helpers ───────────────────────────────────────────────────────────

type ViewMode = 'plan' | 'approvals';

// ─── Create plan form ─────────────────────────────────────────────────────────

interface EstimateRow {
  id: string;
  name: string;
  budgetRupees: string;
  kind: PlanItem['kind'];
}

interface CreatePlanFormProps {
  monthKey: string;
  previousPlan: MonthlyPlan | null;
  onCreated: () => void;
}

function CreatePlanForm({ monthKey, previousPlan, onCreated }: CreatePlanFormProps) {
  const qc = useQueryClient();
  const { showToast } = useUIStore();
  const [inHandRupees, setInHandRupees] = useState('');
  const [rows, setRows] = useState<EstimateRow[]>([
    { id: crypto.randomUUID(), name: '', budgetRupees: '', kind: 'reserve' },
  ]);
  const [submitted, setSubmitted] = useState(false);

  const inHandPaise = rupeeInputToPaise(inHandRupees);
  const rowPaises = rows.map((r) => rupeeInputToPaise(r.budgetRupees));
  const totalEstimates = rowPaises.reduce((s, v) => s + v, 0);
  const saving = previewSaving(inHandPaise, rowPaises);
  const saveNeg = saving < 0;

  const createMut = useMutation({
    mutationFn: (data: Parameters<typeof plansApi.create>[0]) =>
      plansApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['plan', monthKey] });
      showToast(`${mLabel(monthKey)} plan created`);
      onCreated();
    },
  });

  const handleSave = (force = false) => {
    setSubmitted(true);
    if (inHandPaise === 0) return;
    // Check if any row has name but no budget or vice versa
    const validRows = rows.filter((r) => r.name.trim() && rupeeInputToPaise(r.budgetRupees) > 0);
    if (!force && saveNeg) return; // show shortfall warning first

    createMut.mutate({
      month_key: monthKey,
      income_paise: inHandPaise,
      items: validRows.map((r) => ({
        name: r.name.trim(),
        kind: r.kind,
        budget_paise: rupeeInputToPaise(r.budgetRupees),
      })),
    });
  };

  const addRow = () =>
    setRows((r) => [
      ...r,
      { id: crypto.randomUUID(), name: '', budgetRupees: '', kind: 'reserve' },
    ]);

  const removeRow = (id: string) =>
    setRows((r) => r.filter((row) => row.id !== id));

  const updateRow = (id: string, key: keyof EstimateRow, val: string) =>
    setRows((r) => r.map((row) => (row.id === id ? { ...row, [key]: val } : row)));

  return (
    <div className="flex-1 overflow-y-auto overscroll-contain pb-6">
      <div className="px-4 pt-5 flex flex-col gap-5">
        {/* Heading */}
        <h1 className="text-[22px] font-bold text-[var(--ink)]">
          Plan {mLabel(monthKey)}
        </h1>

        {/* Money in hand card */}
        <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl px-4 py-4 card-shadow flex flex-col gap-3">
          <div>
            <label className="text-[13px] font-semibold text-[var(--ink)] mb-1 block">
              Total money in hand now (₹)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="e.g. 25000"
              value={inHandRupees}
              onChange={(e) => setInHandRupees(e.target.value)}
              className={clsx(
                'num text-[18px] font-bold',
                submitted && inHandPaise === 0 && 'border-[var(--neg)]',
              )}
            />
            {submitted && inHandPaise === 0 && (
              <p className="text-[12px] text-[var(--neg)] mt-1">
                Enter the total amount you have available.
              </p>
            )}
          </div>
        </div>

        {/* Copy from previous month */}
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-bold text-[var(--ink)]">Estimate list</h2>
          {previousPlan && (
            <button
              onClick={() => {
                setRows(
                  previousPlan.items.map((item) => ({
                    id: crypto.randomUUID(),
                    name: item.name,
                    budgetRupees: paiseToRupeeStr(item.budget_paise),
                    kind: item.kind,
                  })),
                );
              }}
              className="text-[13px] font-semibold text-[var(--brand)]"
            >
              Copy {mLabel(addMonth(monthKey, -1))}
            </button>
          )}
        </div>

        {/* Rows */}
        <div className="flex flex-col gap-3">
          {rows.map((row, idx) => (
            <div
              key={row.id}
              className="bg-[var(--card)] border border-[var(--line)] rounded-2xl px-4 py-3 card-shadow"
            >
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[12px] text-[var(--mute)] font-medium w-5 text-center">
                  {idx + 1}
                </span>
                <input
                  type="text"
                  placeholder="Item name…"
                  value={row.name}
                  onChange={(e) => updateRow(row.id, 'name', e.target.value)}
                  className="flex-1 text-[14px]"
                />
                <button
                  onClick={() => removeRow(row.id)}
                  className="w-7 h-7 flex items-center justify-center text-[var(--mute)] active:text-[var(--neg)] transition-colors"
                  aria-label="Remove row"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="M12 4L4 12M4 4l8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                </button>
              </div>

              <div className="flex gap-2 ml-7">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="₹ Estimate"
                  value={row.budgetRupees}
                  onChange={(e) => updateRow(row.id, 'budgetRupees', e.target.value)}
                  className="flex-1 num text-[14px]"
                />
                <select
                  value={row.kind}
                  onChange={(e) => updateRow(row.id, 'kind', e.target.value as PlanItem['kind'])}
                  className="flex-1 text-[13px]"
                >
                  <option value="daily">Daily</option>
                  <option value="fixed">Fixed</option>
                  <option value="reserve">Occasional</option>
                </select>
              </div>
            </div>
          ))}
        </div>

        {/* Add item */}
        <button
          onClick={addRow}
          className="flex items-center justify-center gap-2 py-3 rounded-2xl border-2 border-dashed border-[var(--line)] text-[14px] font-semibold text-[var(--mute)] active:border-[var(--brand)] active:text-[var(--brand)] transition-colors"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          Add item
        </button>

        {/* Preview card */}
        {inHandPaise > 0 && (
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl px-4 py-4 card-shadow">
            <h3 className="text-[13px] font-semibold text-[var(--mute)] uppercase tracking-wide mb-3">
              Preview
            </h3>
            <div className="flex flex-col gap-2">
              <div className="flex justify-between">
                <span className="text-[13px] text-[var(--mute)]">Money in hand</span>
                <span className="text-[14px] font-semibold num">{fmt(inHandPaise)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[13px] text-[var(--mute)]">Total estimates</span>
                <span className="text-[14px] font-semibold num">{fmt(totalEstimates)}</span>
              </div>
              <div className="border-t border-[var(--line)] my-1" />
              <div className="flex justify-between">
                <span className="text-[14px] font-semibold text-[var(--ink)]">
                  Estimated saving
                </span>
                <span
                  className={clsx(
                    'text-[16px] font-bold num',
                    saveNeg ? 'text-[var(--neg)]' : 'text-[var(--pos)]',
                  )}
                >
                  {fmt(saving)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Shortfall error */}
        {submitted && saveNeg && (
          <div className="bg-[#FDECEA] border border-[var(--neg)]/20 rounded-xl px-4 py-3 text-[13px] text-[var(--neg)] leading-snug">
            Your estimates exceed your available money by {fmt(Math.abs(saving))}.
            Reduce estimates or save with this shortfall.
          </div>
        )}

        {/* API error */}
        {createMut.isError && (
          <p className="text-[13px] text-[var(--neg)]">
            {createMut.error instanceof Error
              ? createMut.error.message
              : 'Failed to create plan.'}
          </p>
        )}

        {/* Buttons */}
        <div className="flex flex-col gap-2">
          <button
            onClick={() => handleSave(false)}
            disabled={createMut.isPending}
            className={clsx(
              'w-full py-3.5 rounded-xl text-[15px] font-semibold transition-all',
              createMut.isPending
                ? 'bg-[var(--line)] text-[var(--mute)] cursor-not-allowed'
                : 'bg-[var(--brand)] text-white active:scale-[0.98]',
            )}
          >
            {createMut.isPending ? 'Creating…' : 'Save plan'}
          </button>

          {submitted && saveNeg && (
            <button
              onClick={() => handleSave(true)}
              disabled={createMut.isPending}
              className="w-full py-3.5 rounded-xl text-[15px] font-semibold border border-[var(--neg)]/30 text-[var(--neg)] active:bg-[#FDECEA] transition-colors"
            >
              Save with shortfall
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Existing plan view ───────────────────────────────────────────────────────

interface ExistingPlanProps {
  plan: MonthlyPlan;
  allPlans: MonthlyPlan[];
  transactions: Transaction[];
  onViewApprovals: () => void;
}

function ExistingPlan({
  plan,
  allPlans,
  transactions,
  onViewApprovals,
}: ExistingPlanProps) {
  const qc = useQueryClient();
  const { showToast } = useUIStore();
  const mk = plan.month_key;
  const [addItemOpen, setAddItemOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<PlanItem | null>(null);
  const [recordPlan, setRecordPlan] = useState<MonthlyPlan | null>(null);
  const [closeOpen, setCloseOpen] = useState(false);
  const todayDate = today();

  // Check if mid-month
  const isMidMonth = (() => {
    const created = new Date(plan.created_at);
    const monthStart = new Date(`${mk}-01T00:00:00`);
    return created > monthStart;
  })();

  const es = startES(plan);
  const appES = approvedES(plan);
  const forecast = forecastES(plan, transactions, todayDate);
  const pendingCount = plan.pending_changes.length;

  // Closed plans (previous months)
  const closedPlans = allPlans.filter((p) => p.is_closed && p.month_key !== mk);

  // Remove item mutation
  const removeMut = useMutation({
    mutationFn: (itemId: number) => plansApi.removeItem(mk, itemId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['plan', mk] });
      showToast('Item removed');
    },
  });

  const toggleMut = useMutation({
    mutationFn: (itemId: number) => plansApi.toggleDone(mk, itemId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['plan', mk] });
    },
  });

  return (
    <>
      <div className="flex-1 overflow-y-auto overscroll-contain pb-6">
        {/* Month header */}
        <div className="flex items-center justify-between px-4 pt-5 pb-3">
          <h1 className="text-[20px] font-bold text-[var(--ink)]">
            {mLabel(mk)}
          </h1>
          <div className="flex items-center gap-2">
            {pendingCount > 0 && (
              <button
                onClick={onViewApprovals}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold bg-[var(--amtint)] text-[#8A5F00] active:scale-95 transition-transform"
              >
                <span className="w-4 h-4 bg-[var(--amber)] text-white rounded-full text-[10px] flex items-center justify-center">
                  {pendingCount}
                </span>
                Approvals
              </button>
            )}
            <button
              onClick={() => setAddItemOpen(true)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-full text-[13px] font-semibold bg-[var(--tint)] text-[var(--brand)] active:scale-95 transition-transform"
            >
              <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
                <path d="M6.5 1v11M1 6.5h11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              Item
            </button>
          </div>
        </div>

        {/* Summary card */}
        <div className="mx-4 mb-4 bg-[var(--card)] border border-[var(--line)] rounded-2xl px-4 py-4 card-shadow">
          <div className="flex items-center gap-3 mb-3">
            <div className="flex-1">
              <p className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-0.5">
                Money in hand
              </p>
              <p className="text-[18px] font-bold num text-[var(--ink)]">
                {fmt(plan.income_paise)}
              </p>
            </div>
            {plan.is_closed && (
              <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--tint)] text-[var(--brand)]">
                Closed
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 border-t border-[var(--line)] pt-3">
            <div>
              <p className="text-[10px] font-medium text-[var(--mute)] uppercase tracking-wide mb-0.5">
                Estimates
              </p>
              <p className="text-[14px] font-bold num text-[var(--ink)]">
                {short(plan.total_budget_paise)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-medium text-[var(--mute)] uppercase tracking-wide mb-0.5">
                Saving start
              </p>
              <p
                className={clsx(
                  'text-[14px] font-bold num',
                  es >= 0 ? 'text-[var(--pos)]' : 'text-[var(--neg)]',
                )}
              >
                {short(es)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-medium text-[var(--mute)] uppercase tracking-wide mb-0.5">
                Forecast
              </p>
              <p
                className={clsx(
                  'text-[14px] font-bold num',
                  forecast >= 0 ? 'text-[var(--pos)]' : 'text-[var(--neg)]',
                )}
              >
                {short(forecast)}
              </p>
            </div>
          </div>

          {/* Approved ES if different from start */}
          {appES !== es && (
            <div className="border-t border-[var(--line)] mt-3 pt-3 flex items-center justify-between">
              <p className="text-[12px] text-[var(--mute)]">Approved ES</p>
              <p
                className={clsx(
                  'text-[13px] font-semibold num',
                  appES >= 0 ? 'text-[var(--pos)]' : 'text-[var(--neg)]',
                )}
              >
                {fmt(appES)}
              </p>
            </div>
          )}
        </div>

        {/* Alerts */}
        {plan.alerts.map((alert, i) => (
          <div
            key={i}
            className={clsx(
              'mx-4 mb-3 rounded-xl px-4 py-3 flex gap-3',
              alert.type === 'warning'
                ? 'bg-[var(--amtint)] border border-[var(--amber)]'
                : alert.type === 'error'
                ? 'bg-[#FDECEA] border border-[var(--neg)]/20'
                : 'bg-[var(--tint)] border border-[var(--brand)]/20',
            )}
          >
            <p className="text-[13px] text-[var(--ink)] leading-snug">{alert.message}</p>
          </div>
        ))}

        {/* Items list */}
        {plan.items.length > 0 && (
          <div className="px-4 flex flex-col gap-3 mb-4">
            {plan.items.map((item) => (
              <div key={item.id}>
                <button
                  onClick={() => setDetailItem(item)}
                  className="w-full text-left"
                >
                  <ItemCard item={item} />
                </button>
                {/* Quick action row */}
                <div className="flex items-center gap-2 mt-1.5 px-1">
                  <button
                    onClick={() => toggleMut.mutate(item.id)}
                    disabled={toggleMut.isPending}
                    className="text-[12px] font-medium text-[var(--brand)] active:opacity-70"
                  >
                    {item.is_done ? 'Reopen' : item.kind === 'fixed' ? 'Mark paid' : 'Mark complete'}
                  </button>
                  <span className="text-[var(--line)]">·</span>
                  <button
                    onClick={() => setDetailItem(item)}
                    className="text-[12px] font-medium text-[var(--mute)] active:opacity-70"
                  >
                    Detail
                  </button>
                  <span className="text-[var(--line)]">·</span>
                  <button
                    onClick={() => {
                      if (confirm(`Remove "${item.name}"?`)) removeMut.mutate(item.id);
                    }}
                    className="text-[12px] font-medium text-[var(--neg)] active:opacity-70"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty items state */}
        {plan.items.length === 0 && (
          <div className="mx-4 mb-4 bg-[var(--card)] border border-[var(--line)] rounded-2xl px-4 py-6 text-center card-shadow">
            <p className="text-[13px] text-[var(--mute)] mb-3">
              No estimate items yet.
            </p>
            <button
              onClick={() => setAddItemOpen(true)}
              className="text-[13px] font-semibold text-[var(--brand)]"
            >
              + Add first item
            </button>
          </div>
        )}

        {/* Exceeded records */}
        {plan.exceeded.length > 0 && (
          <div className="px-4 mb-4">
            <h2 className="text-[13px] font-semibold text-[var(--neg)] uppercase tracking-wide mb-3">
              Exceeded items
            </h2>
            <div className="flex flex-col gap-2">
              {plan.exceeded.map((e) => (
                <div
                  key={e.item_id}
                  className="bg-[#FDECEA] border border-[var(--neg)]/20 rounded-xl px-4 py-3 flex items-center justify-between"
                >
                  <span className="text-[13px] font-medium text-[var(--ink)]">
                    {e.item_name}
                  </span>
                  <span className="text-[13px] font-semibold text-[var(--neg)] num">
                    +{fmt(e.over_paise)} over
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Close month button */}
        {!plan.is_closed && (
          <div className="px-4 mb-4">
            <button
              onClick={() => setCloseOpen(true)}
              className="w-full py-3 rounded-2xl border border-dashed border-[var(--line)] text-[14px] font-semibold text-[var(--mute)] active:border-[var(--brand)] active:text-[var(--brand)] transition-colors"
            >
              Close {mLabel(mk)}
            </button>
          </div>
        )}

        {/* Previous month records */}
        {closedPlans.length > 0 && (
          <div className="px-4">
            <h2 className="text-[13px] font-semibold text-[var(--mute)] uppercase tracking-wide mb-3">
              Month records
            </h2>
            <div className="flex flex-col gap-2">
              {closedPlans.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setRecordPlan(p)}
                  className="w-full bg-[var(--card)] border border-[var(--line)] rounded-2xl px-4 py-3 flex items-center justify-between card-shadow active:scale-[0.99] transition-transform"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-semibold text-[var(--ink)]">
                      {mLabel(p.month_key)}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--tint)] text-[var(--brand)]">
                      Closed
                    </span>
                  </div>
                  <div className="text-right">
                    {p.actual_saving_paise !== null ? (
                      <p
                        className={clsx(
                          'text-[13px] font-semibold num',
                          p.actual_saving_paise >= 0 ? 'text-[var(--pos)]' : 'text-[var(--neg)]',
                        )}
                      >
                        {fmt(p.actual_saving_paise)} saved
                      </p>
                    ) : (
                      <p className="text-[13px] text-[var(--mute)]">View record</p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Sheets */}
      <ItemFormSheet
        open={addItemOpen}
        onClose={() => setAddItemOpen(false)}
        monthKey={mk}
        isMidMonth={isMidMonth}
      />

      {detailItem && (
        <ItemDetailSheet
          open={!!detailItem}
          onClose={() => setDetailItem(null)}
          item={detailItem}
          plan={plan}
        />
      )}

      {recordPlan && (
        <RecordSheet
          open={!!recordPlan}
          onClose={() => setRecordPlan(null)}
          plan={recordPlan}
        />
      )}

      <CloseMonthSheet
        open={closeOpen}
        onClose={() => setCloseOpen(false)}
        plan={plan}
        transactions={transactions}
      />
    </>
  );
}

// ─── Plan screen root ─────────────────────────────────────────────────────────

export default function Plan() {
  const [viewMode, setViewMode] = useState<ViewMode>('plan');
  const todayDate = today();
  const mk = mkOf(todayDate);

  // Current month plan
  const planQuery = useQuery<MonthlyPlan | null>({
    queryKey: ['plan', mk],
    queryFn: async () => {
      try {
        return await plansApi.get(mk);
      } catch {
        return null;
      }
    },
  });

  // All plans (for month records)
  const allPlansQuery = useQuery<MonthlyPlan[]>({
    queryKey: ['plans'],
    queryFn: () => plansApi.list(),
    staleTime: 60_000,
  });

  // Transactions for current month (for forecast)
  const txQuery = useQuery<Transaction[]>({
    queryKey: ['transactions', 'month', mk],
    queryFn: () =>
      txApi.list({
        from: `${mk}-01`,
        to: `${mk}-31`,
        limit: 500,
      }),
    enabled: !!planQuery.data,
    staleTime: 30_000,
  });

  const plan = planQuery.data ?? null;
  const allPlans = allPlansQuery.data ?? [];
  const transactions = txQuery.data ?? [];

  if (planQuery.isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-[var(--brand)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (viewMode === 'approvals') {
    return (
      <ApprovalsView
        plans={allPlans}
        transactions={transactions}
        onBack={() => setViewMode('plan')}
      />
    );
  }

  if (!plan) {
    // No plan for this month
    const previousMk = addMonth(mk, -1);
    const previousPlan = allPlans.find((p) => p.month_key === previousMk) ?? null;

    return (
      <CreatePlanForm
        monthKey={mk}
        previousPlan={previousPlan}
        onCreated={() => planQuery.refetch()}
      />
    );
  }

  return (
    <ExistingPlan
      plan={plan}
      allPlans={allPlans}
      transactions={transactions}
      onViewApprovals={() => setViewMode('approvals')}
    />
  );
}
