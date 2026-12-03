/**
 * API client for HisabDoot backend.
 * Base URL: /api/v1
 */

import type {
  Account,
  Category,
  Subcategory,
  Transaction,
  TransactionFilters,
  MonthlyPlan,
  PlanItem,
  RecurringEntry,
  Contact,
  AppSettings,
  ReportPeriod,
  ReportData,
} from '../types';

const BASE = `${(import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')}/api/v1`;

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

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  params?: Record<string, string | number | boolean | undefined>,
): Promise<T> {
  let url = BASE + path;

  if (params) {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') {
        sp.set(k, String(v));
      }
    }
    const qs = sp.toString();
    if (qs) url += '?' + qs;
  }

  const headers: Record<string, string> = {};
  let bodyStr: string | undefined;

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    bodyStr = JSON.stringify(body);
  }

  const res = await fetch(url, {
    method,
    headers,
    body: bodyStr,
    credentials: 'include',
  });

  if (!res.ok) {
    let detail: unknown;
    try {
      detail = await res.json();
    } catch {
      detail = await res.text();
    }
    const msg =
      typeof detail === 'object' && detail !== null && 'detail' in detail
        ? String((detail as { detail: unknown }).detail)
        : `HTTP ${res.status}`;
    throw new ApiError(res.status, msg, detail);
  }

  if (res.status === 204) return undefined as T;

  return res.json() as Promise<T>;
}

const get = <T>(path: string, params?: Record<string, string | number | boolean | undefined>) =>
  request<T>('GET', path, undefined, params);

const post = <T>(path: string, body?: unknown) => request<T>('POST', path, body);

const put = <T>(path: string, body?: unknown) => request<T>('PUT', path, body);

const patch = <T>(path: string, body?: unknown) => request<T>('PATCH', path, body);

const del = <T = void>(path: string) => request<T>('DELETE', path);

// ─── Accounts ───────────────────────────────────────────────────────────────

// Translate the wire contract at the API boundary; preserve UI field names.
type Wire = Record<string, any>;
const accountOut = (a: Wire): Account => ({...a, type: a.type === 'bank' ? 'savings' : a.type, balance_paise: a.balance, opening_paise: a.opening, icon: a.type === 'cash' ? '💵' : '🏦', color: '#086B55', is_active: true} as Account);
const categoryOut = (c: Wire): Category => ({...c, type: c.kind, subcategories: c.subs ?? [], color: '#086B55', is_active: true} as Category);
const txBody = (d: Wire) => ({type:d.type, amt:d.amount_paise, date:d.date, time:d.time ?? undefined, acc:d.account_id, to_acc:d.to_account_id, cat:d.category_id, sub:d.subcategory_id, item_id:d.plan_item_id, rec_id:d.recurring_id, note:d.note ?? undefined, hidden:d.is_hidden});
async function txOut(rows: Wire[]): Promise<Transaction[]> {
  const [aa, cc] = await Promise.all([accounts.list(), categories.list()]);
  return rows.map(t => { const c = cc.find(c=>c.id===t.cat); return {...t, amount_paise:t.amt, account_id:t.acc, account_name:aa.find(a=>a.id===t.acc)?.name ?? '', to_account_id:t.to_acc, to_account_name:aa.find(a=>a.id===t.to_acc)?.name ?? null, category_id:t.cat, category_name:c?.name ?? null, category_icon:c?.icon ?? null, subcategory_id:t.sub, subcategory_name:c?.subcategories.find(s=>s.id===t.sub)?.name ?? null, plan_item_id:t.item_id, recurring_id:t.rec_id, is_hidden:t.hidden, contact_id:null, contact_name:null} as Transaction; });
}
export const accounts = {
  list: async () => (await get<Wire[]>('/accounts')).map(accountOut),
  create: async (d: {name:string; type:Account['type']; balance_paise:number; icon:string; color:string}) => accountOut(await post<Wire>('/accounts',{name:d.name,type:d.type,opening:d.balance_paise})),
  update: async (id:string,d:Partial<Account>) => accountOut(await put<Wire>(`/accounts/${id}`,{name:d.name,type:d.type,opening:d.opening_paise})),
  delete: (id:string) => del(`/accounts/${id}`),
};
export const categories = {
  list: async () => (await get<Wire[]>('/categories')).map(categoryOut),
  create: async (d:{name:string;type:Category['type'];icon:string;color:string}) => categoryOut(await post<Wire>('/categories',{name:d.name,kind:d.type,icon:d.icon})),
  update: async (id:string,d:Partial<Category>) => categoryOut(await put<Wire>(`/categories/${id}`,{name:d.name,kind:d.type,icon:d.icon})),
  delete: (id:string) => del(`/categories/${id}`),
  createSub: (id:string,d:{name:string;icon:string}) => post<Subcategory>(`/categories/${id}/subs`,d),
  updateSub: (id:string,subId:string,d:Partial<Subcategory>) => put<Subcategory>(`/categories/${id}/subs/${subId}`,d),
  deleteSub: (id:string,subId:string) => del(`/categories/${id}/subs/${subId}`),
};
export const transactions = {
  list: async (f?:TransactionFilters) => txOut(await get<Wire[]>('/transactions',{from_date:f?.from,to_date:f?.to,type:f?.type,acc:f?.account_id,cat:f?.category_id,text:f?.search,inc_hidden:f?.is_hidden})),
  get: async (id:string) => (await txOut([await get<Wire>(`/transactions/${id}`)]))[0],
  create: async (d:Partial<Transaction>) => (await txOut([await post<Wire>('/transactions',txBody(d))]))[0],
  update: async (id:string,d:Partial<Transaction>) => (await txOut([await put<Wire>(`/transactions/${id}`,txBody(d))]))[0],
  delete: (id:string) => del(`/transactions/${id}`),
};

