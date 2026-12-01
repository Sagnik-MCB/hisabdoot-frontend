import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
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

const NUMPAD_KEYS = [
  ['7', '8', '9', '÷'],
  ['4', '5', '6', '×'],
  ['1', '2', '3', '−'],
  ['.', '0', '=', '+'],
];

interface NumpadProps {
  expr: string;
  onChange: (expr: string) => void;
  onConfirm: () => void;
}

function Numpad({ expr, onChange, onConfirm }: NumpadProps) {
  const handleKey = (key: string) => {
    if (key === '=') {
      onConfirm();
      return;
    }
    if (key === '⌫') {
      onChange(expr.slice(0, -1));
      return;
    }
    // Allow operators: prevent double operators
    const ops = ['+', '−', '×', '÷'];
    if (ops.includes(key)) {
      const last = expr.slice(-1);
      if (ops.includes(last)) {
        onChange(expr.slice(0, -1) + key);
        return;
      }
    }
    onChange(expr + key);
  };

  const result = evalExpr(expr.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/'));
  const displayResult = !isNaN(result) && expr.includes(/[+\-×÷]/.exec(expr)?.[0] ?? '___') ? fmt(Math.round(result * 100)) : null;

  return (
    <div className="flex flex-col gap-1">
      {/* Expression display */}
      <div className="bg-[var(--page)] rounded-xl px-4 py-3 mb-2 flex items-center justify-between min-h-[52px]">
        <span className="text-[20px] font-bold text-[var(--ink)] num flex-1 break-all">
          {expr || <span className="text-[var(--mute)] text-[16px] font-normal">0</span>}
        </span>
        <div className="flex flex-col items-end gap-0.5">
          {displayResult && (
            <span className="text-[13px] text-[var(--mute)] num">= {displayResult}</span>
          )}
          {/* Backspace */}
          <button
            onClick={() => onChange(expr.slice(0, -1))}
            className="w-8 h-8 flex items-center justify-center text-[var(--mute)] active:text-[var(--neg)] active:scale-90 transition-all"
            aria-label="Backspace"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path
                d="M7 4L2 10l5 6h11V4H7z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path
                d="M12 7.5l4 5M16 7.5l-4 5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-4 gap-1.5">
        {NUMPAD_KEYS.flat().map((key) => {
          const isOp = ['+', '−', '×', '÷'].includes(key);
          const isEq = key === '=';
          return (
            <button
              key={key}
              onClick={() => handleKey(key)}
              className={clsx(
                'h-12 rounded-xl text-[18px] font-semibold transition-all active:scale-95',
                isEq
                  ? 'bg-[var(--brand)] text-white'
                  : isOp
                  ? 'bg-[var(--tint)] text-[var(--brand)]'
                  : 'bg-[var(--page)] text-[var(--ink)]',
              )}
            >
              {key}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Type selector ────────────────────────────────────────────────────────────

function TypeSelector({
  value,
  onChange,
}: {
  value: TxType;
  onChange: (t: TxType) => void;
}) {
  const opts: { v: TxType; label: string }[] = [
    { v: 'expense', label: 'Expense' },
    { v: 'income', label: 'Income' },
    { v: 'transfer', label: 'Transfer' },
  ];
  return (
    <div className="flex bg-[var(--page)] rounded-xl p-1 gap-1">
      {opts.map(({ v, label }) => (
        <button
          key={v}
          onClick={() => onChange(v)}
          className={clsx(
            'flex-1 py-2 rounded-lg text-[14px] font-semibold transition-colors',
            value === v
              ? 'bg-[var(--card)] text-[var(--ink)] shadow-sm'
              : 'text-[var(--mute)]',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

// ─── Category chips ───────────────────────────────────────────────────────────

function CategoryChips({
  cats,
  selected,
  txType,
  onSelect,
}: {
  cats: Category[];
  selected: string;
  txType: TxType;
  onSelect: (id: string) => void;
}) {
  const filtered = cats.filter((c) => c.type === txType && c.is_active);
  if (filtered.length === 0) return null;
  return (
    <div>
      <label className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-2 block">
        Category
      </label>
      <div className="flex flex-wrap gap-2">
        {filtered.map((c) => (
          <button
            key={c.id}
            onClick={() => onSelect(selected === String(c.id) ? '' : String(c.id))}
            className={clsx(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] font-medium border transition-colors',
              selected === String(c.id)
                ? 'bg-[var(--brand)] text-white border-[var(--brand)]'
                : 'bg-[var(--card)] text-[var(--ink)] border-[var(--line)]',
            )}
          >
            <span>{c.icon}</span>
            <span>{c.name}</span>
          </button>
        ))}
      </div>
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
    <div className="bg-[var(--page)] rounded-xl px-3 py-2.5 text-[12px] text-[var(--mute)] leading-snug">
      {item && (
        <span>
          {item.name}: {fmt(Math.max(0, item.budget_paise - item.spent_paise - amountPaise))} left after this.{' '}
        </span>
      )}
      <span>
        Estimated saving change{' '}
        <span className={clsx('font-semibold num', neg ? 'text-[var(--neg)]' : 'text-[var(--pos)]')}>
          {neg ? '−' : '+'}
          {fmt(Math.abs(esDelta))}
        </span>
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
      title={isEdit ? 'Edit Transaction' : 'Add Transaction'}
    >
      <div className="px-4 pb-6 flex flex-col gap-4">
        {/* Type selector */}
        <TypeSelector value={form.type} onChange={(t) => setF('type', t)} />

        {/* Numpad */}
        <Numpad
          expr={form.expr}
          onChange={(e) => setF('expr', e)}
          onConfirm={handleSave}
        />

        {/* Amount validation */}
        {submitted && amountPaise === 0 && (
          <p className="text-[12px] text-[var(--neg)] -mt-2">Enter an amount.</p>
        )}

        {/* Computed result display */}
        {hasOp && !isNaN(exprResult) && (
          <div className="bg-[var(--tint)] rounded-xl px-4 py-2.5 text-center">
            <span className="text-[16px] font-bold text-[var(--ink)] num">
              = {fmt(amountPaise)}
            </span>
          </div>
        )}

        {/* Expense / Income fields */}
        {form.type !== 'transfer' && (
          <>
            {/* Categories */}
            <CategoryChips
              cats={cats}
              selected={form.categoryId}
              txType={form.type}
              onSelect={(id) => {
                setF('categoryId', id);
                setF('subcategoryId', '');
              }}
            />

            {/* Subcategory */}
            {hasSubs && (
              <div>
                <label className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-1 block">
                  Subcategory
                </label>
                <select
                  value={form.subcategoryId}
                  onChange={(e) => setF('subcategoryId', e.target.value)}
                >
                  <option value="">None</option>
                  {selectedCat!.subcategories
                    .filter((s) => s.is_active)
                    .map((s) => (
                      <option key={s.id} value={String(s.id)}>
                        {s.icon} {s.name}
                      </option>
                    ))}
                </select>
              </div>
            )}

            {/* Account */}
            <div>
              <label className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-1 block">
                Account
              </label>
              <select
                value={form.accountId}
                onChange={(e) => setF('accountId', e.target.value)}
                className={clsx(submitted && !form.accountId && 'border-[var(--neg)]')}
              >
                <option value="">Select account…</option>
                {accs.filter((a) => a.is_active).map((a) => (
                  <option key={a.id} value={String(a.id)}>
                    {a.name}
                  </option>
                ))}
              </select>
              {submitted && !form.accountId && (
                <p className="text-[12px] text-[var(--neg)] mt-1">Select an account.</p>
              )}
            </div>

            {/* Estimate item (expense only) */}
            {form.type === 'expense' && plan && (
              <div>
                <label className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-1 block">
                  Estimate item
                </label>
                <select
                  value={form.planItemId}
                  onChange={(e) => setF('planItemId', e.target.value)}
                >
                  <option value="">Unplanned</option>
                  {plan.items.map((item) => (
                    <option key={item.id} value={String(item.id)}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </>
        )}

        {/* Transfer fields */}
        {form.type === 'transfer' && (
          <>
            <div>
              <label className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-1 block">
                From account
              </label>
              <select
                value={form.accountId}
                onChange={(e) => setF('accountId', e.target.value)}
                className={clsx(submitted && !form.accountId && 'border-[var(--neg)]')}
              >
                <option value="">Select account…</option>
                {accs.filter((a) => a.is_active).map((a) => (
                  <option key={a.id} value={String(a.id)}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-1 block">
                To account
              </label>
              <select
                value={form.toAccountId}
                onChange={(e) => setF('toAccountId', e.target.value)}
                className={clsx(submitted && !form.toAccountId && 'border-[var(--neg)]')}
              >
                <option value="">Select account…</option>
                {accs
                  .filter((a) => a.is_active && String(a.id) !== form.accountId)
                  .map((a) => (
                    <option key={a.id} value={String(a.id)}>
                      {a.name}
                    </option>
                  ))}
              </select>
            </div>
          </>
        )}

        {/* Date + Time */}
        <div className="flex gap-2">
          <div className="flex-1">
            <label className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-1 block">
              Date
            </label>
            <input
              type="date"
              value={form.date}
              onChange={(e) => setF('date', e.target.value)}
            />
          </div>
          <div className="flex-1">
            <label className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-1 block">
              Time
            </label>
            <input
              type="time"
              value={form.time}
              onChange={(e) => setF('time', e.target.value)}
            />
          </div>
        </div>

        {/* Note */}
        <div>
          <label className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-1 block">
            Note
          </label>
          <input
            type="text"
            placeholder="Optional note…"
            value={form.note}
            onChange={(e) => setF('note', e.target.value)}
            maxLength={500}
          />
        </div>

        {/* Tags */}
        <div>
          <label className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-1 block">
            Tags (comma-separated)
          </label>
          <input
            type="text"
            placeholder="e.g. dinner, work, travel"
            value={form.tags}
            onChange={(e) => setF('tags', e.target.value)}
          />
        </div>

        {/* Checkboxes */}
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              className="w-auto"
              checked={form.isHidden}
              onChange={(e) => setF('isHidden', e.target.checked)}
            />
            <span className="text-[13px] text-[var(--mute)]">Hidden</span>
          </label>
          {form.type === 'expense' && (
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                className="w-auto"
                checked={form.isOneOff}
                onChange={(e) => setF('isOneOff', e.target.checked)}
              />
              <span className="text-[13px] text-[var(--mute)]">One-off</span>
            </label>
          )}
        </div>

        {/* Preview line */}
        <PreviewLine
          form={form}
          plan={plan}
          allTxs={allTxs}
          amountPaise={amountPaise}
        />

        {/* API error */}
        {(createMut.isError || updateMut.isError) && (
          <p className="text-[13px] text-[var(--neg)]">
            {(createMut.error || updateMut.error) instanceof Error
              ? (createMut.error || updateMut.error)!.message
              : 'Failed to save.'}
          </p>
        )}

        {/* Save button */}
        <button
          onClick={handleSave}
          disabled={isBusy}
          className={clsx(
            'w-full py-3.5 rounded-xl text-[15px] font-semibold transition-all',
            isBusy
              ? 'bg-[var(--line)] text-[var(--mute)] cursor-not-allowed'
              : 'bg-[var(--brand)] text-white active:scale-[0.98]',
          )}
        >
          {isBusy ? 'Saving…' : isEdit ? 'Update' : 'Save'}
        </button>

        {/* Edit-mode: delete + duplicate */}
        {isEdit && (
          <div className="flex gap-3">
            <button
              onClick={handleDelete}
              disabled={deleteMut.isPending}
              className="flex-1 py-3 rounded-xl text-[14px] font-semibold text-[var(--neg)] border border-[var(--neg)]/30 active:bg-[#FDECEA] transition-colors"
            >
              Delete
            </button>
            <button
              onClick={() => {
                // Duplicate: create with same values but new timestamp
                if (amountPaise === 0) return;
                const now = new Date();
                const hh = String(now.getHours()).padStart(2, '0');
                const mm = String(now.getMinutes()).padStart(2, '0');
                createMut.mutate({
                  date: form.date,
                  time: `${hh}:${mm}`,
                  type: form.type,
                  amount_paise: amountPaise,
                  account_id: parseInt(form.accountId, 10),
                  to_account_id: form.toAccountId ? parseInt(form.toAccountId, 10) : undefined,
                  category_id: form.categoryId ? parseInt(form.categoryId, 10) : undefined,
                  subcategory_id: form.subcategoryId ? parseInt(form.subcategoryId, 10) : undefined,
                  note: form.note || undefined,
                  plan_item_id: form.planItemId ? parseInt(form.planItemId, 10) : undefined,
                  is_hidden: form.isHidden,
                });
              }}
              disabled={isBusy}
              className="flex-1 py-3 rounded-xl text-[14px] font-semibold text-[var(--brand)] border border-[var(--brand)]/30 active:bg-[var(--tint)] transition-colors"
            >
              Duplicate
            </button>
          </div>
        )}
      </div>
    </Sheet>
  );
}
