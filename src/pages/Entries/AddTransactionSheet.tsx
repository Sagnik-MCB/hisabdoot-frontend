import { useState, useEffect, useMemo, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Preferences } from '@capacitor/preferences';
import { transactions, categories, accounts, plans, settings as settingsApi, isNetworkError, ApiError } from '../../lib/api';
import type { SettingsWithSecurity } from '../../lib/api';
import { fmt, today, mkOf, mLabel } from '../../lib/format';
import { paiseToRupeeStr, previewEsDelta } from '../../lib/calc';
import { amountError, evaluateExpr, exprToPaise, pressKey } from '../../lib/amountExpr';
import { withAlerts } from '../../lib/alerts';
import { entryErrorMessage } from '../../lib/entryErrors';
import { invalidateMoney } from '../../lib/queryKeys';
import { remember, undo, type UndoAction } from '../../lib/undo';
import { useUIStore } from '../../store';
import { Sheet, Numpad } from '../../components/ui';
import type { Transaction, Category, Account, MonthlyPlan } from '../../types';
import { NO_PHOTO_CHANGE, PhotoField, ServerPreview, TagChips, applyPhoto, useEntryPreview, type PhotoState } from './EntryExtras';

// ─── Types ───────────────────────────────────────────────────────────────────

type TxType = 'expense' | 'income' | 'transfer';

interface FormState {
  type: TxType;
  expr: string; // raw keypad expression
  date: string;
  time: string;
  categoryId: string;
  subcategoryId: string;
  accountId: string;
  toAccountId: string;
  planItemId: string;
  note: string;
  tags: string; // comma separated
  isHidden: boolean;
  isOneOff: boolean;
}

const nowTime = () => {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
};

function defaultForm(type: TxType, date?: string): FormState {
  return {
    type, expr: '', date: date && date <= today() ? date : today(), time: nowTime(), categoryId: '', subcategoryId: '',
    accountId: '', toAccountId: '', planItemId: '', note: '', tags: '', isHidden: false, isOneOff: false,
  };
}

const parseTags = (s: string) => s.split(',').map((t) => t.trim()).filter(Boolean);

// ─── Draft persistence (HIS-13) ───────────────────────────────────────────────

const DRAFT_KEY = 'hd.draft.new-entry';

async function loadDraft(): Promise<Partial<FormState> | null> {
  try {
    const { value } = await Preferences.get({ key: DRAFT_KEY });
    if (!value) return null;
    const d = JSON.parse(value) as Partial<FormState>;
    return d && typeof d === 'object' ? d : null;
  } catch {
    return null;
  }
}
const saveDraft = (form: FormState) => Preferences.set({ key: DRAFT_KEY, value: JSON.stringify(form) }).catch(() => undefined);
const clearDraft = () => Preferences.remove({ key: DRAFT_KEY }).catch(() => undefined);

/** A draft is worth keeping once the user typed an amount or a note. */
const hasDraftContent = (f: FormState) => f.expr.trim() !== '' || f.note.trim() !== '';

// ─── Small parts ──────────────────────────────────────────────────────────────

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

function CategoryChips({ cats, selected, txType, onSelect }: {
  cats: Category[]; selected: string; txType: TxType; onSelect: (id: string) => void;
}) {
  const filtered = cats.filter((c) => c.type === txType && c.is_active);
  if (filtered.length === 0) return null;
  return (
    <div className="chips cats" role="group" aria-label="Category">
      {filtered.map((c) => (
        <button key={c.id} type="button" className={'chip' + (selected === c.id ? ' on' : '')}
          aria-pressed={selected === c.id} onClick={() => onSelect(selected === c.id ? '' : c.id)}>
          {c.icon} {c.name}
        </button>
      ))}
    </div>
  );
}

function PreviewLine({ form, plan, amountPaise }: { form: FormState; plan: MonthlyPlan | null; amountPaise: number }) {
  if (!plan || amountPaise <= 0 || form.type === 'transfer') return null;
  if (mkOf(form.date) !== plan.month_key) return null;
  const item = form.type !== 'transfer' && form.planItemId
    ? plan.items.find((i) => i.id === form.planItemId) ?? null
    : null;
  // Server-engine rule for one entry (see previewEsDelta); stats come from the server plan.
  const esDelta = previewEsDelta(form.type, amountPaise, item);
  const neg = esDelta < 0;
  return (
    <div className="note" style={{ background: 'var(--page)', borderRadius: 12, padding: '10px 12px' }}>
      {item && <span>{item.name}: {fmt(Math.max(0, item.budget_paise - item.spent_paise + (form.type === 'income' ? amountPaise : -amountPaise)))} left after this. </span>}
      <span>
        Estimated saving change{' '}
        <b style={{ color: neg ? 'var(--neg)' : esDelta > 0 ? 'var(--pos)' : undefined }}>{fmt(esDelta, true)}</b>
        {esDelta !== 0 && ', to approve.'}
      </span>
    </div>
  );
}

