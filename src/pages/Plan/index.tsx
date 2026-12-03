import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { plans as plansApi, transactions as txApi } from '../../lib/api';
import {
  fmt,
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
  evalExpr,
} from '../../lib/calc';
import { Numpad } from '../../components/ui';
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
  const [inHandExpr, setInHandExpr] = useState('');
  const [rows, setRows] = useState<EstimateRow[]>([
    { id: crypto.randomUUID(), name: '', budgetRupees: '', kind: 'reserve' },
  ]);
  const [submitted, setSubmitted] = useState(false);

  const inHandRaw = inHandExpr.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/');
  const inHandPaise = inHandExpr ? Math.round(Math.abs(evalExpr(inHandRaw)) * 100) : 0;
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
    <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
      <div className="ph"><h2>Plan {mLabel(monthKey)}</h2></div>

      <small style={{ display: 'block', color: 'var(--mute)', fontSize: 12, padding: '0 0 2px' }}>Total money in hand now (₹)</small>
      <Numpad
        expr={inHandExpr}
        txType="income"
        onChange={setInHandExpr}
        onConfirm={() => {}}
      />
      <p className="muted" style={{ marginTop: 6 }}>Count only money you hold now. Unpaid card dues go in the list as an item.</p>
      {submitted && inHandPaise === 0 && <p className="err">Enter the total amount you have available.</p>}

      <div className="sh">
        <h3>Estimate list</h3>
        <span>
          {previousPlan && (
            <button className="btn sm ghost" onClick={() => setRows(previousPlan.items.map((item) => ({ id: crypto.randomUUID(), name: item.name, budgetRupees: paiseToRupeeStr(item.budget_paise), kind: item.kind })))}>
              Copy {mLabel(addMonth(monthKey, -1))}
            </button>
          )}
        </span>
      </div>

      <div className="list gap">
        {rows.map((row) => (
          <div className="card grid2 pi" key={row.id}>
            <label className="f" htmlFor={`rn-${row.id}`}>
              Name
              <input id={`rn-${row.id}`} type="text" placeholder="Food, Rent…" value={row.name} onChange={(e) => updateRow(row.id, 'name', e.target.value)} />
            </label>
            <label className="f" htmlFor={`rb-${row.id}`}>
              Estimate (₹)
              <input id={`rb-${row.id}`} type="number" min="0" step="0.01" inputMode="decimal" placeholder="0" value={row.budgetRupees} onChange={(e) => updateRow(row.id, 'budgetRupees', e.target.value)} />
            </label>
            <label className="f" htmlFor={`rk-${row.id}`}>
              Type
              <select id={`rk-${row.id}`} value={row.kind} onChange={(e) => updateRow(row.id, 'kind', e.target.value as PlanItem['kind'])}>
                <option value="daily">Daily</option>
                <option value="fixed">Fixed, paid once</option>
                <option value="reserve">Occasional</option>
              </select>
            </label>
            <span />
            <div style={{ gridColumn: '1/-1', display: 'flex', justifyContent: 'flex-end' }}>
              <button className="link" style={{ color: 'var(--neg)' }} onClick={() => removeRow(row.id)}>Remove</button>
            </div>
          </div>
        ))}
      </div>

      <button className="btn ghost wide" onClick={addRow}>+ Add item</button>

      <div className="card tint">
        <div className="kv"><span>Total estimates</span><b>{fmt(totalEstimates)}</b></div>
        <div className="kv"><span>Estimated saving will be</span><b className={saveNeg ? 'neg' : ''}>{fmt(saving)}{saveNeg ? ' shortfall' : ''}</b></div>
      </div>

      {submitted && saveNeg && (
        <p className="err">Estimates exceed money by {fmt(Math.abs(saving))}. Reduce estimates or save with shortfall.</p>
      )}

      {createMut.isError && (
        <p className="err">{createMut.error instanceof Error ? createMut.error.message : 'Failed to create plan.'}</p>
      )}

      <button className="btn wide" onClick={() => handleSave(submitted && saveNeg)} disabled={createMut.isPending}>
        {createMut.isPending ? 'Creating…' : submitted && saveNeg ? 'Save with shortfall' : 'Save plan'}
      </button>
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
  onViewApprovals: _onViewApprovals,
}: ExistingPlanProps) {
  const qc = useQueryClient();
  const { showToast } = useUIStore();
  const mk = plan.month_key;
  const [addItemOpen, setAddItemOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<PlanItem | null>(null);
  const [recordPlan, setRecordPlan] = useState<MonthlyPlan | null>(null);
  const [closeOpen, setCloseOpen] = useState(false);
  const [editInHand, setEditInHand] = useState(false);
  const [inHandExpr, setInHandExpr] = useState('');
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

  // Closed plans (previous months)
  const closedPlans = allPlans.filter((p) => p.is_closed && p.month_key !== mk);

  const toggleMut = useMutation({
    mutationFn: (itemId: string) => plansApi.toggleDone(mk, itemId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['plan', mk] });
    },
  });

  const inHandRaw = inHandExpr.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/');
  const newInHandPaise = inHandExpr ? Math.round(Math.abs(evalExpr(inHandRaw)) * 100) : 0;

  const updateInHandMut = useMutation({
    mutationFn: (paise: number) => plansApi.update(mk, { income_paise: paise }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['plan', mk] });
      showToast('Money in hand updated');
      setEditInHand(false);
      setInHandExpr('');
    },
  });

  // Format saved-at date as "1 Nov"
  const savedDate = new Date(plan.created_at);
  const dLabel = `${savedDate.getDate()} ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][savedDate.getMonth()]}`;

  return (
    <>
      <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
        {/* Month header */}
        <div className="ph">
          <h2>{mLabel(mk)} plan</h2>
          <button className="btn sm" onClick={() => setAddItemOpen(true)}>+ Item</button>
        </div>

        {/* Summary card */}
        <div className="card">
          {editInHand ? (
            <>
              <small style={{ color: 'var(--mute)', fontSize: 12 }}>New money in hand (₹)</small>
              <Numpad
                expr={inHandExpr}
                txType="income"
                onChange={setInHandExpr}
                onConfirm={() => { if (newInHandPaise > 0) updateInHandMut.mutate(newInHandPaise); }}
              />
              <div className="acts">
                <button className="btn sm ghost" onClick={() => { setEditInHand(false); setInHandExpr(''); }}>Cancel</button>
                <button className="btn sm" onClick={() => { if (newInHandPaise > 0) updateInHandMut.mutate(newInHandPaise); }} disabled={updateInHandMut.isPending || newInHandPaise === 0}>
                  {updateInHandMut.isPending ? 'Saving…' : 'Save'}
                </button>
              </div>
            </>
          ) : (
            <div className="kv">
              <span>Money in hand on {dLabel}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <b>{fmt(plan.income_paise)}</b>
                <button className="link" style={{ fontSize: 12 }} onClick={() => { setInHandExpr(String(plan.income_paise / 100)); setEditInHand(true); }}>Edit</button>
              </span>
            </div>
          )}
          <div className="kv"><span>Estimates at start</span><b>{fmt(plan.total_budget_paise)}</b></div>
          <div className="kv"><span>Saving when plan was saved</span><b>{fmt(es)}</b></div>
          {appES !== es && (
            <div className="kv"><span>Approved saving</span><b>{fmt(appES)}</b></div>
          )}
          {!plan.is_closed && (
            <div className="kv"><span>Forecast at month end</span><b>{fmt(forecast)}</b></div>
          )}
        </div>

        {/* Items list */}
        <div className="list gap">
          {plan.items.length === 0 ? (
            <div className="none">
              <p>No estimate items yet.</p>
              <button className="btn sm" onClick={() => setAddItemOpen(true)}>+ Add item</button>
            </div>
          ) : (
            plan.items.map((item) => (
              <div className="card" key={item.id}>
                <ItemCard item={item} onPress={() => setDetailItem(item)} />
                <div className="acts">
                  {item.is_done ? (
                    <button className="btn sm ghost" onClick={() => toggleMut.mutate(item.id)} disabled={toggleMut.isPending}>Reopen</button>
                  ) : (
                    <button className="btn sm" onClick={() => toggleMut.mutate(item.id)} disabled={toggleMut.isPending}>
                      {item.kind === 'fixed' ? 'Mark paid' : 'Mark complete'}
                    </button>
                  )}
                  <button className="btn sm ghost" onClick={() => setDetailItem(item)}>Edit</button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Close month */}
        {!plan.is_closed && (
          <button className="btn ghost wide" onClick={() => setCloseOpen(true)}>Close {mLabel(mk)}</button>
        )}

        {/* Exceeded records */}
        <div className="sh"><h3>Exceeded records</h3></div>
        {plan.exceeded.length > 0 ? (
          <div className="list">
            {plan.exceeded.map((r) => (
              <div className="row static" key={r.item_id}>
                <span className="av" style={{ background: 'var(--neg)', color: '#fff' }}>!</span>
                <span className="mid">
                  <b>{r.item_name}</b>
                  <small>Budget {fmt(r.budget_paise)} · spent {fmt(r.spent_paise)}</small>
                </span>
                <span className="amt expense">{fmt(r.over_paise)} over</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="none"><p>No item has exceeded its estimate.</p></div>
        )}

        {/* Month records */}
        <div className="sh"><h3>Month records</h3></div>
        <div className="list">
          {closedPlans.length > 0 ? closedPlans.map((p) => (
            <button key={p.id} className="row" onClick={() => setRecordPlan(p)}>
              <span className="av">▤</span>
              <span className="mid">
                <b>{mLabel(p.month_key)}</b>
                <small>Estimated {fmt(p.total_budget_paise)} · spent {fmt(p.total_spent_paise)}{p.pending_changes.length > 0 ? ' · approval pending' : ''}</small>
              </span>
              <span className="amt">{fmt(p.approved_es_paise ?? p.actual_saving_paise ?? p.estimated_saving_paise)}</span>
            </button>
          )) : (
            <div className="none"><p>Closed months appear here.</p></div>
          )}
        </div>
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
    return <p className="none">Loading…</p>;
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
