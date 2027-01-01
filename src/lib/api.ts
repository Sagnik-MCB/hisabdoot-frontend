/**
 * API client for HisabDoot backend.
 * Base URL: /api/v1
 */

import { themeFromServer, themeToServer } from './theme';
import type {
  Account,
  Category,
  Subcategory,
  Transaction,
  TransactionFilters,
  MonthlyPlan,
  PlanItem,
  Contact,
  AppSettings,
  DayStatus,
  PendingDay,
  ReminderSettings,
  ReportData,
} from '../types';
import { useAuthStore, type AuthUser } from '../store/auth';
import { useUIStore, hiddenOnScreen } from '../store';
import { queryClient } from '../store/queryClient';
import { clearPersistedCache } from '../store/persistCache';
import { useSecurityStore, getUnlockToken, requestUnlock, resetSecurity } from '../store/security';
import { encryptString, decryptString, type KeyBundle } from './crypto';
import { deviceId } from './device';

const BASE =`${(import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')}/api/v1`;

// ─── Helpers ────────────────────────────────────────────────────────────────

class ApiError extends Error {
  status: number;
  detail?: unknown;
  constructor(status: number, message: string, detail?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

type Params = Record<string, string | number | boolean | undefined>;

/** Network failure (offline, DNS, CORS) surfaces as ApiError status 0 / 'network_error'. */
export const isNetworkError = (e: unknown) => e instanceof ApiError && e.status === 0;

function buildUrl(path: string, params?: Params): string {
  let url = BASE + path;
  if (params) {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
    }
    const qs = sp.toString();
    if (qs) url += '?' + qs;
  }
  return url;
}

async function errorFrom(res: Response): Promise<ApiError> {
  let detail: unknown;
  const text = await res.text().catch(() => '');
  try { detail = JSON.parse(text); } catch { detail = text; }
  const d = typeof detail === 'object' && detail !== null && 'detail' in detail ? (detail as { detail: unknown }).detail : undefined;
  const msg = typeof d === 'string' ? d : Array.isArray(d) ? 'validation_error' : `HTTP ${res.status}`;
  return new ApiError(res.status, msg, detail);
}

// Single-flight refresh: concurrent 401s share one /auth/refresh call.
let refreshing: Promise<boolean> | null = null;
function refreshSession(): Promise<boolean> {
  if (!refreshing) {
    refreshing = (async () => {
      const rt = useAuthStore.getState().refreshToken;
      if (!rt) return false;
      try {
        const res = await fetch(BASE + '/auth/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: rt }),
        });
        if (!res.ok) return false;
        const t = (await res.json()) as { access_token: string; refresh_token: string };
        await useAuthStore.getState().setTokens(t.access_token, t.refresh_token);
        return true;
      } catch {
        return false;
      }
    })().finally(() => { refreshing = null; });
  }
  return refreshing;
}

/** Clear the local session (tokens, unlock state, cached data, UI). Does not call the server. */
export async function clearSession() {
  resetSecurity();
  queryClient.clear();
  void clearPersistedCache();   // HIS-97: the fast-start copy goes with the session
  useUIStore.getState().reset();
  await useAuthStore.getState().clear();
}

interface SendOpts { /** phone id for one free month per phone (X-Device) */ device?: string | null; auth?: boolean; retried?: boolean; unlockRetried?: boolean; /** send the unlock token even while hidden entries are not shown (backup) */ unlock?: boolean }

const SESSION_ERRORS = new Set(['not_authenticated', 'token_expired', 'invalid_token', 'Not authenticated', 'Could not validate credentials']);
const isSessionError = (code: string) => SESSION_ERRORS.has(code) || /token|authenticat/i.test(code);

const hiddenShown = () => hiddenOnScreen(useUIStore.getState());
/** 13 Dec 2026: which hidden things the server may show (X-Reveal). */
const revealHeader = () => {
  const ui = useUIStore.getState();
  if (!hiddenShown()) return 'none';
  return ui.revealSel === null ? 'all' : ui.revealSel.join(',');
};
/** While hidden entries are shown (lock button), list calls ask the server for them too. */
const incHidden = () => (hiddenShown() && getUnlockToken() ? { inc_hidden: true } : undefined);