// ─── Main sheet ───────────────────────────────────────────────────────────────

interface AddTransactionSheetProps {
  open: boolean;
  onClose: () => void;
  txId?: string; // if editing
  defaultType?: TxType;
  /** HIS-58: a backdated entry for a Pending day. */
  defaultDate?: string;
}

export default function AddTransactionSheet({ open, onClose, txId, defaultType = 'expense', defaultDate }: AddTransactionSheetProps) {
  const isEdit = !!txId;
  const qc = useQueryClient();
  const { showToast, setSheet } = useUIStore();
  const todayDate = today();

  const [form, setForm] = useState<FormState>(() => defaultForm(defaultType, defaultDate));
  const [submitted, setSubmitted] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const defaultsApplied = useRef(false);
  // bumped by Discard so the last account / category are filled in again (phone check 11 Dec 2026)
  const [defaultsRun, setDefaultsRun] = useState(0);
  // HIS-79: the photo change waits for Save (a new entry has no id before that)
  const [photo, setPhoto] = useState<PhotoState>(NO_PHOTO_CHANGE);
  const photoFailed = useRef(false);
  useEffect(() => { if (open) { setPhoto(NO_PHOTO_CHANGE); photoFailed.current = false; } }, [open, txId]);

  // Reset when the sheet opens, then restore any saved draft
  useEffect(() => {
    if (!open || isEdit) {
      setDraftReady(false);
      return;
    }
    let cancelled = false;
    setForm(defaultForm(defaultType, defaultDate));
    setSubmitted(false);
    setDraftRestored(false);
    setDraftReady(false);
    defaultsApplied.current = false;
    loadDraft().then((draft) => {
      if (cancelled) return;
      if (draft) {
        setForm({ ...defaultForm(defaultType, defaultDate), ...draft, date: defaultDate && defaultDate <= today() ? defaultDate : draft.date && draft.date <= today() ? draft.date : today() });
        setDraftRestored(true);
      }
      setDraftReady(true);
    });
    return () => { cancelled = true; };
  }, [open, isEdit, defaultType, defaultDate]);

  // Autosave the in-progress new entry
  useEffect(() => {
    if (!open || isEdit || !draftReady) return;
    const t = setTimeout(() => { void (hasDraftContent(form) ? saveDraft(form) : clearDraft()); }, 300);
    return () => clearTimeout(t);
  }, [form, open, isEdit, draftReady]);

  const discardDraft = () => {
    void clearDraft();
    setForm(defaultForm(defaultType, defaultDate));
    defaultsApplied.current = false;
    setDefaultsRun((n) => n + 1);
    setDraftRestored(false);
    setSubmitted(false);
  };

  // ── Queries ──
  const catsQuery = useQuery<Category[]>({ queryKey: ['categories'], queryFn: () => categories.list(), staleTime: 5 * 60_000 });
  const accsQuery = useQuery<Account[]>({ queryKey: ['accounts'], queryFn: () => accounts.list(), staleTime: 60_000 });
  const settingsQuery = useQuery<SettingsWithSecurity>({ queryKey: ['settings'], queryFn: () => settingsApi.get(), staleTime: 5 * 60_000 });

  // HIS-23: estimate items come from the plan of the entry's own month (backdating).
  const formMk = mkOf(form.date || todayDate);
  const planQuery = useQuery<MonthlyPlan | null>({
    queryKey: ['plan', formMk],
    // 404 = no plan for that month (entries are blocked); other errors stay errors
    queryFn: async () => {
      try { return await plans.get(formMk); }
      catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e; }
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
        type: tx.type,
        expr: paiseToRupeeStr(tx.amount_paise),
        date: tx.date,
        time: tx.time ?? '',
        categoryId: tx.category_id ?? '',
        subcategoryId: tx.subcategory_id ?? '',
        accountId: tx.account_id,
        toAccountId: tx.to_account_id ?? '',
        planItemId: tx.plan_item_id ?? '',
        note: tx.note ?? '',
        tags: (tx.tags ?? []).join(', '),
        isHidden: tx.is_hidden,
        isOneOff: !!tx.oneoff,
      });
    }
  }, [isEdit, txQuery.data]);

  const cats = useMemo(() => catsQuery.data ?? [], [catsQuery.data]);
  const activeAccs = useMemo(() => (accsQuery.data ?? []).filter((a) => a.is_active), [accsQuery.data]);
  const plan = planQuery.data ?? null;
  const lastChoice = useMemo(() => settingsQuery.data?.last_choice ?? {}, [settingsQuery.data]);

  // HIS-24: preselect the last used account (else Cash) and this type's last category,
  // so a common expense is amount → Save.
  useEffect(() => {
    if (isEdit || !open || !draftReady || defaultsApplied.current) return;
    if (!accsQuery.data || !catsQuery.data || !settingsQuery.isFetched) return;
    defaultsApplied.current = true;
    setForm((f) => {
      const next = { ...f };
      if (!next.accountId) {
        const last = activeAccs.find((a) => a.id === lastChoice.acc);
        next.accountId = (last ?? activeAccs.find((a) => a.type === 'cash') ?? activeAccs[0])?.id ?? '';
      }
      if (!next.categoryId && next.type !== 'transfer') {
        const c = cats.find((x) => x.id === lastChoice[`cat_${next.type}`] && x.type === next.type);
        if (c) next.categoryId = c.id;
      }
      return next;
    });
  }, [isEdit, open, draftReady, accsQuery.data, catsQuery.data, settingsQuery.isFetched, activeAccs, cats, lastChoice, defaultsRun]);

  const selectedCat = cats.find((c) => c.id === form.categoryId);
  const subs = selectedCat?.subcategories ?? [];
  const amountPaise = exprToPaise(form.expr);
  const amountMsg = amountError(form.expr);
  const items = useMemo(() => (plan?.items ?? []).filter((i) => !i.removed), [plan]);
  const monthClosed = !!plan?.is_closed;
  // Decision 05 Dec 2026: no entry without the month's plan. An old entry in such a month can
  // still be edited as long as it stays in its month.
  const origMk = txQuery.data ? mkOf(txQuery.data.date) : null;
  const noPlan = planQuery.isSuccess && plan === null && (!isEdit || (origMk !== null && origMk !== formMk));

  // HIS-31 (EN-05): the last estimate item (or Unplanned) per category is preselected. Item ids
  // change every month, so a non-hidden item is also matched by its name.
  const itemTouched = useRef(false);
  useEffect(() => { if (open) itemTouched.current = false; }, [open]);
  const rememberedItem = (catId: string): string => {
    const v = lastChoice[`item:${catId}`];
    if (!v || v === 'unplanned') return '';
    if (items.some((i) => i.id === v)) return v;
    const name = lastChoice[`itemname:${catId}`];
    return (name && items.find((i) => !i.hidden && !i.is_done && i.name === name)?.id) || '';
  };
  useEffect(() => {
    if (isEdit || !open || itemTouched.current || form.type === 'transfer' || !form.categoryId || !plan) return;
    const want = rememberedItem(form.categoryId);
    if (want !== form.planItemId) setForm((f) => ({ ...f, planItemId: want }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit, open, form.type, form.categoryId, plan, lastChoice]);

  const setF = <K extends keyof FormState>(key: K, val: FormState[K]) => setForm((f) => ({ ...f, [key]: val }));

  const changeType = (t: TxType) => setForm((f) => {
    if (f.type === t) return f;
    const c = cats.find((x) => x.id === lastChoice[`cat_${t}`] && x.type === t);
    return { ...f, type: t, categoryId: t === 'transfer' ? '' : (c?.id ?? ''), subcategoryId: '', planItemId: '', toAccountId: t === 'transfer' ? f.toAccountId : '' };
  });

  const changeDate = (d: string) => setForm((f) => (
    mkOf(d) === mkOf(f.date) ? { ...f, date: d } : { ...f, date: d, planItemId: '' }
  ));

  // ── Mutations ──
  const afterChange = (action: UndoAction, msg: string, ...months: string[]) => {
    remember(action);
    void invalidateMoney(qc, ...months);
    showToast(msg, () => {
      undo(qc, action).then((m) => showToast(m)).catch((e) => showToast(entryErrorMessage(e, 'Could not undo.')));
    });
  };

  /** The entry is saved first; a photo that then fails to upload is reported, the entry stays. */
  const savePhotoAfter = async (tx: Transaction, hiddenBefore: boolean, hadPhoto: boolean) => {
    try { await applyPhoto(tx, photo, hiddenBefore, hadPhoto, 'after'); }
    catch { photoFailed.current = true; }
    return tx;
  };
  const photoNote = (m: string) => (photoFailed.current ? `${m}. The photo was not saved, try again` : m);

  const createMut = useMutation({
    // Phone check 11 Dec 2026: a new hidden entry has no "before" step, so its photo is uploaded
    // (encrypted) here; passing hiddenBefore=false made it look like a hide and skipped the upload.
    mutationFn: async (data: Partial<Transaction>) => { const tx = await transactions.create(data); return savePhotoAfter(tx, !!tx.is_hidden, false); },
    onSuccess: (tx) => {
      setDraftReady(false);
      void clearDraft();
      const lc: Record<string, string> = { acc: tx.account_id };
      if (tx.type !== 'transfer' && tx.category_id) lc[`cat_${tx.type}`] = tx.category_id;
      if (tx.type !== 'transfer' && tx.category_id) {
        const it = items.find((i) => i.id === tx.plan_item_id);
        lc[`item:${tx.category_id}`] = it ? it.id : 'unplanned';
        lc[`itemname:${tx.category_id}`] = it && !it.hidden ? it.name : '';   // never a hidden item's name
      }
      void settingsApi.updateLastChoice(lc).then(() => qc.invalidateQueries({ queryKey: ['settings'] })).catch(() => undefined);
      afterChange({ kind: 'create', tx }, withAlerts(photoNote('Entry saved'), tx.new_alerts, items), mkOf(tx.date));
      onClose();
    },
  });

  const updateMut = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Transaction> }) => {
      const prev = txQuery.data;
      const hiddenBefore = !!prev?.is_hidden;
      const hadPhoto = !!prev?.has_photo;
      // HD-11: a photo is encrypted before its entry is hidden
      await applyPhoto({ id, is_hidden: !!data.is_hidden }, photo, hiddenBefore, hadPhoto, 'before');
      return savePhotoAfter(await transactions.update(id, data), hiddenBefore, hadPhoto);
    },
    onSuccess: (tx) => {
      const before = txQuery.data;
      if (before) afterChange({ kind: 'update', before, after: tx }, withAlerts(photoNote('Entry updated'), tx.new_alerts, items), mkOf(before.date), mkOf(tx.date));
      else void invalidateMoney(qc, mkOf(tx.date));
      onClose();
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => transactions.delete(id),
    onSuccess: () => {
      const tx = txQuery.data;
      if (tx) afterChange({ kind: 'delete', tx }, 'Entry deleted', mkOf(tx.date));
      onClose();
    },
  });

  const duplicateMut = useMutation({
    mutationFn: (data: Partial<Transaction>) => transactions.create(data),
    onSuccess: (tx) => {
      afterChange({ kind: 'create', tx }, 'Entry duplicated', mkOf(tx.date));
      setSheet({ type: 'edit-transaction', data: { txId: tx.id } }); // adjust the copy if needed
    },
  });

  const validationMsg = (): string | null => {
    if (noPlan) return `Set up the ${mLabel(formMk)} plan first. Entries need the month's plan.`;
    if (amountMsg) return amountMsg;
    if (!form.accountId) return form.type === 'transfer' ? 'Select the account to move money from.' : 'Select an account.';
    if (form.type === 'transfer') {
      if (!form.toAccountId) return 'Select the account to move money to.';
      if (form.toAccountId === form.accountId) return 'Choose two different accounts for a transfer.';
    }
    if (!form.date) return 'Pick a date.';
    if (form.date > todayDate) return 'The date cannot be in the future.';
    return null;
  };

  const payload = (f: FormState, overrides: Partial<Transaction> = {}): Partial<Transaction> => ({
    type: f.type,
    amount_paise: exprToPaise(f.expr),
    date: f.date,
    time: f.time || nowTime(),
    account_id: f.accountId,
    to_account_id: f.type === 'transfer' ? f.toAccountId : null,
    category_id: f.type === 'transfer' ? null : f.categoryId || null,
    subcategory_id: f.type === 'transfer' ? null : f.subcategoryId || null,
    plan_item_id: f.type !== 'transfer' ? f.planItemId || null : null,
    note: f.note,
    tags: parseTags(f.tags),
    oneoff: f.isOneOff,
    is_hidden: f.isHidden,
    ...overrides,
  });

  const handleSave = () => {
    // `=` / Enter on an expression first shows the result (HIS-22)
    const evaluated = evaluateExpr(form.expr);
    if (evaluated !== null) { setF('expr', evaluated); return; }
    setSubmitted(true);
    if (validationMsg()) return;
    if (isEdit && txId) updateMut.mutate({ id: txId, data: payload(form) });
    else createMut.mutate(payload(form));
  };

  const handleDuplicate = () => {
    if (validationMsg()) { setSubmitted(true); return; }
    // the copy is for today; an estimate item from another month cannot follow it
    const sameMonth = mkOf(form.date) === mkOf(todayDate);
    duplicateMut.mutate(payload(form, { date: todayDate, time: nowTime(), ...(sameMonth ? {} : { plan_item_id: null }) }));
  };

  // Latest save handler for the keyboard listener (avoids a stale form closure)
  const saveRef = useRef<() => void>(() => {});
  useEffect(() => { saveRef.current = handleSave; });

  // Hardware keyboard: digits/operators go to the keypad unless a text field has focus
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      const map: Record<string, string> = { '-': '−', '*': '×', '/': '÷', '+': '+', '.': '.' };
      if (/^[0-9]$/.test(e.key) || map[e.key]) {
        if (e.key === '/') e.preventDefault();
        const k = map[e.key] ?? e.key;
        setForm((f) => ({ ...f, expr: pressKey(f.expr, k) }));
      } else if (e.key === 'Backspace') {
        setForm((f) => ({ ...f, expr: f.expr.slice(0, -1) }));
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        saveRef.current();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // HIS-86 (ES-07): the server works out the effect with its own engine; nothing is saved.
  // Note and tags do not change any figure, so typing them does not ask again.
  const previewBody = open && !noPlan && plan && amountPaise > 0 && !amountMsg && form.accountId
    && form.type !== 'transfer' && form.date && form.date <= todayDate && mkOf(form.date) === plan.month_key
    ? payload(form, { note: '', tags: [] }) : null;
  const preview = useEntryPreview(previewBody, isEdit ? txId : undefined);

  const isBusy = createMut.isPending || updateMut.isPending || deleteMut.isPending || duplicateMut.isPending;
  // networkMode 'online': offline mutations pause and resume when the network returns.
  const isPaused = createMut.isPaused || updateMut.isPaused || deleteMut.isPaused;
  const err = createMut.error || updateMut.error || deleteMut.error || duplicateMut.error;
  const msg = submitted ? validationMsg() : null;

  return (
    <Sheet open={open} onClose={onClose} title={isEdit ? 'Edit entry' : 'New entry'}>
      {draftRestored && !isEdit && (
        <div className="note" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span>Unsaved entry restored.</span>
          <button type="button" className="link" onClick={discardDraft}>Discard</button>
        </div>
      )}

      <TypeSelector value={form.type} onChange={changeType} />

      <Numpad expr={form.expr} txType={form.type} onChange={(e) => setF('expr', e)} onConfirm={handleSave} />

      {form.type !== 'transfer' && (
        <CategoryChips cats={cats} selected={form.categoryId} txType={form.type}
          onSelect={(id) => { itemTouched.current = false; setForm((f) => ({ ...f, categoryId: id, subcategoryId: '' })); }} />
      )}

      {/* Subcategories as chips: one tap (HIS-21 / BO-1) */}
      {form.type !== 'transfer' && subs.length > 0 && (
        <div className="chips" role="group" aria-label="Subcategory">
          {subs.map((s) => (
            <button key={s.id} type="button" className={'chip' + (form.subcategoryId === s.id ? ' on' : '')}
              aria-pressed={form.subcategoryId === s.id}
              onClick={() => setF('subcategoryId', form.subcategoryId === s.id ? '' : s.id)}>
              {s.icon} {s.name}
            </button>
          ))}
        </div>
      )}

      {form.type !== 'transfer' && (
        <div className="grid2">
          <label className="f" htmlFor="eacc">
            <span>Account</span>
            <select id="eacc" value={form.accountId} onChange={(e) => setF('accountId', e.target.value)}>
              <option value="">Select…</option>
              {activeAccs.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
          {form.type !== 'transfer' && plan && (
            <label className="f" htmlFor="eit">
              <span>Estimate item</span>
              <select id="eit" value={form.planItemId} onChange={(e) => { itemTouched.current = true; setF('planItemId', e.target.value); }}>
                <option value="">Unplanned</option>
                {items.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}{item.is_done ? ' ✓' : ''}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      {form.type === 'transfer' && (
        <div className="grid2" style={{ alignItems: 'end' }}>
          <label className="f" htmlFor="efrom">
            <span>From</span>
            <select id="efrom" value={form.accountId} onChange={(e) => setF('accountId', e.target.value)}>
              <option value="">Select…</option>
              {activeAccs.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
          <label className="f" htmlFor="eto">
            <span>To</span>
            <select id="eto" value={form.toAccountId} onChange={(e) => setF('toAccountId', e.target.value)}>
              <option value="">Select…</option>
              {activeAccs.filter((a) => a.id !== form.accountId).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
          <button type="button" className="btn sm ghost span2" aria-label="Swap from and to accounts"
            onClick={() => setForm((f) => ({ ...f, accountId: f.toAccountId, toAccountId: f.accountId }))}>
            ⇅ Swap
          </button>
        </div>
      )}

      <div className="grid2">
        <label className="f" htmlFor="edate">
          <span>Date</span>
          <input id="edate" type="date" value={form.date} max={todayDate} onChange={(e) => changeDate(e.target.value)} />
        </label>
        <label className="f" htmlFor="etime">
          <span>Time</span>
          <input id="etime" type="time" value={form.time} onChange={(e) => setF('time', e.target.value)} />
        </label>
      </div>

      {noPlan && (
        <div className="note" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span>{mLabel(formMk)} has no plan yet. Save its plan first, then add entries.</span>
          <button type="button" className="btn sm" onClick={() => { onClose(); useUIStore.getState().setTab('plan'); }}>Open Plan</button>
        </div>
      )}

      {monthClosed && form.type !== 'transfer' && (
        <p className="note">This month is closed. The entry is saved, and its saving change waits for approval.</p>
      )}

      <label className="f" htmlFor="enote">
        <span>Note</span>
        <input id="enote" type="text" placeholder="Optional…" value={form.note} onChange={(e) => setF('note', e.target.value)} maxLength={500} />
      </label>

      <label className="f" htmlFor="etags">
        <span>Tags</span>
        <input id="etags" type="text" placeholder="Optional, separate with commas" value={form.tags}
          onChange={(e) => setF('tags', e.target.value)} maxLength={300} />
      </label>
      <TagChips tags={parseTags(form.tags)} onChange={(t) => setF('tags', t.join(', '))} />

      <PhotoField txId={txId} hasSaved={!!txQuery.data?.has_photo} hidden={form.isHidden} state={photo} onChange={setPhoto} />

      <label className="chk">
        <input type="checkbox" checked={form.isHidden} onChange={(e) => setF('isHidden', e.target.checked)} />
        <span>Hidden entry</span>
      </label>

      {/* A big, unusual payment on a daily item: counted as spent, left out of the pace */}
      {form.type === 'expense' && items.find((i) => i.id === form.planItemId)?.kind === 'daily' && (
        <label className="chk">
          <input type="checkbox" checked={form.isOneOff} onChange={(e) => setF('isOneOff', e.target.checked)} />
          <span>One-off (not part of the daily pace)</span>
        </label>
      )}

      {msg && <p className="err">{msg}</p>}

      {previewBody
        ? <ServerPreview data={preview.data} fallback={<PreviewLine form={form} plan={plan} amountPaise={amountPaise} />} />
        : <PreviewLine form={form} plan={plan} amountPaise={amountPaise} />}

      {/* API error: sheet stays open, a new entry stays in the draft, user can retry */}
      {err && !isBusy && (
        <div className="err" role="alert" style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'space-between' }}>
          <span>
            {entryErrorMessage(err)}
            {isNetworkError(err) && !isEdit ? ' Your entry is kept as a draft.' : ''}
          </span>
          <button type="button" className="btn sm" disabled={isBusy}
            onClick={() => (deleteMut.isError && txId ? deleteMut.mutate(txId) : handleSave())}>
            Retry
          </button>
        </div>
      )}

      {isEdit && (
        <div className="acts">
          <button type="button" className="btn sm ghost" onClick={() => txId && deleteMut.mutate(txId)} disabled={isBusy || !txQuery.data}>Delete</button>
          <button type="button" className="btn sm ghost" onClick={handleDuplicate} disabled={isBusy || !txQuery.data}>Duplicate</button>
        </div>
      )}

      <div className="sfoot">
        <button type="button" className="btn wide" onClick={handleSave} disabled={isBusy || noPlan}>
          {isPaused ? 'Waiting for connection…' : isBusy ? 'Saving…' : isEdit ? 'Update' : 'Save'}
        </button>
      </div>
    </Sheet>
  );
}

