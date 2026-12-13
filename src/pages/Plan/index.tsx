import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { plans as plansApi } from '../../lib/api';
import { invalidatePlan } from '../../lib/queryKeys';
import {
  fmt,
  today,
  mkOf,
  mLabel,
  addMonth,
  dLabel,
} from '../../lib/format';
import {
  previewSaving,
  rupeeInputToPaise,
  signedRupeeInputToPaise,
  paiseToRupeeStr,
} from '../../lib/calc';
import { entryErrorMessage } from '../../lib/entryErrors';
import { useUIStore } from '../../store';
import ItemCard from '../../components/entries/ItemCard';
import ItemFormSheet from './ItemFormSheet';
import ItemDetailSheet from './ItemDetailSheet';
import RecordSheet from './RecordSheet';
import CloseMonthSheet from './CloseMonthSheet';
import UnclosedMonths from './UnclosedMonths';
import ApprovalsView from './ApprovalsView';
import { suggestFor, type Suggestion } from '../../lib/suggest';
import type { MonthlyPlan, PlanItem } from '../../types';
import PendingDaysWarning from '../../components/PendingDaysWarning';

// ─── Shared helpers ───────────────────────────────────────────────────────────

type ViewMode = 'plan' | 'approvals';

// ─── Create plan form ─────────────────────────────────────────────────────────

interface EstimateRow {
  id: string;
  name: string;
  budgetRupees: string;
  kind: PlanItem['kind'];
  due: string;
  /** HIS-41: suggested estimate from the last 3 months (copied rows only) */
  suggestion?: Suggestion;
  /** HIS-44: copied from a hidden item, stays hidden in the new month */
  hidden?: boolean;
}

const blankRow = (): EstimateRow => ({ id: crypto.randomUUID(), name: '', budgetRupees: '', kind: 'reserve', due: '' });

/** HIS-29: a row is empty (ignored), complete, or has a problem the user must fix. */
function rowProblem(r: EstimateRow): string | null {
  const named = !!r.name.trim();
  const paise = rupeeInputToPaise(r.budgetRupees);
  if (!named && !r.budgetRupees.trim()) return null;
  if (!named) return 'Give this item a name.';
  if (r.name.trim().length > 60) return 'Name is at most 60 characters.';
  if (paise <= 0) return 'The estimate must be above zero.';
  if (r.kind === 'fixed') {
    const d = Number(r.due);
    if (!Number.isInteger(d) || d < 1 || d > 31) return 'Enter the due day (1–31).';
  }
  return null;
}

interface CreatePlanFormProps {
  monthKey: string;
  previousPlan: MonthlyPlan | null;
  allPlans: MonthlyPlan[];
  onCreated: () => void;
}

