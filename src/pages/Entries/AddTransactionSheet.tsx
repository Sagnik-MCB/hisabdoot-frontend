import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { transactions, categories, accounts, plans } from '../../lib/api';
import { fmt, today, mkOf } from '../../lib/format';
import { evalExpr, paiseToRupeeStr, forecastES } from '../../lib/calc';
import { useUIStore } from '../../store';
import { Sheet } from '../../components/ui';
import type { Transaction, Category, Account, MonthlyPlan } from '../../types';

// ─── Types ───────────────────────────────────────────────────────────────────

type TxType = 'expense' | 'income' | 'transfer';

interface FormState {
  type: TxType;
  expr: string; // raw expression string in numpad
  date: string;
  time: string;
  categoryId: string;
  subcategoryId: string;
  accountId: string;
  toAccountId: string;
  planItemId: string;
  note: string;
  tags: string;
  isHidden: boolean;
  isOneOff: boolean;
}

function defaultForm(defaultType: TxType, settings?: { last_choice_account_id?: number | null; last_choice_category_id?: number | null }): FormState {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return {
    type: defaultType,
    expr: '',
    date: today(),
    time: `${hh}:${mm}`,
    categoryId: settings?.last_choice_category_id ? String(settings.last_choice_category_id) : '',
    subcategoryId: '',
    accountId: settings?.last_choice_account_id ? String(settings.last_choice_account_id) : '',
    toAccountId: '',
    planItemId: '',
    note: '',
    tags: '',
    isHidden: false,
    isOneOff: false,
  };
}

// ─── Numpad ───────────────────────────────────────────────────────────────────

const NUMPAD_ROWS = [
  ['7', '8', '9', '÷'],
  ['4', '5', '6', '×'],
  ['1', '2', '3', '−'],
  ['.', '0', '=', '+'],
] as const;

const OPS = ['+', '−', '×', '÷'] as const;

interface NumpadProps {
  expr: string;
  txType: TxType;
  onChange: (expr: string) => void;
  onConfirm: () => void;
}

function Numpad({ expr, txType, onChange, onConfirm }: NumpadProps) {
  const handleKey = (key: string) => {
    if (key === '=') { onConfirm(); return; }
    const ops = OPS as readonly string[];
    if (ops.includes(key)) {
      const last = expr.slice(-1);
      if (ops.includes(last)) { onChange(expr.slice(0, -1) + key); return; }
    }
    onChange(expr + key);
  };

  const rawExpr = expr.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/');
  const result = evalExpr(rawExpr);
  const hasOp = /[+\-*/]/.test(rawExpr) && rawExpr.length > 1;

  return (
    <>
      <div className="amtrow">
        <div className={'amount ' + txType}>
          {expr ? <>{expr}{hasOp && !isNaN(result) && <span>= {fmt(Math.round(result * 100))}</span>}</> : null}
        </div>
        <button type="button" className="ico" aria-label="Backspace" onClick={() => onChange(expr.slice(0, -1))}>⌫</button>
      </div>
      <div className="pad">
        {NUMPAD_ROWS.flat().map((key) => (
          <button
            key={key}
            type="button"
            className={(OPS as readonly string[]).includes(key) ? 'op' : ''}
            onClick={() => handleKey(key)}
          >
            {key}
          </button>
        ))}
      </div>
    </>
  );
}

// ─── Type selector ────────────────────────────────────────────────────────────

