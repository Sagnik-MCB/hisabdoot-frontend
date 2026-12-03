/**
 * Client-side calculation engine for HisabDoot.
 * All amounts in paise (integer). ₹1 = 100 paise.
 *
 * Mirrors the prototype's itemStats, forecastES, pendingList functions.
 */

import type { MonthlyPlan, PlanItem, Transaction, Account } from '../types';
import { daysIn, mkOf } from './format';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ItemStats {
  /** Estimate (budget) */
  X: number;
  /** Remaining = budget - spent */
  remaining: number;
  /** Daily limit (daily kind only) */
  limit: number;
  /** Can still spend today (daily kind only) */
  can: number;
  /** Month-end forecast: how much will be spent by end of month at current rate */
  F: number;
  /** Percentage spent (0–100+) */
  pct: number;
  /** Computed status */
  status: PlanItem['status'];
}

export interface PendingChange {
  changeId: string;
  planId: string;
  itemId: string | null;
  itemName: string | null;
  field: string;
  oldValue: string | null;
  newValue: string | null;
  changedAt: string;
  /** Delta to ES in paise (positive = ES goes up) */
  esDelta: number;
  /** Human-readable cause */
  cause: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function dayOfMonth(isoDate: string): number {
  return parseInt(isoDate.slice(8, 10), 10);
}

function clampPct(n: number): number {
  return Math.min(Math.max(n, 0), 100);
}

/** Filter transactions to those belonging to a plan item in a given month-key */
function txsForItem(
  transactions: Transaction[],
  itemId: string,
  mk: string,
): Transaction[] {
  return transactions.filter(
    (tx) =>
      tx.plan_item_id === itemId &&
      tx.type === 'expense' &&
      mkOf(tx.date) === mk,
  );
}

/** Transactions for a month that are NOT linked to any plan item (unplanned) */
function unplannedExpenses(transactions: Transaction[], mk: string): Transaction[] {
  return transactions.filter(
    (tx) =>
      tx.type === 'expense' &&
      !tx.plan_item_id &&
      mkOf(tx.date) === mk &&
      !tx.is_hidden,
  );
}

/** All income transactions for a month (not hidden) */
function incomeForMonth(transactions: Transaction[], mk: string): Transaction[] {
  return transactions.filter(
    (tx) =>
      tx.type === 'income' &&
      mkOf(tx.date) === mk &&
      !tx.is_hidden,
  );
}

// ─── itemStats ────────────────────────────────────────────────────────────────

/**
 * Compute display statistics for a plan item.
 *
 * @param item       The PlanItem (budget_paise, spent_paise, is_done, kind …)
 * @param transactions  All transactions for the month (used for daily calc)
 * @param mk         Month-key e.g. "2026-11"
 * @param today      ISO date string (defaults to real today)
 */
export function itemStats(
  item: PlanItem,
  transactions: Transaction[],
  mk: string,
  today: string = todayStr(),
): ItemStats {
  const X = item.budget_paise;
  const spent = item.spent_paise;
  const remaining = X - spent;
  const pct = X > 0 ? clampPct((spent / X) * 100) : spent > 0 ? 100 : 0;

  // Completed items get a fixed status
  if (item.is_done) {
    return { X, remaining, limit: 0, can: 0, F: spent, pct, status: 'Completed' };
  }

  if (item.kind === 'daily') {
    // Daily limit = budget / days_in_month
    const totalDays = daysIn(mk);
    const limit = Math.floor(X / totalDays);

    // Days elapsed so far (1-indexed: day 1 of month = 1)
    const todayDay = mkOf(today) === mk ? dayOfMonth(today) : totalDays;
    const daysElapsed = Math.min(todayDay, totalDays);

    // Allowance accrued so far
    const accrued = limit * daysElapsed;

    // Spent today
    const spentToday = txsForItem(transactions, item.id, mk)
      .filter((tx) => tx.date === today)
      .reduce((s, tx) => s + tx.amount_paise, 0);

    // Can still spend today = accrued - already_spent
    const can = accrued - spent;

    // Month-end forecast: at current daily rate
    const dailyRate = daysElapsed > 0 ? spent / daysElapsed : 0;
    const F = Math.round(dailyRate * totalDays);

    // Status
    let status: PlanItem['status'];
    if (spent > X) {
      status = 'Exceeded';
    } else if (can < 0) {
      status = 'Critical'; // overspent today's budget
    } else {
      const pctUsed = X > 0 ? spent / X : 0;
      if (pctUsed >= 0.8) status = 'Watch';
      else status = 'Safe';
    }

    void spentToday; // used in full detail view via txsForItem directly
    return { X, remaining, limit, can, F, pct, status };
  }

  if (item.kind === 'fixed') {
    // Fixed: single payment expected. Forecast = spent (already paid or not)
    const F = spent;
    let status: PlanItem['status'];
    if (spent > X) status = 'Exceeded';
    else if (spent === X) status = 'Safe';
    else {
      const pctUsed = X > 0 ? spent / X : 0;
      if (pctUsed >= 0.8) status = 'Watch';
      else status = 'Safe';
    }
    return { X, remaining, limit: 0, can: remaining, F, pct, status };
  }

  // reserve / occasional
  const totalDays = daysIn(mk);
  const todayDay = mkOf(today) === mk ? dayOfMonth(today) : totalDays;
  const daysElapsed = Math.min(todayDay, totalDays);
  const dailyRate = daysElapsed > 0 ? spent / daysElapsed : 0;
  const F = Math.round(dailyRate * totalDays);

  let status: PlanItem['status'];
  if (spent > X) status = 'Exceeded';
  else {
    const pctUsed = X > 0 ? spent / X : 0;
    if (pctUsed >= 0.9) status = 'Critical';
    else if (pctUsed >= 0.7) status = 'Watch';
    else status = 'Safe';
  }

  return { X, remaining, limit: 0, can: remaining, F, pct, status };
}

// ─── startES ─────────────────────────────────────────────────────────────────

/**
 * Estimated saving at the start of month:
 *   startES = income_paise (money in hand) - sum of all item budgets
 */
export function startES(plan: MonthlyPlan): number {
  const sumBudgets = plan.items.reduce((s, i) => s + i.budget_paise, 0);
  return plan.income_paise - sumBudgets;
}

// ─── approvedES ──────────────────────────────────────────────────────────────

/**
 * approved_es_paise from the plan (server-computed), falling back to startES.
 */
export function approvedES(plan: MonthlyPlan): number {
  return plan.approved_es_paise ?? startES(plan);
}

// ─── formulaES ───────────────────────────────────────────────────────────────

/**
 * Actual formula-based ES:
 *   formulaES = income_paise + incomeTransactions - expenseTransactions
 *
 * This counts all non-hidden transactions in the month regardless of plan items.
 * It reflects what really happened.
 */
export function formulaES(plan: MonthlyPlan, transactions: Transaction[]): number {
  const mk = plan.month_key;
  const income = incomeForMonth(transactions, mk).reduce(
    (s, tx) => s + tx.amount_paise,
    0,
  );
  const expenses = transactions
    .filter(
      (tx) =>
        tx.type === 'expense' &&
        mkOf(tx.date) === mk &&
        !tx.is_hidden,
    )
    .reduce((s, tx) => s + tx.amount_paise, 0);

  // Start with money in hand (income_paise), add income entries, subtract expenses
  return plan.income_paise + income - expenses;
}

// ─── forecastES ──────────────────────────────────────────────────────────────

/**
 * Forecast estimated saving at month-end:
 *   = startES - sum(forecast_spent per item) + unplanned_expenses_so_far (negated)
 *     + extra_income_so_far
 *
 * For each item: forecast = spend_rate * total_days (daily), or current_spent (fixed/reserve).
 * Unplanned and extra income are taken as-is (no forecasting).
 */
export function forecastES(
  plan: MonthlyPlan,
  transactions: Transaction[],
  today: string = todayStr(),
): number {
  const mk = plan.month_key;
  const totalDays = daysIn(mk);
  const todayDay = mkOf(today) === mk ? dayOfMonth(today) : totalDays;
  const daysElapsed = Math.min(todayDay, totalDays);

  // Forecast for each committed item
  let forecastCommitted = 0;
  for (const item of plan.items) {
    if (item.is_done) {
      forecastCommitted += item.spent_paise;
      continue;
    }
    if (item.kind === 'daily') {
      const dailyRate = daysElapsed > 0 ? item.spent_paise / daysElapsed : 0;
      forecastCommitted += Math.round(dailyRate * totalDays);
    } else {
      // fixed / reserve: forecast = current spent (assume no more will be spent or already paid)
      forecastCommitted += item.spent_paise;
    }
  }

  // Unplanned expenses so far (actual, not forecast)
  const unplannedTotal = unplannedExpenses(transactions, mk).reduce(
    (s, tx) => s + tx.amount_paise,
    0,
  );

  // Extra income (beyond what's already in income_paise)
  const extraIncome = incomeForMonth(transactions, mk).reduce(
    (s, tx) => s + tx.amount_paise,
    0,
  );

  // forecastES = income_paise - forecastCommitted - unplannedTotal + extraIncome
  return plan.income_paise - forecastCommitted - unplannedTotal + extraIncome;
}

// ─── pendingList ─────────────────────────────────────────────────────────────

/**
 * Build the list of pending changes that need approval, with ES deltas.
 *
 * @param plan            Current monthly plan (with pending_changes array)
 * @param transactions    All transactions (used for context)
 * @param approvedChanges IDs of already-approved PlanChange rows (to exclude)
 * @param today           ISO date string
 */
export function pendingList(
  plan: MonthlyPlan,
  _transactions: Transaction[],
  approvedChanges: string[] = [],
  _today: string = todayStr(),
): PendingChange[] {
  const pending = plan.pending_changes.filter(
    (c) => !approvedChanges.includes(c.id),
  );

  return pending.map((c): PendingChange => {
    let esDelta = 0;
    let cause = '';

    switch (c.field) {
      case 'budget_added': {
        // A new item was added mid-month: ES goes down by the new budget
        const amount = parseInt(c.new_value ?? '0', 10);
        esDelta = -amount;
        cause = `New item "${c.item_name}" added`;
        break;
      }
      case 'budget_increased': {
        const oldAmt = parseInt(c.old_value ?? '0', 10);
        const newAmt = parseInt(c.new_value ?? '0', 10);
        esDelta = -(newAmt - oldAmt);
        cause = `"${c.item_name}" budget increased`;
        break;
      }
      case 'budget_decreased': {
        const oldAmt = parseInt(c.old_value ?? '0', 10);
        const newAmt = parseInt(c.new_value ?? '0', 10);
        esDelta = oldAmt - newAmt;
        cause = `"${c.item_name}" budget decreased`;
        break;
      }
      case 'item_removed': {
        const amount = parseInt(c.old_value ?? '0', 10);
        esDelta = amount;
        cause = `Item "${c.item_name}" removed`;
        break;
      }
      case 'backdated_expense': {
        const amount = parseInt(c.new_value ?? '0', 10);
        esDelta = -amount;
        cause = `Backdated expense${c.item_name ? ` on "${c.item_name}"` : ''}`;
        break;
      }
      case 'backdated_income': {
        const amount = parseInt(c.new_value ?? '0', 10);
        esDelta = amount;
        cause = `Backdated income`;
        break;
      }
      case 'estimated_saving':
        esDelta = Number(c.new_value ?? 0);
        cause = c.item_name ?? "Estimated saving adjustment";
        break;
      case 'income_changed': {
        const oldAmt = parseInt(c.old_value ?? '0', 10);
        const newAmt = parseInt(c.new_value ?? '0', 10);
        esDelta = newAmt - oldAmt;
        cause = `Money in hand updated`;
        break;
      }
      default: {
        cause = c.field.replace(/_/g, ' ');
        break;
      }
    }

    return {
      changeId: c.id,
      planId: c.plan_id,
      itemId: c.item_id,
      itemName: c.item_name,
      field: c.field,
      oldValue: c.old_value,
      newValue: c.new_value,
      changedAt: c.changed_at,
      esDelta,
      cause,
    };
  });
}

// ─── Account balance helpers ──────────────────────────────────────────────────

/**
 * Compute the running balance of an account up to (and including) a given date.
 * Uses the account's starting balance_paise and applies all non-hidden transactions.
 *
 * @param account      The Account (balance_paise = current/opening balance from server)
 * @param transactions All transactions
 * @param upto         ISO date string inclusive cutoff (default: all transactions)
 */
export function accountBalance(
  account: Account,
  transactions: Transaction[],
  upto?: string,
): number {
  // Server already stores the live balance, so this function is useful only
  // when we need a point-in-time balance (e.g., month-end).
  // We replay from the server balance backward.
  //
  // Strategy: filter transactions after `upto`, reverse their effect.
  if (!upto) return account.balance_paise;

  const later = transactions.filter(
    (tx) => !tx.is_hidden && tx.date > upto,
  );

  let balance = account.balance_paise;
  for (const tx of later) {
    if (tx.account_id === account.id) {
      if (tx.type === 'income') balance -= tx.amount_paise;
      else if (tx.type === 'expense') balance += tx.amount_paise;
      else if (tx.type === 'transfer') balance += tx.amount_paise; // was sent out
    }
    if (tx.to_account_id === account.id && tx.type === 'transfer') {
      balance -= tx.amount_paise; // was received
    }
  }
  return balance;
}

/**
 * Total balance across all accounts.
 */
export function totalBalance(
  accounts: Account[],
  transactions: Transaction[],
  upto?: string,
): number {
  return accounts
    .filter((a) => a.is_active && a.type !== 'credit') // exclude credit card debt
    .reduce((s, a) => s + accountBalance(a, transactions, upto), 0);
}

// ─── Misc helpers used by Plan screen ────────────────────────────────────────

/** Sum of budgets across all plan items */
export function totalBudget(plan: MonthlyPlan): number {
  return plan.items.reduce((s, i) => s + i.budget_paise, 0);
}

/** Sum actually spent across all plan items */
export function totalSpent(plan: MonthlyPlan): number {
  return plan.items.reduce((s, i) => s + i.spent_paise, 0);
}

/**
 * Suggested saving from items for a NEW plan form preview.
 * preview: M - sum(estimates)
 */
export function previewSaving(inHandPaise: number, estimatesPaise: number[]): number {
  return inHandPaise - estimatesPaise.reduce((s, e) => s + e, 0);
}

/**
 * Evaluate a simple arithmetic expression string safely.
 * Supports +, -, *, /, parentheses, decimal numbers.
 * Returns NaN on invalid input.
 */
export function evalExpr(expr: string): number {
  // Allow only digits, operators, dots, whitespace, parens
  const safe = /^[\d\s+\-*/().]+$/.test(expr);
  if (!safe) return NaN;
  try {
    // Replace × ÷ with * /
    const normalized = expr.replace(/×/g, '*').replace(/÷/g, '/');
    // eslint-disable-next-line no-new-func
    const result = Function('"use strict"; return (' + normalized + ')')() as unknown;
    if (typeof result !== 'number' || !isFinite(result)) return NaN;
    return result;
  } catch {
    return NaN;
  }
}

/**
 * Convert a rupee string input ("120.50") to paise integer.
 * Returns 0 on empty/invalid.
 */
export function rupeeInputToPaise(value: string): number {
  const n = parseFloat(value);
  if (isNaN(n) || n < 0) return 0;
  return Math.round(n * 100);
}

/**
 * Convert paise to a rupee decimal string for input fields ("120.50").
 */
export function paiseToRupeeStr(paise: number): string {
  return (paise / 100).toFixed(2);
}