function CreatePlanForm({ monthKey, previousPlan, allPlans, onCreated }: CreatePlanFormProps) {
  const qc = useQueryClient();
  const { showToast, setTab, setSub } = useUIStore();
  const [rows, setRows] = useState<EstimateRow[]>([blankRow()]);
  const [submitted, setSubmitted] = useState(false);

  // Decision 05 Dec 2026: money in hand = all accounts when the month starts (no free entry).
  const moneyQuery = useQuery({
    queryKey: ['money-in-hand', monthKey],
    queryFn: () => plansApi.moneyInHand(monthKey),
    refetchOnMount: 'always',
  });
  const inHandPaise = moneyQuery.data ?? 0;

  const filled = rows.filter((r) => r.name.trim() || r.budgetRupees.trim());
  const problems = rows.map(rowProblem);
  const hasProblem = problems.some(Boolean);
  const rowPaises = filled.map((r) => rupeeInputToPaise(r.budgetRupees));
  const totalEstimates = rowPaises.reduce((s, v) => s + v, 0);
  const saving = previewSaving(inHandPaise, rowPaises);
  const saveNeg = saving < 0;

  const createMut = useMutation({
    mutationFn: (data: Parameters<typeof plansApi.create>[0]) =>
      plansApi.create(data),
    onSuccess: () => {
      void invalidatePlan(qc, monthKey);
      showToast(`${mLabel(monthKey)} plan created`);
      onCreated();
    },
    onError: () => { void moneyQuery.refetch(); },
  });

  const handleSave = (force = false) => {
    setSubmitted(true);
    if (!moneyQuery.isSuccess || hasProblem) return;
    if (!force && saveNeg) return; // show shortfall warning first
    createMut.mutate({
      month_key: monthKey,
      income_paise: inHandPaise,
      items: filled.map((r) => ({
        name: r.name.trim(),
        kind: r.kind,
        budget_paise: rupeeInputToPaise(r.budgetRupees),
        due: r.kind === 'fixed' ? Number(r.due) : null,
        hidden: !!r.hidden,
      })),
    });
  };

  /** Copy last month's list; with `useSuggested`, each estimate is the suggested one (HIS-41). */
  const copyLast = (useSuggested = false) => {
    if (!previousPlan) return;
    setRows(previousPlan.items.filter((i) => !i.removed).map((item) => {
      const suggestion = suggestFor(monthKey, item, allPlans);
      return {
        id: crypto.randomUUID(), name: item.name,
        budgetRupees: paiseToRupeeStr(useSuggested ? suggestion.paise : item.budget_paise),
        kind: item.kind, due: item.kind === 'fixed' && item.due ? String(item.due) : '', suggestion,
        hidden: !!item.hidden,
      };
    }));
  };

  const removeRow = (id: string) =>
    setRows((r) => (r.length > 1 ? r.filter((row) => row.id !== id) : [blankRow()]));

  const updateRow = (id: string, key: keyof EstimateRow, val: string) =>
    setRows((r) => r.map((row) => (row.id === id ? { ...row, [key]: val } : row)));

  return (
    <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
      <div className="ph"><h2>Plan {mLabel(monthKey)}</h2></div>
      <p className="muted">Entries for {mLabel(monthKey)} can be added once this plan is saved.</p>

      <div className="card tint">
        <div className="kv">
          <span>Money in hand<small>All your accounts on 1 {mLabel(monthKey)}</small></span>
          <b>{moneyQuery.isSuccess ? fmt(inHandPaise) : moneyQuery.isError ? '—' : '…'}</b>
        </div>
        <p className="muted" style={{ marginTop: 6 }}>
          Comes from your account balances. If it is wrong, correct the balances first.{' '}
          <button className="link" onClick={() => { setTab('more'); setSub('accounts'); }}>Open Accounts</button>
        </p>
        {moneyQuery.isError && (
          <p className="err">Couldn't load your balances. <button className="link" onClick={() => moneyQuery.refetch()}>Retry</button></p>
        )}
      </div>

      <div className="sh">
        <h3>Estimate list</h3>
        <span>
          {previousPlan && (
            <>
              <button className="btn sm ghost" onClick={() => copyLast(false)}>
                Copy {mLabel(addMonth(monthKey, -1))}
              </button>{' '}
              <button className="btn sm ghost" onClick={() => copyLast(true)}>Use suggestions</button>
            </>
          )}
        </span>
      </div>

      <div className="list gap">
        {rows.map((row, i) => (
          <div className="card grid2 pi" key={row.id}>
            <label className="f" htmlFor={`rn-${row.id}`}>
              Name
              <input id={`rn-${row.id}`} type="text" maxLength={60} placeholder="Food, Rent…" value={row.name} onChange={(e) => updateRow(row.id, 'name', e.target.value)} />
            </label>
            <label className="f" htmlFor={`rb-${row.id}`}>
              Estimate (₹)
              <input id={`rb-${row.id}`} type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="0" value={row.budgetRupees} onChange={(e) => updateRow(row.id, 'budgetRupees', e.target.value)} />
            </label>
            <label className="f" htmlFor={`rk-${row.id}`}>
              Type
              <select id={`rk-${row.id}`} value={row.kind} onChange={(e) => updateRow(row.id, 'kind', e.target.value as PlanItem['kind'])}>
                <option value="daily">Daily</option>
                <option value="fixed">Fixed, paid once</option>
                <option value="reserve">Occasional</option>
              </select>
            </label>
            {row.kind === 'fixed' ? (
              <label className="f" htmlFor={`rd-${row.id}`}>
                Due day
                <input id={`rd-${row.id}`} type="number" min="1" max="31" inputMode="numeric" placeholder="1–31" value={row.due} onChange={(e) => updateRow(row.id, 'due', e.target.value)} />
              </label>
            ) : <span />}
            {row.hidden && (
              <p className="muted" style={{ gridColumn: '1/-1', margin: 0 }}><span className="hid">Hidden</span> Not counted in any total.</p>
            )}
            {row.suggestion && row.suggestion.months > 0 && (
              <p className="muted" style={{ gridColumn: '1/-1', margin: 0 }}>
                Suggested {fmt(row.suggestion.paise)} (median of {row.suggestion.months} month{row.suggestion.months === 1 ? '' : 's'})
                {rupeeInputToPaise(row.budgetRupees) !== row.suggestion.paise && (
                  <>{' '}<button className="link" onClick={() => updateRow(row.id, 'budgetRupees', paiseToRupeeStr(row.suggestion!.paise))}>Use</button></>
                )}
                {row.suggestion.flagged && <span className="hid" style={{ marginLeft: 6 }}>Exceeded in 2 of last 3 months</span>}
              </p>
            )}
            {submitted && problems[i] && <p className="err" style={{ gridColumn: '1/-1' }}>{problems[i]}</p>}
            <div style={{ gridColumn: '1/-1', display: 'flex', justifyContent: 'flex-end' }}>
              <button className="link" style={{ color: 'var(--neg)' }} onClick={() => removeRow(row.id)}>Remove</button>
            </div>
          </div>
        ))}
      </div>

      <button className="btn ghost wide" onClick={() => setRows((r) => [...r, blankRow()])}>+ Add item</button>

      <div className="card tint">
        <div className="kv"><span>Total estimates</span><b>{fmt(totalEstimates)}</b></div>
        <div className="kv"><span>Estimated saving will be</span><b className={saveNeg ? 'neg' : ''}>{fmt(saving)}{saveNeg ? ' shortfall' : ''}</b></div>
      </div>

      {submitted && saveNeg && !hasProblem && (
        <p className="err">Estimates exceed money by {fmt(Math.abs(saving))}. Reduce estimates or save with shortfall.</p>
      )}

      {createMut.isError && <p className="err">{entryErrorMessage(createMut.error, 'Failed to create plan.')}</p>}

      <button className="btn wide" onClick={() => handleSave(submitted && saveNeg)} disabled={createMut.isPending || !moneyQuery.isSuccess}>
        {createMut.isPending ? 'Creating…' : submitted && saveNeg && !hasProblem ? 'Save with shortfall' : 'Save plan'}
      </button>
    </div>
  );
}