function TypeSelector({ value, onChange }: { value: TxType; onChange: (t: TxType) => void }) {
  const opts: [TxType, string][] = [['expense', 'Expense'], ['income', 'Income'], ['transfer', 'Transfer']];
  return (
    <div className="seg" role="group" aria-label="Type">
      {opts.map(([v, label]) => (
        <button key={v} type="button" className={value === v ? 'on' : ''} aria-pressed={value === v} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
    </div>
  );
}

// ─── Category chips ───────────────────────────────────────────────────────────

function CategoryChips({ cats, selected, txType, onSelect }: {
  cats: Category[];
  selected: string;
  txType: TxType;
  onSelect: (id: string) => void;
}) {
  const filtered = cats.filter((c) => c.type === txType && c.is_active);
  if (filtered.length === 0) return null;
  return (
    <div className="chips cats" role="group" aria-label="Category">
      {filtered.map((c) => (
        <button
          key={c.id}
          type="button"
          className={'chip' + (selected === String(c.id) ? ' on' : '')}
          onClick={() => onSelect(selected === String(c.id) ? '' : String(c.id))}
        >
          {c.icon} {c.name}
        </button>
      ))}
    </div>
  );
}

// ─── Preview line ─────────────────────────────────────────────────────────────

function PreviewLine({
  form,
  plan,
  allTxs,
  amountPaise,
}: {
  form: FormState;
  plan: MonthlyPlan | null;
  allTxs: Transaction[];
  amountPaise: number;
}) {
  if (!plan || amountPaise === 0 || form.type !== 'expense') return null;

  const item = form.planItemId
    ? plan.items.find((i) => i.id === parseInt(form.planItemId, 10))
    : null;

  const newES = forecastES(plan, [
    ...allTxs,
    {
      id: -1,
      date: form.date,
      time: form.time,
      type: 'expense',
      amount_paise: amountPaise,
      account_id: parseInt(form.accountId, 10) || 0,
      account_name: '',
      to_account_id: null,
      to_account_name: null,
      category_id: form.categoryId ? parseInt(form.categoryId, 10) : null,
      category_name: null,
      category_icon: null,
      subcategory_id: form.subcategoryId ? parseInt(form.subcategoryId, 10) : null,
      subcategory_name: null,
      note: form.note || null,
      contact_id: null,
      contact_name: null,
      plan_item_id: form.planItemId ? parseInt(form.planItemId, 10) : null,
      recurring_id: null,
      is_hidden: form.isHidden,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ]);

  const currentES = forecastES(plan, allTxs);
  const esDelta = newES - currentES;
  const neg = esDelta < 0;

  return (
    <div className="note" style={{ background: 'var(--page)', borderRadius: 12, padding: '10px 12px' }}>
      {item && (
        <span>
          {item.name}: {fmt(Math.max(0, item.budget_paise - item.spent_paise - amountPaise))} left after this.{' '}
        </span>
      )}
      <span>
        Estimated saving change{' '}
        <b style={{ color: neg ? 'var(--neg)' : 'var(--pos)' }}>
          {neg ? '−' : '+'}{fmt(Math.abs(esDelta))}
        </b>
        {plan.pending_changes.length > 0 && ', to approve.'}
      </span>
    </div>
  );
}

// ─── Main sheet ───────────────────────────────────────────────────────────────

interface AddTransactionSheetProps {
  open: boolean;
  onClose: () => void;
  txId?: number; // if editing
  defaultType?: TxType;
}

export default function AddTransactionSheet({
  open,
  onClose,
  txId,
  defaultType = 'expense',
}: AddTransactionSheetProps) {
  const isEdit = !!txId;
  const qc = useQueryClient();
  const { showToast } = useUIStore();
  const todayDate = today();
  const mk = mkOf(todayDate);

  const [form, setForm] = useState<FormState>(() => defaultForm(defaultType));
  const [submitted, setSubmitted] = useState(false);

  // Reset form when sheet opens
  useEffect(() => {
    if (open && !isEdit) {
      setForm(defaultForm(defaultType));
      setSubmitted(false);
    }
  }, [open, isEdit, defaultType]);

  // ── Queries ──
  const catsQuery = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: () => categories.list(),
    staleTime: 5 * 60_000,
  });

  const accsQuery = useQuery<Account[]>({
    queryKey: ['accounts'],
    queryFn: () => accounts.list(),
    staleTime: 60_000,
  });

  const planQuery = useQuery<MonthlyPlan | null>({
    queryKey: ['plan', mk],
    queryFn: async () => {
      try { return await plans.get(mk); } catch { return null; }
    },
    staleTime: 30_000,
    enabled: open,
  });

  const txQuery = useQuery<Transaction>({
    queryKey: ['transaction', txId],
    queryFn: () => transactions.get(txId!),
    enabled: isEdit && open && !!txId,
  });

  // Populate form when editing
  useEffect(() => {
    if (isEdit && txQuery.data) {
      const tx = txQuery.data;
      setForm({
        type: tx.type as TxType,
        expr: paiseToRupeeStr(tx.amount_paise),
        date: tx.date,
        time: tx.time ?? '',
        categoryId: tx.category_id ? String(tx.category_id) : '',
        subcategoryId: tx.subcategory_id ? String(tx.subcategory_id) : '',
        accountId: String(tx.account_id),
        toAccountId: tx.to_account_id ? String(tx.to_account_id) : '',
        planItemId: tx.plan_item_id ? String(tx.plan_item_id) : '',
        note: tx.note ?? '',
        tags: '',
        isHidden: tx.is_hidden,
        isOneOff: false,
      });
    }
  }, [isEdit, txQuery.data]);

  // ── Derived state ──
  const cats = catsQuery.data ?? [];
  const accs = accsQuery.data ?? [];
  const plan = planQuery.data ?? null;
  const allTxs: Transaction[] = [];

  const selectedCat = cats.find((c) => String(c.id) === form.categoryId);
  const hasSubs = (selectedCat?.subcategories?.length ?? 0) > 0;

  // Parse amount from expression
  const rawExpr = form.expr.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/');
  const exprResult = evalExpr(rawExpr);
  const amountPaise = isNaN(exprResult) ? 0 : Math.round(Math.abs(exprResult) * 100);
  const hasOp = /[+\-*/]/.test(rawExpr) && rawExpr.length > 1;

  // ── Mutations ──
  const createMut = useMutation({
    mutationFn: (data: Parameters<typeof transactions.create>[0]) =>
      transactions.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['plan', mk] });
      showToast('Transaction saved');
      onClose();
    },
  });

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Transaction> }) =>
      transactions.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['plan', mk] });
      showToast('Transaction updated');
      onClose();
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => transactions.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['plan', mk] });
      showToast('Transaction deleted');
      onClose();
    },
  });

  // ── Keyboard handler ──
  const handleKeyboard = useCallback(
    (e: KeyboardEvent) => {
      if (!open) return;
      const key = e.key;
      if (/^[0-9]$/.test(key) || key === '.') {
        setForm((f) => ({ ...f, expr: f.expr + key }));
      } else if (key === '+') {
        setForm((f) => ({ ...f, expr: f.expr + '+' }));
      } else if (key === '-') {
        setForm((f) => ({ ...f, expr: f.expr + '−' }));
      } else if (key === '*') {
        setForm((f) => ({ ...f, expr: f.expr + '×' }));
      } else if (key === '/') {
        e.preventDefault();
        setForm((f) => ({ ...f, expr: f.expr + '÷' }));
      } else if (key === 'Backspace') {
        setForm((f) => ({ ...f, expr: f.expr.slice(0, -1) }));
      } else if (key === 'Enter') {
        handleSave();
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open],
  );

  useEffect(() => {
    document.addEventListener('keydown', handleKeyboard);
    return () => document.removeEventListener('keydown', handleKeyboard);
  }, [handleKeyboard]);

  // ── Save ──
  const handleSave = () => {
    setSubmitted(true);
    if (amountPaise === 0) return;
    if (!form.accountId) return;

    const payload: Parameters<typeof transactions.create>[0] = {
      date: form.date,
      time: form.time || undefined,
      type: form.type,
      amount_paise: amountPaise,
      account_id: parseInt(form.accountId, 10),
      to_account_id: form.toAccountId ? parseInt(form.toAccountId, 10) : undefined,
      category_id: form.categoryId ? parseInt(form.categoryId, 10) : undefined,
      subcategory_id: form.subcategoryId ? parseInt(form.subcategoryId, 10) : undefined,
      note: form.note || undefined,
      plan_item_id: form.planItemId ? parseInt(form.planItemId, 10) : undefined,
      is_hidden: form.isHidden,
    };

    if (isEdit && txId) {
      updateMut.mutate({ id: txId, data: payload });
    } else {
      createMut.mutate(payload);
    }
  };

  const handleDelete = () => {
    if (txId && confirm('Delete this transaction?')) {
      deleteMut.mutate(txId);
    }
  };

  const setF = <K extends keyof FormState>(key: K, val: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: val }));

  const isBusy = createMut.isPending || updateMut.isPending || deleteMut.isPending;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit entry' : 'New entry'}
    >
      {/* Type selector */}
      <TypeSelector value={form.type} onChange={(t) => setF('type', t)} />

      {/* Amount display + numpad */}
      <Numpad
        expr={form.expr}
        txType={form.type}
        onChange={(e) => setF('expr', e)}
        onConfirm={handleSave}
      />

      {/* Expense / Income category chips */}
      {form.type !== 'transfer' && (
        <CategoryChips
          cats={cats}
          selected={form.categoryId}
          txType={form.type}
          onSelect={(id) => { setF('categoryId', id); setF('subcategoryId', ''); }}
        />
      )}

      {/* Subcategory */}
      {hasSubs && form.type !== 'transfer' && (
        <label className="f" htmlFor="esubcat">
          <span>Subcategory</span>
          <select id="esubcat" value={form.subcategoryId} onChange={(e) => setF('subcategoryId', e.target.value)}>
            <option value="">None</option>
            {selectedCat!.subcategories.filter((s) => s.is_active).map((s) => (
              <option key={s.id} value={String(s.id)}>{s.icon} {s.name}</option>
            ))}
          </select>
        </label>
      )}

      {/* Account + Estimate item (expense/income) */}
      {form.type !== 'transfer' && (
        <div className="grid2">
          <label className="f" htmlFor="eacc">
            <span>Account</span>
            <select id="eacc" value={form.accountId} onChange={(e) => setF('accountId', e.target.value)}>
              <option value="">Select…</option>
              {accs.filter((a) => a.is_active).map((a) => (
                <option key={a.id} value={String(a.id)}>{a.name}</option>
              ))}
            </select>
          </label>
          {form.type === 'expense' && plan && (
            <label className="f" htmlFor="eit">
              <span>Estimate item</span>
              <select id="eit" value={form.planItemId} onChange={(e) => setF('planItemId', e.target.value)}>
                <option value="">Unplanned</option>
                {plan.items.map((item) => (
                  <option key={item.id} value={String(item.id)}>{item.name}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      {/* Transfer from/to */}
      {form.type === 'transfer' && (
        <div className="grid2">
          <label className="f" htmlFor="efrom">
            <span>From</span>
            <select id="efrom" value={form.accountId} onChange={(e) => setF('accountId', e.target.value)}>
              <option value="">Select…</option>
              {accs.filter((a) => a.is_active).map((a) => (
                <option key={a.id} value={String(a.id)}>{a.name}</option>
              ))}
            </select>
          </label>
          <label className="f" htmlFor="eto">
            <span>To</span>
            <select id="eto" value={form.toAccountId} onChange={(e) => setF('toAccountId', e.target.value)}>
              <option value="">Select…</option>
              {accs.filter((a) => a.is_active && String(a.id) !== form.accountId).map((a) => (
                <option key={a.id} value={String(a.id)}>{a.name}</option>
              ))}
            </select>
          </label>
        </div>
      )}

      {/* Date + Time */}
      <div className="grid2">
        <label className="f" htmlFor="edate">
          <span>Date</span>
          <input id="edate" type="date" value={form.date} onChange={(e) => setF('date', e.target.value)} />
        </label>
        <label className="f" htmlFor="etime">
          <span>Time</span>
          <input id="etime" type="time" value={form.time} onChange={(e) => setF('time', e.target.value)} />
        </label>
      </div>

      {/* Note */}
      <label className="f" htmlFor="enote">
        <span>Note</span>
        <input id="enote" type="text" placeholder="Optional…" value={form.note} onChange={(e) => setF('note', e.target.value)} maxLength={500} />
      </label>

      {/* Hidden checkbox */}
      <label className="chk">
        <input type="checkbox" checked={form.isHidden} onChange={(e) => setF('isHidden', e.target.checked)} />
        <span>Hidden entry</span>
      </label>

      {/* Validation error */}
      {submitted && (amountPaise === 0 || !form.accountId) && (
        <p className="err">{amountPaise === 0 ? 'Enter an amount.' : 'Select an account.'}</p>
      )}

      {/* Preview */}
      <PreviewLine form={form} plan={plan} allTxs={allTxs} amountPaise={amountPaise} />

      {/* API error */}
      {(createMut.isError || updateMut.isError) && (
        <p className="err">
          {((createMut.error || updateMut.error) instanceof Error
            ? (createMut.error || updateMut.error)!.message
            : 'Failed to save.')}
        </p>
      )}

      {/* Edit-mode extras */}
      {isEdit && (
        <div className="acts">
          <button type="button" className="btn sm ghost" onClick={handleDelete} disabled={deleteMut.isPending}>Delete</button>
          <button type="button" className="btn sm ghost" disabled={isBusy} onClick={() => {
            if (amountPaise === 0) return;
            const now = new Date();
            createMut.mutate({
              date: form.date,
              time: `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`,
              type: form.type, amount_paise: amountPaise,
              account_id: parseInt(form.accountId, 10),
              to_account_id: form.toAccountId ? parseInt(form.toAccountId, 10) : undefined,
              category_id: form.categoryId ? parseInt(form.categoryId, 10) : undefined,
              subcategory_id: form.subcategoryId ? parseInt(form.subcategoryId, 10) : undefined,
              note: form.note || undefined,
              plan_item_id: form.planItemId ? parseInt(form.planItemId, 10) : undefined,
              is_hidden: form.isHidden,
            });
          }}>Duplicate</button>
        </div>
      )}

      {/* Save footer */}
      <div className="sfoot">
        <button type="button" className="btn wide" onClick={handleSave} disabled={isBusy}>
          {isBusy ? 'Saving…' : isEdit ? 'Update' : 'Save'}
        </button>
      </div>
    </Sheet>
  );
}