/** fetch with Bearer + X-Unlock, 401 → refresh once, 403 unlock_required → ask to unlock once. */
async function send(method: string, url: string, body?: unknown, opts: SendOpts = {}): Promise<Response> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const access = useAuthStore.getState().accessToken;
  if (opts.auth !== false && access) headers['Authorization'] = `Bearer ${access}`;
  // Hidden entries come back only while the user chose to show them (lock button in the
  // top bar); unlocking the whole app alone does not show them.
  if (opts.device) headers['X-Device'] = opts.device;
  const unlock = getUnlockToken();
  if (opts.auth !== false && unlock && (hiddenShown() || opts.unlock)) {
    headers['X-Unlock'] = unlock;
    headers['X-Reveal'] = revealHeader();
  }

  let res: Response;
  try {
    res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch (e) {
    throw new ApiError(0, 'network_error', e instanceof Error ? e.message : String(e));
  }
  if (res.ok || opts.auth === false) return res;

  if (res.status === 401 && access) {
    const err = await errorFrom(res.clone());
    // Only session errors refresh/log out; e.g. invalid_credential = wrong app password, not a session problem.
    if (isSessionError(err.message)) {
      if (!opts.retried && (await refreshSession())) return send(method, url, body, { ...opts, retried: true });
      await clearSession();
    }
    return res;
  }

  // 13 Dec 2026: the free month ended and no plan is active: show only the Plans screen
  if (res.status === 402) {
    const err = await errorFrom(res.clone());
    if (err.message === 'subscription_required') {
      queryClient.setQueryData(['billing'], (old: Record<string, unknown> | undefined) => ({ ...(old ?? {}), state: 'expired', enforced: true }));
      void queryClient.invalidateQueries({ queryKey: ['billing'] });
    }
    return res;
  }

  if (res.status === 403 && !opts.unlockRetried) {
    const err = await errorFrom(res.clone());
    // HIS-48: unhiding and lock settings need the password or biometric; a pattern unlock
    // only reveals. The password prompt (needDek) does not offer the pattern.
    const strong = err.message === 'password_required';
    if (err.message === 'unlock_required' || strong) {
      useSecurityStore.setState({ unlockToken: null, unlockExpiresAt: 0 });
      try {
        await requestUnlock(strong
          ? { needDek: true, reason: 'Enter your app password (or use your fingerprint) to continue.' }
          : { reason: 'Unlock to continue.' });
      } catch {
        return res;
      }
      // the call is sent again with the new unlock (it may not have carried one the first time)
      return send(method, url, body, { ...opts, unlock: true, unlockRetried: true });
    }
  }
  return res;
}

