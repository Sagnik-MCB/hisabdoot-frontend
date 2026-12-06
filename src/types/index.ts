/**
 * TypeScript types for HisabDoot matching the backend schemas.
 */

// ─── Accounts ──────────────────────────────────────────────────────────────

export type AccountType = 'cash' | 'bank' | 'upi' | 'card' | 'wallet';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  balance_paise: number;
  opening_paise?: number;
  icon: string;
  color: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

// ─── Categories ────────────────────────────────────────────────────────────

export interface Subcategory {
  id: string;
  category_id: string;
  name: string;
  icon: string;
  sort_order: number;
  is_active: boolean;
  txn_count?: number;  // visible entries (hidden ones are never counted, HD-04)
  in_use?: boolean;    // any entry, hidden included: blocks delete
}

export interface Category {
  id: string;
  name: string;
  type: 'expense' | 'income' | 'transfer';
  icon: string;
  color: string;
  sort_order: number;
  is_active: boolean;
  subcategories: Subcategory[];
  txn_count?: number;
  in_use?: boolean;
  sub_count?: number;
}

// ─── Transactions ───────────────────────────────────────────────────────────

export interface Transaction {
  id: string;
  date: string; // ISO date "2026-11-05"
  time: string | null; // "HH:MM"
  type: 'expense' | 'income' | 'transfer';
  amount_paise: number;
  account_id: string;
  account_name: string;
  to_account_id: string | null;
  to_account_name: string | null;
  category_id: string | null;
  category_name: string | null;
  category_icon: string | null;
  subcategory_id: string | null;
  subcategory_name: string | null;
  note: string | null;
  contact_id: string | null;
  contact_name: string | null;
  plan_item_id: string | null;
  recurring_id: string | null;
  is_hidden: boolean;
  tags: string[];
  oneoff: boolean;
  created_at: string;
  updated_at: string;
  /** HIS-38: alerts raised by this save (create/update/restore responses only). */
  new_alerts?: NewAlert[];
  /** HIS-79: a bill photo is attached (fetched separately). */
  has_photo?: boolean;
}

export interface TransactionFilters {
  from?: string;
  to?: string;
  type?: 'expense' | 'income' | 'transfer';
  account_id?: string;
  category_id?: string;
  subcategory_id?: string;
  contact_id?: string;
  plan_item_id?: string;
  is_hidden?: boolean;
  search?: string;
  tag?: string;
  min_paise?: number;
  max_paise?: number;
  limit?: number;
  offset?: number;
}

// ─── Plans ──────────────────────────────────────────────────────────────────

export type PlanItemKind = 'daily' | 'reserve' | 'fixed';
export type PlanItemStatus = 'Safe' | 'Overspend Risk' | 'Watch' | 'Critical' | 'Exceeded' | 'Completed';

export interface PlanItem {
  id: string;
  plan_id: string;
  name: string;
  kind: PlanItemKind;
  budget_paise: number;
  spent_paise: number;
  reserved_paise: number;
  can_paise: number;
  today_can_paise: number;
  daily_limit_paise: number;
  /** Signed: today's limit − spent today (negative = over today's limit). */
  today_left_paise: number;
  /** Watch status caused by forecast above estimate (BRD 4.6). */
  forecast_over: boolean;
  today_spent_paise: number;
  forecast_paise: number;
  spent_ratio: number;
  status: PlanItemStatus;
  is_done: boolean;
  removed?: boolean;
  /** Fixed item: day of the month it is due (HIS-29). */
  due?: number | null;
  hidden?: boolean;
  category_id: string | null;
  category_name: string | null;
  category_icon: string | null;
  subcategory_id: string | null;
  note: string | null;
  sort_order: number;
  transactions_count: number;
}

export interface PlanChange {
  cause?: string;
  id: string;
  plan_id: string;
  item_id: string | null;
  item_name: string | null;
  field: string;
  old_value: string | null;
  new_value: string | null;
  changed_at: string;
  /** Server-computed change to the estimated saving, paise (+ raises ES) */
  es_delta_paise: number;
}

/** HIS-39: kept for good, even after the overspend is corrected (decision 06 Dec 2026). */
export interface ExceededRecord {
  id: string;
  item_id: string;
  item_name: string;
  /** Date first exceeded */
  date: string;
  /** Largest amount over the estimate */
  over_paise: number;
  /** Amount over the estimate now (0 when no longer over) */
  now_over_paise: number;
  /** An entry was deleted or reduced after the item exceeded */
  corrected: boolean;
  es_before_paise: number;
  es_after_paise: number;
}

export type AlertLevel = 'Overspend Risk' | 'Watch' | 'Critical' | 'Exceeded';

/** HIS-38: each level alerts once per item. */
export interface Alert {
  id: string;
  item_id: string;
  item_name: string;
  level: AlertLevel;
  date: string;
  read: boolean;
  /** Exceeded: the item's pending saving change (negative), else 0 */
  amt_paise: number;
}

export interface NewAlert {
  item_id: string;
  level: AlertLevel;
}

export interface MonthlyPlan {
  id: string;
  month_key: string; // "2026-11"
  income_paise: number;
  total_budget_paise: number;
  total_spent_paise: number;
  estimated_saving_paise: number;
  forecast_saving_paise: number;
  actual_saving_paise: number | null;
  approved_es_paise: number | null;
  /** Saving when the plan was saved: M − sum(original estimates) (server start_es) */
  start_es_paise: number;
  /** Money in hand as saved with the plan (server M0); a correction of M is a pending change. */
  saved_money_paise: number;
  /** All pending changes, hidden ones included (BR-06): approved + pending_delta = formula ES. */
  pending_count: number;
  pending_delta_paise: number;
  /** Pending changes not listed because the app is locked (HD-04). */
  is_closed: boolean;
  closed_at: string | null;
  items: PlanItem[];
  pending_changes: PlanChange[];
  exceeded: ExceededRecord[];
  alerts: Alert[];
  days_in_month: number;
  days_elapsed: number;
  days_remaining: number;
  /** HIS-87 (RM-10): days marked Pending in this month (up to today) and in any month. */
  pending_days?: number;
  pending_days_total?: number;
  created_at: string;
  updated_at: string;
}