// ─── Existing plan view ───────────────────────────────────────────────────────

interface ExistingPlanProps {
  plan: MonthlyPlan;
  allPlans: MonthlyPlan[];
  onViewApprovals: () => void;
}

function ExistingPlan({
  plan,
  allPlans,
  onViewApprovals: _onViewApprovals,
}: ExistingPlanProps) {
  const qc = useQueryClient();
  const { showToast } = useUIStore();
  const mk = plan.month_key;
  const [addItemOpen, setAddItemOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<PlanItem | null>(null);
  const [recordPlan, setRecordPlan] = useState<MonthlyPlan | null>(null);
  const [closeOpen, setCloseOpen] = useState(false);

  // Check if mid-month
  // created_at is the server's saved_at ("YYYY-MM-DD"); compare calendar dates, not instants.
  const savedOn = (plan.created_at ?? '').slice(0, 10);
  const isMidMonth = !!savedOn && savedOn > `${mk}-01`;

  const appES = plan.approved_es_paise ?? plan.start_es_paise;
  const forecast = plan.forecast_saving_paise;

  // Closed plans (previous months)
  const closedPlans = allPlans.filter((p) => p.is_closed && p.month_key !== mk);

  const toggleMut = useMutation({
    mutationFn: (itemId: string) => plansApi.toggleDone(mk, itemId),
    onSuccess: () => {
      void invalidatePlan(qc, mk);
    },
  });

  // HIS-29/30: money in hand follows the accounts. When the balances at the month start were
  // corrected, the new figure can be taken over; the difference waits for approval (HIS-35).
  const moneyQuery = useQuery({
    queryKey: ['money-in-hand', mk],
    queryFn: () => plansApi.moneyInHand(mk),
    enabled: !plan.is_closed,
    refetchOnMount: 'always',
  });
  const accountsMoney = moneyQuery.data;
  const moneyDiffers = !plan.is_closed && accountsMoney !== undefined && accountsMoney !== plan.income_paise;
  void moneyDiffers;   // used by the "Use ₹X" note, turned off for now (08 Dec 2026)

  // Decision 07 Dec 2026: money in hand can be edited to any amount, applied at once
  const [editMoney, setEditMoney] = useState(false);
  const [moneyText, setMoneyText] = useState('');
  const updateInHandMut = useMutation({
    mutationFn: async (paise: number) => {
      const updated = await plansApi.update(mk, { income_paise: paise });
      // Phone testing 07 Dec 2026: the user chose this figure, so it applies at once
      const chg = updated.pending_changes.find((c) => c.id === 'm:plan');
      if (chg) await plansApi.approve(mk, [chg]);
    },
    onSuccess: () => {
      void invalidatePlan(qc, mk);
      showToast('Money in hand updated. Estimated saving and forecast now use it.');
    },
    onError: (e) => { void moneyQuery.refetch(); showToast(entryErrorMessage(e, 'Could not update money in hand.')); },
  });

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
          {editMoney ? (
            <div className="money-edit">
              <label className="f" htmlFor="mih-edit">Money in hand (₹)
                <input id="mih-edit" type="text" inputMode="decimal" autoFocus
                  value={moneyText} onChange={(e) => setMoneyText(e.target.value)} />
              </label>
              <div className="row-btns">
                <button className="btn sm ghost" onClick={() => setEditMoney(false)} disabled={updateInHandMut.isPending}>Cancel</button>
                <button className="btn sm" disabled={updateInHandMut.isPending || !/^\s*-?\d*(\.\d*)?\s*$/.test(moneyText) || !/\d/.test(moneyText)}
                  onClick={() => updateInHandMut.mutate(signedRupeeInputToPaise(moneyText), { onSuccess: () => setEditMoney(false) })}>
                  {updateInHandMut.isPending ? 'Saving…' : 'Save'}
                </button>
              </div>
            </div>
          ) : (
            <div className="kv">
              <span>Money in hand</span>
              <span className="kv-end">
                <b>{fmt(plan.income_paise)}</b>
                {/* Edit money in hand: turned off for now (07 Dec 2026); remove the comment to bring it back
                {!plan.is_closed && (
                  <button className="link" aria-label="Edit money in hand"
                    onClick={() => { setMoneyText(paiseToRupeeStr(plan.income_paise)); setEditMoney(true); }}>Edit</button>
                )}
                */}
              </span>
            </div>
          )}
          {/* "Use ₹X as money in hand": turned off for now (08 Dec 2026); remove the comment to bring it back
          {moneyDiffers && accountsMoney !== undefined && (
            <div className="note">
              Your accounts now show {fmt(accountsMoney)} on 1 {mLabel(mk)}.{' '}
              <button className="link" disabled={updateInHandMut.isPending} onClick={() => updateInHandMut.mutate(accountsMoney)}>
                {updateInHandMut.isPending ? 'Updating…' : `Use ${fmt(accountsMoney)}`}
              </button>
            </div>
          )}
          */}
          <div className="kv"><span>Total estimate</span><b>{fmt(plan.total_budget_paise)}</b></div>
          <div className="kv"><span>Estimated saving</span><b className={appES < 0 ? 'neg' : ''}>{fmt(appES)}</b></div>
          {!plan.is_closed && (
            <div className="kv"><span>Forecast at month end</span><b>{fmt(forecast)}</b></div>
          )}
          {!plan.is_closed && <PendingDaysWarning plan={plan} compact />}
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
                  <small>
                    First exceeded {dLabel(r.date)}
                    {r.corrected && (r.now_over_paise > 0 ? ` · corrected, now ${fmt(r.now_over_paise)} over` : ' · corrected, no longer over')}
                  </small>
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
                <small>Estimated {fmt(p.total_budget_paise)} · spent {fmt(p.total_spent_paise)}{p.pending_count > 0 ? ' · approval pending' : ''}</small>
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

  const plan = planQuery.data ?? null;
  const allPlans = allPlansQuery.data ?? [];

  if (planQuery.isLoading) {
    return <p className="none">Loading…</p>;
  }

  if (viewMode === 'approvals') {
    return (
      <ApprovalsView
        plans={allPlans}
        onBack={() => setViewMode('plan')}
      />
    );
  }

  if (!plan) {
    // No plan for this month
    const previousMk = addMonth(mk, -1);
    const previousPlan = allPlans.find((p) => p.month_key === previousMk) ?? null;

    return (
      <>
        <UnclosedMonths allPlans={allPlans} currentMk={mk} />
        <CreatePlanForm
          monthKey={mk}
          previousPlan={previousPlan}
          allPlans={allPlans}
          onCreated={() => planQuery.refetch()}
        />
      </>
    );
  }

  return (
    <>
      <UnclosedMonths allPlans={allPlans} currentMk={mk} />
      <ExistingPlan
        plan={plan}
        allPlans={allPlans}
        onViewApprovals={() => setViewMode('approvals')}
      />
    </>
  );
}