// ─── Plans ───────────────────────────────────────────────────────────────────

const itemBody = (d: Wire) => ({name:d.name,E:d.budget_paise,type:d.kind==='reserve'?'occasional':d.kind,done:d.is_done});
const itemOut = (i: Wire): PlanItem => ({...i,kind:i.type==='occasional'?'reserve':i.type,budget_paise:i.E,spent_paise:i.spent,reserved_paise:i.remaining,can_paise:i.can,today_can_paise:i.can,daily_limit_paise:i.limit,today_spent_paise:i.today_spent,forecast_paise:i.forecast,spent_ratio:i.pct,is_done:i.done,transactions_count:0} as PlanItem);
async function planOut(p: Wire): Promise<MonthlyPlan> {
  const items: PlanItem[] = p.items.map(itemOut);
  const pending = await get<Wire[]>(`/plans/${p.month_key}/pending`);
  const days = new Date(Number(p.month_key.slice(0,4)),Number(p.month_key.slice(5)),0).getDate();
  const today = new Date(); const elapsed = p.month_key === today.toISOString().slice(0,7) ? today.getDate() : p.month_key < today.toISOString().slice(0,7) ? days : 0;
  return {...p,items,income_paise:p.M,total_budget_paise:items.reduce((n,i)=>n+i.budget_paise,0),total_spent_paise:items.reduce((n,i)=>n+i.spent_paise,0),estimated_saving_paise:p.formula_es,forecast_saving_paise:p.forecast_es,approved_es_paise:p.approved_es,actual_saving_paise:p.closed_actual,is_closed:!!p.closed_date,closed_at:p.closed_date,pending_changes:pending.map(c=>({...c,id:c.key,plan_id:p.id,item_id:null,item_name:c.item,field:'estimated_saving',old_value:'0',new_value:String(c.amt),changed_at:c.date})),exceeded:p.exceeded.map((e:Wire)=>({...e,item_name:e.name,over_paise:e.over,budget_paise:e.before,spent_paise:e.after})),days_in_month:days,days_elapsed:elapsed,days_remaining:days-elapsed,created_at:p.saved_at??'',updated_at:p.saved_at??''} as MonthlyPlan;
}
export const plans = {
  list: async () => Promise.all((await get<Wire[]>('/plans')).map(planOut)),
  get: async (mk:string) => planOut(await get<Wire>(`/plans/${mk}`)),
  create: async (d:{month_key:string;income_paise:number;items?:Array<{name:string;kind:PlanItem['kind'];budget_paise:number;category_id?:string;subcategory_id?:string;note?:string}>}) => planOut(await post<Wire>('/plans',{month_key:d.month_key,M:d.income_paise,items:(d.items??[]).map(itemBody)})),
  update: async (mk:string,d:{income_paise?:number}) => planOut(await patch<Wire>(`/plans/${mk}`,{M:d.income_paise})),
  addItem: async (mk:string,d:Partial<PlanItem>) => itemOut(await post<Wire>(`/plans/${mk}/items`,itemBody(d))),
  updateItem: async (mk:string,id:string,d:Partial<PlanItem>) => itemOut(await put<Wire>(`/plans/${mk}/items/${id}`,itemBody(d))),
  toggleDone: (mk:string,id:string) => post(`/plans/${mk}/items/${id}/toggle-done`),
  removeItem: (mk:string,id:string) => del(`/plans/${mk}/items/${id}`),
  getPending: (mk:string) => get<Wire[]>(`/plans/${mk}/pending`),
  approve: async (mk:string, keys?: string[]) => post(`/plans/${mk}/approve`,{month_key:mk,keys:keys ?? (await get<Wire[]>(`/plans/${mk}/pending`)).map(c=>c.key)}),
  closeMonth: async (mk:string) => planOut(await post<Wire>(`/plans/${mk}/close`)),
};
const recBody = (d:Wire) => ({name:d.name,type:d.type,amt:d.amount_paise,freq:d.frequency,start:d.start_date,acc:d.account_id,cat:d.category_id,active:d.is_active});
const recOut = (r:Wire):RecurringEntry => ({...r,amount_paise:r.amt,frequency:r.freq,start_date:r.start,account_id:r.acc,category_id:r.cat,is_active:r.active,last_posted_date:r.last,next_due_date:r.next_due} as RecurringEntry);
export const recurring = {
  list: async () => (await get<Wire[]>('/recurring')).map(recOut),
  create: async (d:Partial<RecurringEntry>) => recOut(await post<Wire>('/recurring',recBody(d))),
  update: async (id:string,d:Partial<RecurringEntry>) => recOut(await put<Wire>(`/recurring/${id}`,recBody(d))),
  delete: (id:string) => del(`/recurring/${id}`),
  postDue: (_id:string) => post('/recurring/post-due'),
};
const contactOut = (c:Wire):Contact => ({...c,avatar_color:'#086B55',history:c.history??[]} as Contact);
export const contacts = {
  list: async (search?:string) => (await get<Wire[]>('/contacts')).map(contactOut).filter(c=>!search||c.name.toLowerCase().includes(search.toLowerCase())),
  create: async (d:{name:string;phone?:string;avatar_color?:string}) => contactOut(await post<Wire>('/contacts',{name:d.name,phone:d.phone??''})),
  update: async (id:string,d:Partial<Contact>) => contactOut(await put<Wire>(`/contacts/${id}`,d)),
  delete: (id:string) => del(`/contacts/${id}`),
  recordShare: (id:string,d:{period:string;pages?:number}) => post(`/contacts/${id}/share?`+new URLSearchParams({period:d.period,pages:String(d.pages??6)})),
};
const settingsOut = (s:Wire):AppSettings => ({...s,reminder:{enabled:s.rem_count>0,time:s.rem_start,days:[0,1,2,3,4,5,6]},security:{lock_enabled:s.app_lock,pattern_set:s.has_pattern,lock_timeout_minutes:0,recovery_key_set:false},last_choice_account_id:s.last_choice?.acc??null,last_choice_category_id:s.last_choice?.cat??null} as AppSettings);
export const settings = {
  get: async () => settingsOut(await get<Wire>('/settings')),
  setTheme: (theme:AppSettings['theme']) => patch('/settings/theme?'+new URLSearchParams({theme})),
  updateReminders: (d:AppSettings['reminder']) => patch('/settings/reminders',{rem_count:d.enabled?1:0,rem_start:d.time}),
  updateSecurity: (d:Partial<AppSettings['security']>) => patch('/settings/security',{app_lock:d.lock_enabled}),
  changePassword: (d:{current_password:string;new_password:string}) => post<{ok:boolean}>('/settings/change-password',d),
  resetPassword: (d:{recovery_key:string;new_password:string}) => post("/settings/reset-password",d),
  setPattern: (d:{pattern:string}) => post<{ok:boolean}>('/settings/set-pattern',d),
  newRecoveryKey: async () => ({recovery_key:(await post<{key:string}>('/settings/new-recovery-key')).key}),
  unlock: (d:{pattern?:string;password?:string;recovery_key?:string}) => post('/settings/unlock',{credential:d.password??d.pattern??d.recovery_key,type:d.password!==undefined?'password':d.pattern!==undefined?'pattern':'recovery'}),
  updateDays: (d:{work_days:number[]}) => patch('/settings/days',d),
  updateLastChoice: (d:{last_choice_account_id?:string;last_choice_category_id?:string}) => patch('/settings/last-choice',{acc:d.last_choice_account_id,cat:d.last_choice_category_id}),
  onboard: async (d:{password:string}) => settingsOut(await post<Wire>('/settings/onboard',d)),
};
export const reports = {
  getData: async (d:{period:ReportPeriod;from?:string;to?:string;account_id?:string;category_id?:string}):Promise<ReportData> => {
    const r=await post<Wire>('/reports/data',{kind:d.period==='custom'?'custom':'month',from_date:d.from,to_date:d.to});
    const rows=(a:Wire[])=>a.map(x=>({label:x.k,value:x.v.reduce((n:number,v:number)=>n+v,0),color:x.c}));
    return {...r,period:d.period,from:r.from_date,to:r.to_date,total_income_paise:r.inc,total_expense_paise:r.exp,net_paise:r.bal,by_category:rows(r.cats),by_month:rows(r.trend),by_account:rows(r.accts),top_transactions:await txOut(r.transactions??[])};
  },
  getHtml: async (d:{period:ReportPeriod;from?:string;to?:string}) => {const res=await fetch(BASE+'/reports/html',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'custom',from_date:d.from,to_date:d.to})});if(!res.ok)throw new ApiError(res.status,'Report failed');return {html:await res.text()};},
};

// ─── Backup ───────────────────────────────────────────────────────────────────

export const backup = {
  export: async (): Promise<Blob> => {
    const res = await fetch(`${BASE}/backup/export`, {
      method: 'POST',
      credentials: 'include',
    });
    if (!res.ok) {
      throw new ApiError(res.status, `Export failed: HTTP ${res.status}`);
    }
    return res.blob();
  },

  import: async (file: File): Promise<{ ok: boolean; message: string }> => {
    const form = JSON.parse(await file.text());
    const res = await fetch(`${BASE}/backup/import`, {
      method: 'POST',
      credentials: 'include',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(form),
    });
    if (!res.ok) {
      let detail: unknown;
      try { detail = await res.json(); } catch { detail = await res.text(); }
      const msg =
        typeof detail === 'object' && detail !== null && 'detail' in detail
          ? String((detail as { detail: unknown }).detail)
          : `HTTP ${res.status}`;
      throw new ApiError(res.status, msg, detail);
    }
    return res.json();
  },
};

export { ApiError };