// ─── Recurring ──────────────────────────────────────────────────────────────

export type RecurringFreq = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface RecurringEntry {
  id: string;
  name: string;
  type: 'expense' | 'income' | 'transfer';
  amount_paise: number;
  frequency: RecurringFreq;
  day_of_month: number | null;
  day_of_week: number | null;
  start_date: string;
  end_date: string | null;
  account_id: string;
  account_name: string;
  to_account_id: string | null;
  to_account_name: string | null;
  category_id: string | null;
  category_name: string | null;
  category_icon: string | null;
  subcategory_id: string | null;
  note: string | null;
  plan_item_id: string | null;
  is_active: boolean;
  /** HIS-43: hidden entries it posts are hidden too (count nowhere) */
  is_hidden?: boolean;
  last_posted_date: string | null;
  next_due_date: string | null;
  created_at: string;
}

// ─── Contacts ───────────────────────────────────────────────────────────────

/** Sprint 8 (CT-06): one report share. WhatsApp reports no delivery, so it is always "started". */
export interface ShareHistory {
  id: string;
  date: string;      // YYYY-MM-DD
  period: string;    // report label, e.g. "Dec 2026"
  pages: number;
  status: 'started';
}

export interface Contact {
  id: string;
  name: string;
  phone: string;     // +<digits>, e.g. +919876543210
  history: ShareHistory[];   // newest first
}

// ─── Settings ───────────────────────────────────────────────────────────────

export interface ReminderSettings {
  /** Sprint 6 (HIS-50..60): day-end reminders, 10 or more, every `gap` minutes from `start`. */
  count: number;
  start: string; // "HH:MM"
  gap: number; // minutes
  morning: string; // "HH:MM", reminder after a Pending day (HIS-57)
  tone: string; // phone tone URI; "" = default alarm (HIS-60)
  tone_name: string;
}

export type DayStatus = 'done' | 'none' | 'pending';

export interface PendingDay {
  date: string;
  count: number; // visible entries on that date
}

export interface SecuritySettings {
  lock_enabled: boolean;
  lock_timeout_minutes: number;
  pattern_set: boolean;
  recovery_key_set: boolean;
}

export interface AppSettings {
  id: string;
  theme: 'light' | 'dark' | 'system';
  currency: string;
  reminder: ReminderSettings;
  /** Day states (HIS-54/57/58): done, none (no transactions) or pending. */
  days: Record<string, DayStatus>;
  security: SecuritySettings;
  onboarded: boolean;
  last_choice: Record<string, string>;
  last_choice_account_id: string | null;
  last_choice_category_id: string | null;
  work_days: number[]; // 0=Sun..6=Sat
  updated_at: string;
}

// ─── Reports ────────────────────────────────────────────────────────────────

export type ReportPeriod = 'this_month' | 'last_month' | 'last_3' | 'last_6' | 'this_year' | 'custom';

export interface ChartRow {
  label: string;
  value: number;
  color?: string;
}

export interface ReportData {
  period: ReportPeriod;
  from: string;
  to: string;
  total_income_paise: number;
  total_expense_paise: number;
  net_paise: number;
  by_category: ChartRow[];
  /** Expense trend over recent months (server `trend`, summed per month). */
  expense_trend: ChartRow[];
  by_account: ChartRow[];
  top_transactions: Transaction[];
  /** Hidden entries were included (HD-07, unlock required). */
  inc_hidden: boolean;
  /** Savings rate in whole percent, null without income. */
  rate?: number | null;
  /** Summary figures left out (e.g. hidden-only period). */
  omitted?: boolean;
  // Raw chart series from /reports/data (RP-04).
  ive?: ReportSeriesRow[] | null;
  daily?: ReportSeriesRow[] | null;
  trend?: ReportSeriesRow[] | null;
  cats?: ReportSeriesRow[] | null;
  accts?: ReportSeriesRow[] | null;
  budget?: ReportSeriesRow[] | null;
  /** HIS-94: e.g. "Food · Cash · #office"; '' when nothing is filtered. */
  filter_label?: string;
  /** HIS-108 (RP-07) */
  calendar?: { d: string; v: number }[];
  top?: TopSpend[];
  yoy?: YearOnYear | null;
  unusual?: UnusualSpend[];
}

export interface TopSpend { id: string; date: string; cat: string; cat_id: string | null; amt: number; note: string }
export interface YearOnYear {
  from_date: string;
  to_date: string;
  inc: number;
  exp: number;
  cats: { k: string; id: string | null; now: number; prev: number }[];
}
/** Decision 06 Dec 2026: a category at 1.5x its 3-month average and ₹500 more, or one entry 3x the usual. */
export interface UnusualSpend { kind: 'category' | 'entry'; k: string; id: string | null; txn_id?: string; now: number; avg: number; a: string; b: string }

/** One chart row as sent by the server: key, values, optional colour and marker (budget). */
export interface ReportSeriesRow {
  k: string;
  v: number[];
  c?: string | null;
  m?: number | null;
  /** HIS-93: what a tap opens in Entries (category or account id, and the dates). */
  id?: string | null;
  a?: string | null;
  b?: string | null;
}
