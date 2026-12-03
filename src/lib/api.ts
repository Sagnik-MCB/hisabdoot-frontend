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
  ShareHistory,
  AppSettings,
  ReportPeriod,
  ReportData,
} from '../types';

const BASE = `${import.meta.env.VITE_API_URL ?? ''}/api/v1`;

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

export const accounts = {
  list: () => get<Account[]>('/accounts'),

  create: (data: {
    name: string;
    type: Account['type'];
    balance_paise: number;
    icon: string;
    color: string;
  }) => post<Account>('/accounts', data),

  update: (id: number, data: Partial<Account>) =>
    put<Account>(`/accounts/${id}`, data),

  delete: (id: number) => del(`/accounts/${id}`),
};

// ─── Categories ─────────────────────────────────────────────────────────────

export const categories = {
  list: () => get<Category[]>('/categories'),

  create: (data: {
    name: string;
    type: Category['type'];
    icon: string;
    color: string;
  }) => post<Category>('/categories', data),

  update: (id: number, data: Partial<Category>) =>
    put<Category>(`/categories/${id}`, data),

  delete: (id: number) => del(`/categories/${id}`),

  createSub: (categoryId: number, data: { name: string; icon: string }) =>
    post<Subcategory>(`/categories/${categoryId}/subcategories`, data),

  updateSub: (categoryId: number, subId: number, data: Partial<Subcategory>) =>
    put<Subcategory>(`/categories/${categoryId}/subcategories/${subId}`, data),

  deleteSub: (categoryId: number, subId: number) =>
    del(`/categories/${categoryId}/subcategories/${subId}`),
};

// ─── Transactions ────────────────────────────────────────────────────────────

export const transactions = {
  list: (filters?: TransactionFilters) =>
    get<Transaction[]>('/transactions', filters as Record<string, string | number | boolean | undefined>),

  get: (id: number) => get<Transaction>(`/transactions/${id}`),

  create: (data: {
    date: string;
    time?: string;
    type: Transaction['type'];
    amount_paise: number;
    account_id: number;
    to_account_id?: number;
    category_id?: number;
    subcategory_id?: number;
    note?: string;
    contact_id?: number;
    plan_item_id?: number;
    recurring_id?: number;
    is_hidden?: boolean;
  }) => post<Transaction>('/transactions', data),

  update: (id: number, data: Partial<Transaction>) =>
    put<Transaction>(`/transactions/${id}`, data),

  delete: (id: number) => del(`/transactions/${id}`),
};

// ─── Plans ───────────────────────────────────────────────────────────────────

export const plans = {
  list: () => get<MonthlyPlan[]>('/plans'),

  get: (monthKey: string) => get<MonthlyPlan>(`/plans/${monthKey}`),

  create: (data: {
    month_key: string;
    income_paise: number;
    items?: Array<{
      name: string;
      kind: PlanItem['kind'];
      budget_paise: number;
      category_id?: number;
      subcategory_id?: number;
      note?: string;
    }>;
  }) => post<MonthlyPlan>('/plans', data),

  update: (monthKey: string, data: { income_paise?: number }) =>
    patch<MonthlyPlan>(`/plans/${monthKey}`, data),

  addItem: (monthKey: string, data: {
    name: string;
    kind: PlanItem['kind'];
    budget_paise: number;
    category_id?: number;
    subcategory_id?: number;
    note?: string;
  }) => post<PlanItem>(`/plans/${monthKey}/items`, data),

  updateItem: (monthKey: string, itemId: number, data: Partial<PlanItem>) =>
    put<PlanItem>(`/plans/${monthKey}/items/${itemId}`, data),

  toggleDone: (monthKey: string, itemId: number) =>
    patch<PlanItem>(`/plans/${monthKey}/items/${itemId}/toggle`),

  removeItem: (monthKey: string, itemId: number) =>
    del(`/plans/${monthKey}/items/${itemId}`),

  getPending: (monthKey: string) =>
    get<{ changes: MonthlyPlan['pending_changes'] }>(`/plans/${monthKey}/pending`),

  approve: (monthKey: string) =>
    post<MonthlyPlan>(`/plans/${monthKey}/approve`),

  closeMonth: (monthKey: string) =>
    post<MonthlyPlan>(`/plans/${monthKey}/close`),
};