async function request<T>(method: string, path: string, body?: unknown, params?: Params, opts?: SendOpts): Promise<T> {
  const res = await send(method, buildUrl(path, params), body, opts);
  if (!res.ok) throw await errorFrom(res);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

const get = <T>(path: string, params?: Record<string, string | number | boolean | undefined>) =>
  request<T>('GET', path, undefined, params);

/** GET a list plus its X-Total-Count header (HIS-27 paging). */
async function getPage<T>(path: string, params?: Params): Promise<{ rows: T[]; total: number }> {
  const res = await send('GET', buildUrl(path, params));
  if (!res.ok) throw await errorFrom(res);
  const rows = (await res.json()) as T[];
  const total = Number(res.headers.get('X-Total-Count') ?? rows.length);
  return { rows, total: Number.isFinite(total) ? total : rows.length };
}

const post = <T>(path: string, body?: unknown) => request<T>('POST', path, body);

const put = <T>(path: string, body?: unknown) => request<T>('PUT', path, body);

const patch = <T>(path: string, body?: unknown) => request<T>('PATCH', path, body);

const del = <T = void>(path: string) => request<T>('DELETE', path);

// ─── Accounts ───────────────────────────────────────────────────────────────

// Translate the wire contract at the API boundary; preserve UI field names.
type Wire = Record<string, any>;
// accountOut/planOut/itemOut adapters (HIS-19/HIS-12) use these helpers.
import { accountTypeMeta } from './accountTypes';
import { today as localToday, mkOf as monthKeyOf } from './format';
import { periodBody, periodLabel, reportFileName, type PeriodState } from './reportPeriod';
const accountOut = (a: Wire): Account => { const t = accountTypeMeta(a.type); return {...a, type: t.value, balance_paise: a.balance, opening_paise: a.opening, icon: t.icon, color: t.color, is_active: a.active ?? a.is_active ?? true} as Account; };
const subOut = (s: Wire): Subcategory => ({...s, is_active: true, txn_count: s.txn_count ?? 0, in_use: !!s.in_use} as Subcategory);
const categoryOut = (c: Wire): Category => ({...c, type: c.kind, subcategories: (c.subs ?? []).map(subOut), color: '#086B55', is_active: true, txn_count: c.txn_count ?? 0, in_use: !!c.in_use, sub_count: c.sub_count ?? (c.subs ?? []).length} as Category);
// ─── Hidden-field encryption (HIS-18) ───────────────────────────────────────
/** Shown in place of an encrypted field when the data key is not in memory. */
export const LOCKED_TEXT = 'Hidden';
const dekNow = () => useSecurityStore.getState().dek;
/** Encrypt `text` when hidden & the DEK is available → [plain, enc]. Undefined = leave unchanged on the server. */
async function sealField(hidden: boolean | undefined, text: string | null | undefined): Promise<[string | null | undefined, string | null | undefined]> {
  if (text === LOCKED_TEXT) return [undefined, undefined]; // placeholder, never overwrite the real value
  let dek = dekNow();
  if (hidden && !dek && text) {
    // HD-11: never send plaintext for a hidden row. Get the data key first (password or biometric).
    try {
      await requestUnlock({ needDek: true, reason: 'Enter your app password to encrypt this hidden entry.' });
    } catch {
      throw new ApiError(428, 'Not saved: hidden entries need your app password to be encrypted.', { detail: 'dek_required' });
    }
    dek = dekNow();
    if (!dek) throw new ApiError(428, 'Not saved: unlock with your app password to encrypt hidden entries.', { detail: 'dek_required' });
  }
  if (hidden && dek) return [null, text ? await encryptString(dek, text) : null];
  if (hidden === false) return [text ?? undefined, null]; // unhide: store plaintext, drop ciphertext
  return [text ?? undefined, undefined];
}
async function openField(enc: unknown, plain: unknown): Promise<string | null> {
  if (typeof enc !== 'string' || !enc) return (plain as string | null) ?? null;
  const dek = dekNow();
  if (!dek) { if (getUnlockToken() && !useSecurityStore.getState().lockedSeen) useSecurityStore.setState({ lockedSeen: true }); return LOCKED_TEXT; }
  try { return await decryptString(dek, enc); } catch { return LOCKED_TEXT; }
}
/** A reference the caller set: '' / null clears it on the server (HIS-26 edit), absent = unchanged. */
const ref = (d: Wire, k: string) => (k in d ? (d[k] || null) : undefined);
const txBody = async (d: Wire) => {
  const [note, enc_note] = await sealField(d.is_hidden, d.note);
  return {type:d.type, amt:d.amount_paise, date:d.date, time:d.time ?? undefined, acc:d.account_id, to_acc:ref(d,'to_account_id'), cat:ref(d,'category_id'), sub:ref(d,'subcategory_id'), item_id:ref(d,'plan_item_id'), rec_id:d.recurring_id, note, enc_note, hidden:d.is_hidden, tags:d.tags, oneoff:d.oneoff};
};
/** Names for entry rows from the query cache (fresh for 30 s) instead of two requests per call. */
const cachedAccounts = () => queryClient.fetchQuery({ queryKey: ['accounts'], queryFn: () => accounts.list(), staleTime: 30_000 });
const cachedCategories = () => queryClient.fetchQuery({ queryKey: ['categories'], queryFn: () => categories.list(), staleTime: 30_000 });
async function txOut(rows: Wire[]): Promise<Transaction[]> {
  const [aa, cc] = await Promise.all([cachedAccounts(), cachedCategories()]);
  rows = await Promise.all(rows.map(async (t) => (t.enc_note ? { ...t, note: await openField(t.enc_note, t.note) } : t)));
  return rows.map(t => { const c = cc.find(c=>c.id===t.cat); return {...t, amount_paise:t.amt, account_id:t.acc, account_name:aa.find(a=>a.id===t.acc)?.name ?? '', to_account_id:t.to_acc, to_account_name:aa.find(a=>a.id===t.to_acc)?.name ?? null, category_id:t.cat, category_name:c?.name ?? null, category_icon:c?.icon ?? null, subcategory_id:t.sub, subcategory_name:c?.subcategories.find(s=>s.id===t.sub)?.name ?? null, plan_item_id:t.item_id, recurring_id:t.rec_id, is_hidden:t.hidden, tags:t.tags ?? [], oneoff:!!t.oneoff, contact_id:null, contact_name:null} as Transaction; });
}
export const accounts = {
  list: async () => (await get<Wire[]>('/accounts')).map(accountOut),
  create: async (d: {name:string; type:Account['type']; balance_paise:number; icon:string; color:string}) => accountOut(await post<Wire>('/accounts',{name:d.name,type:d.type,opening:d.balance_paise})),
  update: async (id:string,d:Partial<Account>) => accountOut(await put<Wire>(`/accounts/${id}`,{name:d.name,type:d.type,opening:d.opening_paise})),
  delete: (id:string) => del(`/accounts/${id}`),
  /** Archive (false) / restore (true): PATCH /accounts/{id} {active}. */
  setActive: async (id:string, active:boolean) => accountOut(await patch<Wire>(`/accounts/${id}`,{active})),
};
export const categories = {
  list: async () => (await get<Wire[]>('/categories')).map(categoryOut),
  create: async (d:{name:string;type:Category['type'];icon:string;color:string}) => categoryOut(await post<Wire>('/categories',{name:d.name,kind:d.type,icon:d.icon})),
  update: async (id:string,d:Partial<Category>) => categoryOut(await patch<Wire>(`/categories/${id}`,{name:d.name,kind:d.type,icon:d.icon})),
  delete: (id:string) => del(`/categories/${id}`),
  createSub: async (id:string,d:{name:string;icon:string}) => subOut(await post<Wire>(`/categories/${id}/subs`,d)),
  updateSub: async (id:string,subId:string,d:Partial<Subcategory>) => subOut(await patch<Wire>(`/categories/${id}/subs/${subId}`,{name:d.name,icon:d.icon})),
  deleteSub: (id:string,subId:string) => del(`/categories/${id}/subs/${subId}`),
};
const txParams = (f?:TransactionFilters): Params => ({from_date:f?.from,to_date:f?.to,type:f?.type,acc:f?.account_id,cat:f?.category_id,sub:f?.subcategory_id,item_id:f?.plan_item_id,text:f?.search,tag:f?.tag,min_amt:f?.min_paise,max_amt:f?.max_paise,inc_hidden:(f?.is_hidden || hiddenShown()) || undefined,limit:f?.limit,offset:f?.offset});
export const transactions = {
  list: async (f?:TransactionFilters) => txOut(await get<Wire[]>('/transactions',txParams(f))),
  /** HIS-27: one page of a search plus the total number of matches. */
  page: async (f:TransactionFilters) => { const r = await getPage<Wire>('/transactions',txParams(f)); return { rows: await txOut(r.rows), total: r.total }; },
  get: async (id:string) => (await txOut([await get<Wire>(`/transactions/${id}`)]))[0],
  create: async (d:Partial<Transaction>) => (await txOut([await post<Wire>('/transactions',await txBody(d))]))[0],
  update: async (id:string,d:Partial<Transaction>) => (await txOut([await put<Wire>(`/transactions/${id}`,await txBody(d))]))[0],
  delete: (id:string) => del(`/transactions/${id}`),
  /** HIS-26 Undo of a delete: the entry returns with the same id. */
  restore: async (id:string) => (await txOut([await post<Wire>(`/transactions/${id}/restore`)]))[0],
  /** HIS-94: every tag on visible entries, for the report filter. */
  tags: () => get<string[]>('/transactions/tags'),
  /** HIS-86 (ES-07): the effect of this entry, from the server's engine; nothing is saved. */
  preview: async (d:Partial<Transaction>, replaceId?:string): Promise<EntryPreview> => {
    // a preview never needs the hidden note, so it is not encrypted (and nothing is stored)
    const b = await txBody({ ...d, note: undefined });
    const r = await post<EntryPreview>('/transactions/preview', { ...b, note: undefined, enc_note: undefined, replace_id: replaceId });
    // a hidden item is previewed only while hidden data is shown; its name comes encrypted
    return { ...r, items: await Promise.all(r.items.map(itemDec)) };
  },
  /** HIS-79: the bill photo as a data URL; a hidden entry's photo is decrypted on the phone. */
  getPhoto: async (id:string): Promise<string | null> => {
    const r = await get<{ mime:string; data:string|null; enc_data:string|null }>(`/transactions/${id}/photo`);
    if (r.data) return `data:${r.mime};base64,${r.data}`;
    if (!r.enc_data) return null;
    let dek = dekNow();
    if (!dek) { await requestUnlock({ needDek: true, reason: 'Enter your app password to show this hidden photo.' }); dek = dekNow(); }
    if (!dek) return null;
    return decryptString(dek, r.enc_data);   // the plaintext is the data URL
  },
  /** HIS-79: `dataUrl` is the shrunk JPEG. Encrypted when the entry is (or is about to be) hidden. */
  putPhoto: async (id:string, dataUrl:string, encrypt:boolean) => {
    const mime = dataUrl.slice(5, dataUrl.indexOf(';')) || 'image/jpeg';
    if (!encrypt) return put(`/transactions/${id}/photo`, { mime, data: dataUrl.slice(dataUrl.indexOf(',') + 1) });
    let dek = dekNow();
    if (!dek) {
      try { await requestUnlock({ needDek: true, reason: 'Enter your app password to encrypt this hidden photo.' }); } catch { /* below */ }
      dek = dekNow();
    }
    if (!dek) throw new ApiError(428, 'Not saved: hidden photos need your app password to be encrypted.', { detail: 'dek_required' });
    return put(`/transactions/${id}/photo`, { mime, enc_data: await encryptString(dek, dataUrl) });
  },
  deletePhoto: (id:string) => del(`/transactions/${id}/photo`),
};

/** HIS-86: before/after of one entry, from POST /transactions/preview. */
export interface PreviewItemSide { spent:number; remaining:number; limit:number; can:number; today_left:number; forecast:number; status:string }
export interface EntryPreview {
  month_key: string;
  before: { formula_es:number; forecast_es:number };
  after: { formula_es:number; forecast_es:number };
  items: { id:string; name:string; before:PreviewItemSide; after:PreviewItemSide }[];
}

// ─── Plans ───────────────────────────────────────────────────────────────────

const itemBody = (d: Wire) => ({name:d.name,E:d.budget_paise,type:d.kind==='reserve'?'occasional':d.kind,done:d.is_done,
  // HIS-29: a fixed item has a due day (1-31); other types send none
  ...(d.kind !== undefined ? {due:d.kind==='fixed' ? (d.due ?? null) : null} : {})});
const itemOut = (i: Wire): PlanItem => ({...i,kind:i.type==='occasional'?'reserve':i.type,budget_paise:i.E,spent_paise:i.spent,reserved_paise:i.remaining,can_paise:i.can,today_can_paise:i.can,daily_limit_paise:i.limit,today_left_paise:i.today_left ?? 0,forecast_over:!!i.forecast_over,today_spent_paise:i.today_spent,forecast_paise:i.forecast,spent_ratio:i.pct,is_done:i.done,transactions_count:0} as PlanItem);
async function planOut(p: Wire): Promise<MonthlyPlan> {
  const items: PlanItem[] = p.items.map(itemOut);
  // HIS-43/46: hidden items and entries make no pending change, so one list fits locked and unlocked
  // HIS-97: the server sends the pending changes with the plan (older servers: one more request)
  const pending: Wire[] = Array.isArray(p.pending) ? p.pending : await get<Wire[]>(`/plans/${p.month_key}/pending`);
  // HIS-43: a hidden item counts nowhere, also when it is shown after unlock
  const counted = items.filter((i) => !i.hidden && !i.removed);
  const days = new Date(Number(p.month_key.slice(0,4)),Number(p.month_key.slice(5)),0).getDate();
  const td = localToday(); const curMk = monthKeyOf(td); const elapsed = p.month_key === curMk ? Number(td.slice(8,10)) : p.month_key < curMk ? days : 0;
  // Saving when the plan was saved = server start_es = M − Σ original estimates (plan_e).
  const startEs = p.closed_start_es ?? p.start_es ?? (p.M - (p.items as Wire[]).reduce((n,i)=>n+(i.plan_e ?? 0),0));
  return {...p,items,created_at:p.created_at ?? p.saved_at,income_paise:p.M,total_budget_paise:counted.reduce((n,i)=>n+i.budget_paise,0),total_spent_paise:p.closed_actual ?? counted.reduce((n,i)=>n+i.spent_paise,0),estimated_saving_paise:p.formula_es,forecast_saving_paise:p.forecast_es,approved_es_paise:p.approved_es,start_es_paise:startEs,saved_money_paise:p.M0 ?? p.M,pending_count:p.pending_count ?? pending.length,pending_delta_paise:p.pending_delta ?? pending.reduce((n:number,c:Wire)=>n+c.amt,0),actual_saving_paise:p.closed_end_es ?? null,is_closed:!!p.closed_date,closed_at:p.closed_date,pending_changes:pending.map(c=>({...c,id:c.key,plan_id:p.id,item_id:null,item_name:c.item,field:'estimated_saving',old_value:'0',new_value:String(c.amt),es_delta_paise:c.amt,changed_at:c.date})),exceeded:p.exceeded.map((e:Wire)=>({id:e.id,item_id:e.item_id,item_name:e.name,date:e.date,over_paise:e.over,now_over_paise:e.now_over ?? e.over,corrected:!!e.corrected,es_before_paise:e.before,es_after_paise:e.after})),alerts:(p.alerts ?? []).map((a:Wire)=>({id:a.id,item_id:a.item_id,item_name:a.item_name ?? '',level:a.level,date:a.date,read:!!a.read,amt_paise:a.amt ?? 0})),days_in_month:days,days_elapsed:elapsed,days_remaining:days-elapsed} as MonthlyPlan;
}
// Hidden plan items (HIS-18): encrypt name/note on save, decrypt on read (wrappers around itemBody/itemOut).
async function itemBodyEnc(d: Wire) {
  const b: Wire = itemBody(d);
  const hidden: boolean | undefined = d.hidden ?? d.is_hidden;
  if (hidden === undefined) return b;
  const [name, enc_name] = await sealField(hidden, d.name);
  const [note, enc_note] = await sealField(hidden, d.note);
  return { ...b, hidden, name: name === null ? 'Hidden item' : name, enc_name, note, enc_note };
}
async function itemDec<T extends Wire>(i: T): Promise<T> {
  if (!i.enc_name && !i.enc_note) return i;
  return { ...i, name: i.enc_name ? await openField(i.enc_name, i.name) : i.name, note: i.enc_note ? await openField(i.enc_note, i.note) : i.note };
}
async function planDec(p: MonthlyPlan): Promise<MonthlyPlan> {
  return { ...p, items: await Promise.all(p.items.map(itemDec)) };
}
export const plans = {
  // Hidden items (and their changes) come back only while the user shows hidden entries
  list: async () => Promise.all((await Promise.all((await get<Wire[]>('/plans', incHidden())).map(planOut))).map(planDec)),
  get: async (mk:string) => planDec(await planOut(await get<Wire>(`/plans/${mk}`, incHidden()))),
  // HIS-44: a copied hidden item stays hidden, with its name encrypted like any hidden item
  create: async (d:{month_key:string;income_paise:number;items?:Array<{name:string;kind:PlanItem['kind'];budget_paise:number;due?:number|null;hidden?:boolean;category_id?:string;subcategory_id?:string;note?:string}>}) => planOut(await post<Wire>('/plans',{month_key:d.month_key,M:d.income_paise,items:await Promise.all((d.items??[]).map((i)=>i.hidden ? itemBodyEnc(i) : itemBody(i)))})),
  update: async (mk:string,d:{income_paise?:number}) => planOut(await patch<Wire>(`/plans/${mk}`,{M:d.income_paise})),
  addItem: async (mk:string,d:Partial<PlanItem>) => itemDec(itemOut(await post<Wire>(`/plans/${mk}/items`,await itemBodyEnc(d)))),
  updateItem: async (mk:string,id:string,d:Partial<PlanItem>) => itemDec(itemOut(await put<Wire>(`/plans/${mk}/items/${id}`,await itemBodyEnc(d)))),
  toggleDone: (mk:string,id:string) => post(`/plans/${mk}/items/${id}/toggle-done`),
  removeItem: (mk:string,id:string) => del(`/plans/${mk}/items/${id}`),
  getPending: (mk:string) => get<Wire[]>(`/plans/${mk}/pending`),
  /** HIS-38: alerts the user has seen. */
  markAlertsRead: (mk:string, ids:string[]) => post<{read:number}>(`/plans/${mk}/alerts/read`,{ids}),
  /** HIS-35: approve exactly the amounts the user saw; a changed amount is refused (409 pending_changed). */
  approve: (mk:string, seen: Array<{id:string;es_delta_paise:number}>) =>
    post<{approved_es:number;skipped:string[]}>(`/plans/${mk}/approve`,{month_key:mk,keys:seen.map(c=>c.id),expected:Object.fromEntries(seen.map(c=>[c.id,c.es_delta_paise]))}),
  /** HIS-29: accounts' total when the month starts; a new plan's money in hand must equal it. */
  moneyInHand: async (mk:string) => (await get<{balance:number}>(`/plans/${mk}/money-in-hand`)).balance,
  closeMonth: async (mk:string) => planOut(await post<Wire>(`/plans/${mk}/close`)),
};
const contactOut = (c:Wire):Contact => ({id:c.id,name:c.name,phone:c.phone,history:c.history??[]});
/** Sprint 8 (HIS-72..HIS-77): contacts, matched by number; shares recorded as "started". */
export const contacts = {
  list: async (search?:string) => (await get<Wire[]>('/contacts', search?.trim() ? {search:search.trim()} : undefined)).map(contactOut),
  create: async (d:{name:string;phone:string}) => contactOut(await post<Wire>('/contacts',d)),
  update: async (id:string,d:{name?:string;phone?:string}) => contactOut(await put<Wire>(`/contacts/${id}`,d)),
  delete: (id:string) => del(`/contacts/${id}`),
  /** Record a share as started; a picked or typed contact not yet listed is saved (no duplicates). */
  shareTo: async (to:{contact_id:string}|{name:string;phone:string}, d:{period:string;pages:number}) =>
    contactOut(await post<Wire>('/contacts/share',{...to,...d})),
};
/** Security flags from GET /settings (Sprint 1 contract). */
export interface SecurityFlags {
  app_lock: boolean;
  finger: boolean;
  face: boolean;
  has_password: boolean;
  has_pattern: boolean;
  has_recovery: boolean;
  bio_enabled: boolean;
  has_keys: boolean;
  onboarded: boolean;
}
export type SettingsWithSecurity = AppSettings & SecurityFlags;
export interface KeysPut { kdf_iter: number; salt_pw: string | null; wrapped_dek_pw: string | null; salt_rk: string | null; wrapped_dek_rk: string | null; }
export interface KeysOut { kdf_iter: number | null; salt_pw: string | null; wrapped_dek_pw: string | null; salt_rk: string | null; wrapped_dek_rk: string | null; }
export interface UnlockOut { unlock_token: string; expires_in: number; }
export type UnlockMethod = 'password' | 'pattern' | 'bio';

const settingsOut = (s:Wire):SettingsWithSecurity => ({...s,theme:themeFromServer(s.theme),app_lock:!!s.app_lock,finger:!!s.finger,face:!!s.face,has_password:!!s.has_password,has_pattern:!!s.has_pattern,has_recovery:s.has_recovery ?? true,bio_enabled:!!s.bio_enabled,has_keys:!!s.has_keys,onboarded:s.onboarded!==false,reminder:{count:s.rem_count??10,start:s.rem_start??'21:00',gap:s.rem_gap??15,morning:s.rem_morning??'09:00',tone:s.rem_tone??'',tone_name:s.rem_tone_name??'Default alarm'},days:s.days??{},security:{lock_enabled:!!s.app_lock,pattern_set:!!s.has_pattern,lock_timeout_minutes:1,recovery_key_set:!!s.has_recovery},last_choice:s.last_choice ?? {},last_choice_account_id:s.last_choice?.acc??null,last_choice_category_id:s.last_choice?.cat??null} as SettingsWithSecurity);
export interface HiddenIndexItem { key: string; name: string; month_key: string; budget_paise: number; entries: number; }
export interface HiddenIndexEntry { key: string; date: string; type: string; amount_paise: number; note: string; category_id: string | null; }
export interface BillingStatus {
  state: 'trial' | 'active' | 'expired';
  enforced: boolean;
  trial_ends_at: string | null;
  expires_at: string | null;
  product_id: string | null;
  auto_renewing: boolean;
  products: string[];
  server_time: string;
  /** false when this account never had the month (its phone already gave one) */
  had_free_month?: boolean;
}
export const billingApi = {
  status: async () => request<BillingStatus>('GET', '/billing/status', undefined, undefined, { device: await deviceId() }),
  verify: (product_id: string, purchase_token: string) => post<BillingStatus>('/billing/verify', { product_id, purchase_token }),
};

export const settings = {
  get: async () => settingsOut(await get<Wire>('/settings')),
  /** 13 Dec 2026: everything hidden, names opened with the data key, for the picker. */
  hiddenIndex: async (): Promise<{ items: HiddenIndexItem[]; entries: HiddenIndexEntry[] }> => {
    const r = await request<Wire>('GET', '/settings/hidden-index', undefined, undefined, { unlock: true });
    return {
      items: await Promise.all((r.items as Wire[]).map(async (i) => ({
        key: `i:${i.id}`, name: (await openField(i.enc_name, i.name)) || 'Hidden item',
        month_key: i.month_key, budget_paise: i.E, entries: i.entries }))),
      entries: await Promise.all((r.entries as Wire[]).map(async (t) => ({
        key: `t:${t.id}`, date: t.date, type: t.type, amount_paise: t.amt,
        note: (await openField(t.enc_note, t.note)) || '', category_id: t.cat ?? null }))),
    };
  },
  setTheme: (theme:AppSettings['theme']) => patch('/settings/theme?'+new URLSearchParams({theme:themeToServer(theme)})),
  /** HIS-51/52/57/60: 422 min_reminders below 10. */
  updateReminders: (d:ReminderSettings) => patch('/settings/reminders',{rem_count:d.count,rem_start:d.start,rem_gap:d.gap,rem_morning:d.morning,rem_tone:d.tone,rem_tone_name:d.tone_name}),
  /** PATCH /settings/security — password or biometric unlock required (HD-10, HIS-48).
   * Checklist run 10 Dec 2026: lock settings send the unlock even while hidden data is not shown. */
  updateSecurity: (d:{app_lock?:boolean;finger?:boolean;face?:boolean}) => request<Wire>('PATCH','/settings/security',d,undefined,{unlock:true}),
  /** Unlock with password / pattern (digits 1–9) / bio secret → unlock token. */
  unlock: (method:UnlockMethod, credential:string) => post<UnlockOut>('/settings/unlock',{method,credential}),
  onboard: async (d:{password:string;pattern?:string|null}) => { const r = await post<Wire>('/settings/onboard',{password:d.password,pattern:d.pattern||undefined}); return {settings:settingsOut(r),unlock_token:r.unlock_token as string,expires_in:(r.expires_in as number|undefined) ?? 600}; },
  /** 2nd break test 09 Dec 2026: the old unlock ends with the old password; the reply carries a new one. */
  changePassword: (d:{current_password:string;new_password:string}) => request<{ok:boolean;unlock_token?:string;expires_in?:number}>('POST','/settings/change-password',d,undefined,{unlock:true}),
  setPattern: (pattern:string|null) => request<void>('POST','/settings/set-pattern',{pattern},undefined,{unlock:true}),
  resetPassword: (d:{recovery_key:string;new_password:string}) => post<{unlock_token:string;new_recovery_key:string;expires_in?:number}>('/settings/reset-password',d),
  /** Needs the unlock that onboarding (or the password) gave (2nd break test 09 Dec 2026). */
  recoveryInitial: () => request<{key:string}>('POST','/settings/recovery-key/initial',undefined,undefined,{unlock:true}),
  recoveryPrepare: () => request<{key:string;prepare_id:string}>('POST','/settings/recovery-key/prepare',undefined,undefined,{unlock:true}),
  recoveryCommit: (prepare_id:string) => request<void>('POST','/settings/recovery-key/commit',{prepare_id},undefined,{unlock:true}),
  getKeys: () => get<KeysOut>('/settings/keys'),
  putKeys: (k:KeyBundle|KeysPut) => request<void>('PUT','/settings/keys',k,undefined,{unlock:true}),
  bioEnable: (secret:string) => request<void>('POST','/settings/bio',{secret},undefined,{unlock:true}),
  bioDisable: () => request<void>('DELETE','/settings/bio',undefined,undefined,{unlock:true}),
  /** HIS-54/57/58: "none" on a day with visible entries is stored as "done". */
  updateDays: (d:Record<string,DayStatus>) => patch<Record<string,DayStatus>>('/settings/days',d),
  pendingDays: () => get<PendingDay[]>('/settings/pending-days'),
/** HIS-24: remember the last account and, per entry type, the last category (keys acc, cat_expense, cat_income). */
  updateLastChoice: (d:Record<string,string>) => patch('/settings/last-choice',d),
};

// ─── Auth (login session) ────────────────────────────────────────────────────

interface SessionOut { access_token: string; refresh_token: string; user: AuthUser; }
export const auth = {
  register: async (email:string, password:string) => { const s = await request<SessionOut>('POST','/auth/register',{email:email.trim().toLowerCase(),password,device_id:await deviceId()},undefined,{auth:false}); await useAuthStore.getState().setSession(s); return s.user; },
  login: async (email:string, password:string) => { const s = await request<SessionOut>('POST','/auth/login',{email:email.trim().toLowerCase(),password,device_id:await deviceId()},undefined,{auth:false}); await useAuthStore.getState().setSession(s); return s.user; },
  /** 2 Jan 2027: forgot password, proved with the app password or the recovery key; logs in. */
  resetPassword: async (email:string, method:'password'|'recovery', credential:string, newPassword:string) => { const s = await request<SessionOut>('POST','/auth/reset-password',{email:email.trim().toLowerCase(),method,credential,new_password:newPassword,device_id:await deviceId()},undefined,{auth:false}); await useAuthStore.getState().setSession(s); return s.user; },
  refresh: () => refreshSession(),
  me: async () => { const u = await get<AuthUser>('/auth/me'); await useAuthStore.getState().setUser(u); return u; },
  /** Revoke the refresh token on the server (best effort), then clear everything locally. */
  logout: async () => {
    const rt = useAuthStore.getState().refreshToken;
    if (rt) { try { await request<void>('POST','/auth/logout',{refresh_token:rt},undefined,{auth:false}); } catch { /* offline: still log out locally */ } }
    await clearSession();
  },
};

/** HD-07: hidden entries only when the user turned it on in report options AND the app is unlocked. */
const reportIncHidden = () => useUIStore.getState().reportIncHidden && !!getUnlockToken() && hiddenShown();
type ReportBody = ReturnType<typeof periodBody>;
export interface ReportHtmlOptions { pages: number[]; hide_amounts: boolean; hide_notes: boolean; }

/**
 * HIS-71 (decision 06 Dec 2026): hidden item names and hidden notes are encrypted on the phone.
 * When a report includes hidden data the phone decrypts them and sends them with that one
 * request; the server uses them for the response only and never stores them.
 */
async function revealHidden(from: string, to: string): Promise<{ names: Record<string, string>; notes: Record<string, string> }> {
  const dek = dekNow();
  if (!dek) return { names: {}, notes: {} };
  const r = await get<{ items: { id: string; enc: string }[]; notes: { id: string; enc: string }[] }>(
    '/reports/hidden-refs', { from_date: from, to_date: to });
  const open = async (rows: { id: string; enc: string }[]) => {
    const out: Record<string, string> = {};
    for (const x of rows.slice(0, 2000)) {
      try { const v = (await decryptString(dek, x.enc)).slice(0, 200); if (v) out[x.id] = v; } catch { /* left as "Hidden item" */ }
    }
    return out;
  };
  return { names: await open(r.items), notes: await open(r.notes) };
}

async function reportBody(p: PeriodState): Promise<ReportBody & { inc_hidden: boolean; names?: Record<string, string>; notes?: Record<string, string> }> {
  // HIS-94: the report filters go with every report request (screen, preview and shared file)
  const f = useUIStore.getState().reportFilters;
  const body = { ...periodBody(p), cat: f.cat || undefined, acc: f.acc || undefined, tag: f.tag || undefined, item: f.item || undefined };
  const inc_hidden = reportIncHidden();
  if (!inc_hidden) return { ...body, inc_hidden };
  return { ...body, inc_hidden, ...(await revealHidden(body.from_date, body.to_date)) };
}

export const reports = {
  getData: async (p: PeriodState): Promise<ReportData> => {
    const body = await reportBody(p);
    const inc_hidden = body.inc_hidden;
    const r=await post<Wire>('/reports/data',body);
    const rows=(a:Wire[]|null|undefined)=>(a??[]).map(x=>({label:x.k,value:(x.v??[]).reduce((n:number,v:number)=>n+v,0),color:x.c}));
    return {...r,period:'custom',from:r.from_date,to:r.to_date,total_income_paise:r.inc,total_expense_paise:r.exp,net_paise:r.bal,by_category:rows(r.cats),expense_trend:rows(r.trend),by_account:rows(r.accts),top_transactions:await txOut(r.transactions??[]),inc_hidden,rate:r.rate,omitted:r.omitted,ive:r.ive,daily:r.daily,trend:r.trend,cats:r.cats,accts:r.accts,budget:r.budget,items:r.items ?? [],estimates:r.estimates ?? [],filter_label:r.filter_label ?? '',calendar:r.calendar ?? [],top:r.top ?? [],yoy:r.yoy ?? null,unusual:r.unusual ?? []};
  },
  /** EX-01..EX-06: the self-contained HTML file, built by the server with only the chosen pages. */
  getHtml: async (p: PeriodState, o: ReportHtmlOptions): Promise<{ html: string; filename: string }> => {
    const q = new URLSearchParams({ pages: o.pages.join(','), hide_amounts: String(o.hide_amounts), hide_notes: String(o.hide_notes) });
    const res = await send('POST', BASE + '/reports/html?' + q, await reportBody(p));
    if (!res.ok) throw await errorFrom(res);
    return { html: await res.text(), filename: res.headers.get('X-Filename') || reportFileName(periodLabel(p)) };
  },
};

// ─── Backup ───────────────────────────────────────────────────────────────────
// Server returns/accepts plain JSON (unlock required); the .hdbak wrapper is encrypted client-side.

export const backup = {
  export: () => request<Wire>('POST', '/backup/export', undefined, undefined, { unlock: true }),
  import: (data: unknown) => request<Wire | undefined>('POST', '/backup/import', data, undefined, { unlock: true }),
};

export { ApiError };