// ─── Recurring ───────────────────────────────────────────────────────────────

export const recurring = {
  list: () => get<RecurringEntry[]>('/recurring'),

  create: (data: {
    name: string;
    type: RecurringEntry['type'];
    amount_paise: number;
    frequency: RecurringEntry['frequency'];
    day_of_month?: number;
    day_of_week?: number;
    start_date: string;
    end_date?: string;
    account_id: number;
    to_account_id?: number;
    category_id?: number;
    subcategory_id?: number;
    note?: string;
    plan_item_id?: number;
  }) => post<RecurringEntry>('/recurring', data),

  update: (id: number, data: Partial<RecurringEntry>) =>
    put<RecurringEntry>(`/recurring/${id}`, data),

  delete: (id: number) => del(`/recurring/${id}`),

  postDue: (id: number) =>
    post<Transaction>(`/recurring/${id}/post`),
};

// ─── Contacts ────────────────────────────────────────────────────────────────

export const contacts = {
  list: (search?: string) =>
    get<Contact[]>('/contacts', search ? { search } : undefined),

  create: (data: { name: string; phone?: string; avatar_color?: string }) =>
    post<Contact>('/contacts', data),

  update: (id: number, data: Partial<Contact>) =>
    put<Contact>(`/contacts/${id}`, data),

  delete: (id: number) => del(`/contacts/${id}`),

  recordShare: (contactId: number, data: {
    amount_paise: number;
    direction: ShareHistory['direction'];
    date: string;
    note?: string;
    transaction_id?: number;
  }) => post<ShareHistory>(`/contacts/${contactId}/shares`, data),
};

// ─── Settings ────────────────────────────────────────────────────────────────

export const settings = {
  get: () => get<AppSettings>('/settings'),

  setTheme: (theme: AppSettings['theme']) =>
    patch<AppSettings>('/settings/theme', { theme }),

  updateReminders: (data: AppSettings['reminder']) =>
    patch<AppSettings>('/settings/reminders', data),

  updateSecurity: (data: Partial<AppSettings['security']>) =>
    patch<AppSettings>('/settings/security', data),

  changePassword: (data: { current_password: string; new_password: string }) =>
    post<{ ok: boolean }>('/settings/change-password', data),

  setPattern: (data: { pattern: string }) =>
    post<{ ok: boolean }>('/settings/pattern', data),

  newRecoveryKey: () =>
    post<{ recovery_key: string }>('/settings/recovery-key'),

  unlock: (data: { pattern?: string; password?: string; recovery_key?: string }) =>
    post<{ ok: boolean; token?: string }>('/settings/unlock', data),

  updateDays: (data: { work_days: number[] }) =>
    patch<AppSettings>('/settings/work-days', data),

  updateLastChoice: (data: {
    last_choice_account_id?: number;
    last_choice_category_id?: number;
  }) => patch<AppSettings>('/settings/last-choice', data),

  onboard: (data: {
    income_paise: number;
    account_name: string;
    account_type: Account['type'];
  }) => post<AppSettings>('/settings/onboard', data),
};

// ─── Reports ─────────────────────────────────────────────────────────────────

export const reports = {
  getData: (params: {
    period: ReportPeriod;
    from?: string;
    to?: string;
    account_id?: number;
    category_id?: number;
  }) => get<ReportData>('/reports', params as Record<string, string | number | boolean | undefined>),

  getHtml: (params: {
    period: ReportPeriod;
    from?: string;
    to?: string;
  }) => get<{ html: string }>('/reports/html', params as Record<string, string | number | boolean | undefined>),
};

// ─── Backup ───────────────────────────────────────────────────────────────────

export const backup = {
  export: async (): Promise<Blob> => {
    const res = await fetch(`${BASE}/backup/export`, {
      method: 'GET',
      credentials: 'include',
    });
    if (!res.ok) {
      throw new ApiError(res.status, `Export failed: HTTP ${res.status}`);
    }
    return res.blob();
  },

  import: async (file: File): Promise<{ ok: boolean; message: string }> => {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch(`${BASE}/backup/import`, {
      method: 'POST',
      credentials: 'include',
      body: form,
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
