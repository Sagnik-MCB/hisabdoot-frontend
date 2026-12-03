/**
 * HisabDoot Mock Backend — Node.js HTTP server on port 8000
 * Serves realistic demo data matching the frontend TypeScript types exactly.
 * Run: node mock-backend.js
 */
const http = require('http');

// ─── Demo data ────────────────────────────────────────────────────────────────

let accounts = [
  { id: 1, name: 'SBI Savings', type: 'savings', balance_paise: 2543000, icon: '🏦', color: '#1a7cba', is_active: true, sort_order: 0, created_at: '2026-10-01T10:00:00Z', updated_at: '2026-12-03T09:00:00Z' },
  { id: 2, name: 'HDFC Credit', type: 'credit', balance_paise: -1250000, icon: '💳', color: '#c0392b', is_active: true, sort_order: 1, created_at: '2026-10-01T10:00:00Z', updated_at: '2026-12-01T10:00:00Z' },
  { id: 3, name: 'Cash', type: 'cash', balance_paise: 280000, icon: '💵', color: '#27ae60', is_active: true, sort_order: 2, created_at: '2026-10-01T10:00:00Z', updated_at: '2026-11-26T10:00:00Z' },
  { id: 4, name: 'Paytm UPI', type: 'wallet', balance_paise: 85000, icon: '📱', color: '#8e44ad', is_active: true, sort_order: 3, created_at: '2026-10-01T10:00:00Z', updated_at: '2026-12-02T10:00:00Z' },
];

let categories = [
  // ── expense (26) ──────────────────────────────────────────────────────────
  { id: 1,  name: 'Travel Official',    type: 'expense', icon: '✈️',  color: '#3498db', sort_order: 0,  is_active: true, subcategories: [] },
  { id: 2,  name: 'Travel Unofficial',  type: 'expense', icon: '🛺',  color: '#e67e22', sort_order: 1,  is_active: true, subcategories: [] },
  { id: 3,  name: 'Milk',               type: 'expense', icon: '🥛',  color: '#ecf0f1', sort_order: 2,  is_active: true, subcategories: [] },
  { id: 4,  name: 'Chira',              type: 'expense', icon: '🥣',  color: '#f39c12', sort_order: 3,  is_active: true, subcategories: [] },
  { id: 5,  name: 'Maa',                type: 'expense', icon: '❤️',  color: '#e74c3c', sort_order: 4,  is_active: true, subcategories: [] },
  { id: 6,  name: 'Mobile Recharge',    type: 'expense', icon: '📱',  color: '#34495e', sort_order: 5,  is_active: true, subcategories: [] },
  { id: 7,  name: 'Pocket FM',          type: 'expense', icon: '🎧',  color: '#8e44ad', sort_order: 6,  is_active: true, subcategories: [] },
  { id: 8,  name: 'Google Subs',        type: 'expense', icon: '☁️',  color: '#2980b9', sort_order: 7,  is_active: true, subcategories: [] },
  { id: 9,  name: 'Jio Fiber',          type: 'expense', icon: '📶',  color: '#1abc9c', sort_order: 8,  is_active: true, subcategories: [] },
  { id: 10, name: 'Medicines',          type: 'expense', icon: '💊',  color: '#e74c3c', sort_order: 9,  is_active: true, subcategories: [] },
  { id: 11, name: 'Jio Saavan',         type: 'expense', icon: '🎵',  color: '#16a085', sort_order: 10, is_active: true, subcategories: [] },
  { id: 12, name: 'Netflix',            type: 'expense', icon: '🎬',  color: '#c0392b', sort_order: 11, is_active: true, subcategories: [] },
  { id: 13, name: 'Blinkit',            type: 'expense', icon: '🛒',  color: '#f1c40f', sort_order: 12, is_active: true, subcategories: [] },
  { id: 14, name: 'House Rent',         type: 'expense', icon: '🏠',  color: '#95a5a6', sort_order: 13, is_active: true, subcategories: [] },
  { id: 15, name: 'Electric Bill',      type: 'expense', icon: '💡',  color: '#f39c12', sort_order: 14, is_active: true, subcategories: [] },
  { id: 16, name: 'Nogra Phela',        type: 'expense', icon: '🗑️',  color: '#7f8c8d', sort_order: 15, is_active: true, subcategories: [] },
  { id: 17, name: 'Jhee',               type: 'expense', icon: '🧹',  color: '#27ae60', sort_order: 16, is_active: true, subcategories: [] },
  { id: 18, name: 'Railways',           type: 'expense', icon: '🚆',  color: '#2c3e50', sort_order: 17, is_active: true, subcategories: [] },
  { id: 19, name: 'Claude',             type: 'expense', icon: '🤖',  color: '#8e44ad', sort_order: 18, is_active: true, subcategories: [] },
  { id: 20, name: 'Daily Exp.',         type: 'expense', icon: '🧾',  color: '#e67e22', sort_order: 19, is_active: true, subcategories: [] },
  { id: 21, name: 'Appliances Repair',  type: 'expense', icon: '🔧',  color: '#7f8c8d', sort_order: 20, is_active: true, subcategories: [] },
  { id: 22, name: 'Shopping',           type: 'expense', icon: '🛍️',  color: '#9b59b6', sort_order: 21, is_active: true, subcategories: [] },
  { id: 23, name: 'Extra Food',         type: 'expense', icon: '🍽️',  color: '#e67e22', sort_order: 22, is_active: true, subcategories: [] },
  { id: 24, name: 'Zoom',               type: 'expense', icon: '🎥',  color: '#2980b9', sort_order: 23, is_active: true, subcategories: [] },
  { id: 25, name: 'Star Health',        type: 'expense', icon: '🩺',  color: '#e74c3c', sort_order: 24, is_active: true, subcategories: [] },
  { id: 26, name: 'LIC',                type: 'expense', icon: '🛡️',  color: '#27ae60', sort_order: 25, is_active: true, subcategories: [] },
  // ── income (2) ────────────────────────────────────────────────────────────
  { id: 27, name: 'Salary',             type: 'income',  icon: '💼',  color: '#27ae60', sort_order: 0,  is_active: true, subcategories: [] },
  { id: 28, name: 'Others',             type: 'income',  icon: '➕',  color: '#7f8c8d', sort_order: 1,  is_active: true, subcategories: [] },
];

let _txId = 100;
const N = null;
let transactions = [
  // ─── December 2026 ────────────────────────────────────────────────────────
  { id: 1, date: '2026-12-01', time: '09:00', type: 'income',   amount_paise: 5500000, account_id: 1, account_name: 'SBI Savings',  to_account_id: N, to_account_name: N, category_id: 27, category_name: 'Salary',          category_icon: '💼', subcategory_id: N, subcategory_name: N, note: 'December salary',           contact_id: N, contact_name: N, plan_item_id: N,  recurring_id: 1, is_hidden: false, created_at: '2026-12-01T09:00:00Z', updated_at: '2026-12-01T09:00:00Z' },
  { id: 2, date: '2026-12-01', time: '10:00', type: 'expense',  amount_paise: 1200000, account_id: 1, account_name: 'SBI Savings',  to_account_id: N, to_account_name: N, category_id: 14, category_name: 'House Rent',       category_icon: '🏠', subcategory_id: N, subcategory_name: N, note: 'House rent December',          contact_id: N, contact_name: N, plan_item_id: 3,  recurring_id: 2, is_hidden: false, created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-01T10:00:00Z' },
  { id: 3, date: '2026-12-02', time: '11:30', type: 'expense',  amount_paise:   85000, account_id: 4, account_name: 'Paytm UPI',    to_account_id: N, to_account_name: N, category_id: 23, category_name: 'Extra Food',       category_icon: '🍽️', subcategory_id: N, subcategory_name: N, note: 'Big Bazaar weekly groceries',  contact_id: N, contact_name: N, plan_item_id: 1,  recurring_id: N, is_hidden: false, created_at: '2026-12-02T11:30:00Z', updated_at: '2026-12-02T11:30:00Z' },
  { id: 4, date: '2026-12-02', time: '09:15', type: 'expense',  amount_paise:   24000, account_id: 4, account_name: 'Paytm UPI',    to_account_id: N, to_account_name: N, category_id: 18, category_name: 'Railways',         category_icon: '🚆', subcategory_id: N, subcategory_name: N, note: 'Metro card recharge',          contact_id: N, contact_name: N, plan_item_id: 2,  recurring_id: N, is_hidden: false, created_at: '2026-12-02T09:15:00Z', updated_at: '2026-12-02T09:15:00Z' },
  { id: 5, date: '2026-12-03', time: '13:00', type: 'expense',  amount_paise:   32000, account_id: 3, account_name: 'Cash',         to_account_id: N, to_account_name: N, category_id: 23, category_name: 'Extra Food',       category_icon: '🍽️', subcategory_id: N, subcategory_name: N, note: 'Office lunch',                 contact_id: N, contact_name: N, plan_item_id: 1,  recurring_id: N, is_hidden: false, created_at: '2026-12-03T13:00:00Z', updated_at: '2026-12-03T13:00:00Z' },
  { id: 6, date: '2026-12-03', time: '10:00', type: 'expense',  amount_paise:   49900, account_id: 1, account_name: 'SBI Savings',  to_account_id: N, to_account_name: N, category_id:  6, category_name: 'Mobile Recharge',  category_icon: '📱', subcategory_id: N, subcategory_name: N, note: 'Jio monthly recharge',         contact_id: N, contact_name: N, plan_item_id: 5,  recurring_id: 3, is_hidden: false, created_at: '2026-12-03T10:00:00Z', updated_at: '2026-12-03T10:00:00Z' },

  // ─── November 2026 ────────────────────────────────────────────────────────
  { id: 7, date: '2026-11-01', time: '09:00', type: 'income',   amount_paise: 5500000, account_id: 1, account_name: 'SBI Savings',  to_account_id: N, to_account_name: N, category_id: 27, category_name: 'Salary',          category_icon: '💼', subcategory_id: N, subcategory_name: N, note: 'November salary',           contact_id: N, contact_name: N, plan_item_id: N,  recurring_id: 1, is_hidden: false, created_at: '2026-11-01T09:00:00Z', updated_at: '2026-11-01T09:00:00Z' },
  { id: 8, date: '2026-11-01', time: '10:00', type: 'expense',  amount_paise: 1200000, account_id: 1, account_name: 'SBI Savings',  to_account_id: N, to_account_name: N, category_id: 14, category_name: 'House Rent',       category_icon: '🏠', subcategory_id: N, subcategory_name: N, note: 'November rent',              contact_id: N, contact_name: N, plan_item_id: N,  recurring_id: 2, is_hidden: false, created_at: '2026-11-01T10:00:00Z', updated_at: '2026-11-01T10:00:00Z' },
  { id: 9, date: '2026-11-05', time: '11:00', type: 'expense',  amount_paise:  120000, account_id: 4, account_name: 'Paytm UPI',    to_account_id: N, to_account_name: N, category_id: 23, category_name: 'Extra Food',       category_icon: '🍽️', subcategory_id: N, subcategory_name: N, note: 'Weekly grocery shopping',      contact_id: N, contact_name: N, plan_item_id: N,  recurring_id: N, is_hidden: false, created_at: '2026-11-05T11:00:00Z', updated_at: '2026-11-05T11:00:00Z' },
  { id: 10, date: '2026-11-07', time: '09:00', type: 'expense', amount_paise:   50000, account_id: 4, account_name: 'Paytm UPI',    to_account_id: N, to_account_name: N, category_id: 18, category_name: 'Railways',         category_icon: '🚆', subcategory_id: N, subcategory_name: N, note: 'Metro monthly pass',           contact_id: N, contact_name: N, plan_item_id: N,  recurring_id: N, is_hidden: false, created_at: '2026-11-07T09:00:00Z', updated_at: '2026-11-07T09:00:00Z' },
  { id: 11, date: '2026-11-10', time: '20:00', type: 'expense', amount_paise:   68000, account_id: 4, account_name: 'Paytm UPI',    to_account_id: N, to_account_name: N, category_id: 23, category_name: 'Extra Food',       category_icon: '🍽️', subcategory_id: N, subcategory_name: N, note: 'Swiggy dinner',                contact_id: N, contact_name: N, plan_item_id: N,  recurring_id: N, is_hidden: false, created_at: '2026-11-10T20:00:00Z', updated_at: '2026-11-10T20:00:00Z' },
  { id: 12, date: '2026-11-12', time: '11:00', type: 'expense', amount_paise:  185000, account_id: 1, account_name: 'SBI Savings',  to_account_id: N, to_account_name: N, category_id: 15, category_name: 'Electric Bill',    category_icon: '💡', subcategory_id: N, subcategory_name: N, note: 'Electricity bill',             contact_id: N, contact_name: N, plan_item_id: N,  recurring_id: N, is_hidden: false, created_at: '2026-11-12T11:00:00Z', updated_at: '2026-11-12T11:00:00Z' },
  { id: 13, date: '2026-11-14', time: '15:00', type: 'expense', amount_paise:  240000, account_id: 2, account_name: 'HDFC Credit',  to_account_id: N, to_account_name: N, category_id: 22, category_name: 'Shopping',         category_icon: '🛍️', subcategory_id: N, subcategory_name: N, note: 'Winter clothes from Amazon',   contact_id: N, contact_name: N, plan_item_id: N,  recurring_id: N, is_hidden: false, created_at: '2026-11-14T15:00:00Z', updated_at: '2026-11-14T15:00:00Z' },
  { id: 14, date: '2026-11-15', time: '10:00', type: 'expense', amount_paise:   50000, account_id: 3, account_name: 'Cash',         to_account_id: N, to_account_name: N, category_id: 10, category_name: 'Medicines',        category_icon: '💊', subcategory_id: N, subcategory_name: N, note: 'General checkup',              contact_id: N, contact_name: N, plan_item_id: N,  recurring_id: N, is_hidden: false, created_at: '2026-11-15T10:00:00Z', updated_at: '2026-11-15T10:00:00Z' },
  { id: 15, date: '2026-11-15', time: '14:00', type: 'income',  amount_paise:  800000, account_id: 1, account_name: 'SBI Savings',  to_account_id: N, to_account_name: N, category_id: 28, category_name: 'Others',           category_icon: '➕', subcategory_id: N, subcategory_name: N, note: 'Website project payment',      contact_id: N, contact_name: N, plan_item_id: N,  recurring_id: N, is_hidden: false, created_at: '2026-11-15T14:00:00Z', updated_at: '2026-11-15T14:00:00Z' },
  { id: 16, date: '2026-11-17', time: '19:30', type: 'expense', amount_paise:   45000, account_id: 4, account_name: 'Paytm UPI',    to_account_id: N, to_account_name: N, category_id: 23, category_name: 'Extra Food',       category_icon: '🍽️', subcategory_id: N, subcategory_name: N, note: 'Zomato weekend dinner',        contact_id: N, contact_name: N, plan_item_id: N,  recurring_id: N, is_hidden: false, created_at: '2026-11-17T19:30:00Z', updated_at: '2026-11-17T19:30:00Z' },
  { id: 17, date: '2026-11-20', time: '11:00', type: 'expense', amount_paise:   64900, account_id: 2, account_name: 'HDFC Credit',  to_account_id: N, to_account_name: N, category_id: 12, category_name: 'Netflix',          category_icon: '🎬', subcategory_id: N, subcategory_name: N, note: 'Netflix subscription',         contact_id: N, contact_name: N, plan_item_id: N,  recurring_id: N, is_hidden: false, created_at: '2026-11-20T11:00:00Z', updated_at: '2026-11-20T11:00:00Z' },
  { id: 18, date: '2026-11-22', time: '10:30', type: 'expense', amount_paise:   98000, account_id: 4, account_name: 'Paytm UPI',    to_account_id: N, to_account_name: N, category_id: 23, category_name: 'Extra Food',       category_icon: '🍽️', subcategory_id: N, subcategory_name: N, note: 'Reliance Fresh grocery',       contact_id: N, contact_name: N, plan_item_id: N,  recurring_id: N, is_hidden: false, created_at: '2026-11-22T10:30:00Z', updated_at: '2026-11-22T10:30:00Z' },
  { id: 19, date: '2026-11-25', time: '21:00', type: 'expense', amount_paise:   38000, account_id: 4, account_name: 'Paytm UPI',    to_account_id: N, to_account_name: N, category_id: 18, category_name: 'Railways',         category_icon: '🚆', subcategory_id: N, subcategory_name: N, note: 'Ola cab to airport',           contact_id: N, contact_name: N, plan_item_id: N,  recurring_id: N, is_hidden: false, created_at: '2026-11-25T21:00:00Z', updated_at: '2026-11-25T21:00:00Z' },
  { id: 20, date: '2026-11-26', time: '11:00', type: 'expense', amount_paise:   75000, account_id: 3, account_name: 'Cash',         to_account_id: N, to_account_name: N, category_id: 10, category_name: 'Medicines',        category_icon: '💊', subcategory_id: N, subcategory_name: N, note: 'Monthly medicines',            contact_id: N, contact_name: N, plan_item_id: N,  recurring_id: N, is_hidden: false, created_at: '2026-11-26T11:00:00Z', updated_at: '2026-11-26T11:00:00Z' },
  { id: 21, date: '2026-11-28', time: '12:00', type: 'expense', amount_paise:   42000, account_id: 3, account_name: 'Cash',         to_account_id: N, to_account_name: N, category_id: 23, category_name: 'Extra Food',       category_icon: '🍽️', subcategory_id: N, subcategory_name: N, note: 'Birthday dinner',              contact_id: N, contact_name: N, plan_item_id: N,  recurring_id: N, is_hidden: false, created_at: '2026-11-28T12:00:00Z', updated_at: '2026-11-28T12:00:00Z' },
  { id: 22, date: '2026-11-30', time: '10:00', type: 'expense', amount_paise:   49900, account_id: 1, account_name: 'SBI Savings',  to_account_id: N, to_account_name: N, category_id:  6, category_name: 'Mobile Recharge',  category_icon: '📱', subcategory_id: N, subcategory_name: N, note: 'Jio recharge',                 contact_id: N, contact_name: N, plan_item_id: N,  recurring_id: 3, is_hidden: false, created_at: '2026-11-30T10:00:00Z', updated_at: '2026-11-30T10:00:00Z' },
  { id: 23, date: '2026-11-14', time: '10:00', type: 'transfer', amount_paise:  500000, account_id: 1, account_name: 'SBI Savings', to_account_id: 4, to_account_name: 'Paytm UPI',  category_id: N, category_name: N, category_icon: N, subcategory_id: N, subcategory_name: N, note: 'Top up Paytm', contact_id: N, contact_name: N, plan_item_id: N, recurring_id: N, is_hidden: false, created_at: '2026-11-14T10:00:00Z', updated_at: '2026-11-14T10:00:00Z' },
  { id: 24, date: '2026-11-18', time: '20:00', type: 'expense', amount_paise:  150000, account_id: 3, account_name: 'Cash',         to_account_id: N, to_account_name: N, category_id: 12, category_name: 'Netflix',          category_icon: '🎬', subcategory_id: N, subcategory_name: N, note: 'Personal',                     contact_id: N, contact_name: N, plan_item_id: N,  recurring_id: N, is_hidden: true,  created_at: '2026-11-18T20:00:00Z', updated_at: '2026-11-18T20:00:00Z' },
];

// December 2026 plan — open (current month)
const decPlan = {
  id: 2,
  month_key: '2026-12',
  income_paise: 5500000,
  total_budget_paise: 2900000,
  total_spent_paise: 1390900,
  estimated_saving_paise: 2600000,
  actual_saving_paise: null,
  approved_es_paise: null,
  is_closed: false,
  closed_at: null,
  items: [
    { id: 1, plan_id: 2, name: 'Food', kind: 'daily', budget_paise: 800000, spent_paise: 117000, reserved_paise: 0, can_paise: 683000, today_can_paise: 24393, status: 'Safe', is_done: false, category_id: 1, category_name: 'Food', category_icon: '🍽️', subcategory_id: null, note: null, sort_order: 0, transactions_count: 2 },
    { id: 2, plan_id: 2, name: 'Transport', kind: 'daily', budget_paise: 250000, spent_paise: 24000, reserved_paise: 0, can_paise: 226000, today_can_paise: 8071, status: 'Safe', is_done: false, category_id: 2, category_name: 'Transport', category_icon: '🚆', subcategory_id: null, note: null, sort_order: 1, transactions_count: 1 },
    { id: 3, plan_id: 2, name: 'Rent', kind: 'fixed', budget_paise: 1200000, spent_paise: 1200000, reserved_paise: 0, can_paise: 0, today_can_paise: 0, status: 'Completed', is_done: true, category_id: 8, category_name: 'Rent', category_icon: '🏠', subcategory_id: null, note: null, sort_order: 2, transactions_count: 1 },
    { id: 4, plan_id: 2, name: 'Utilities', kind: 'fixed', budget_paise: 250000, spent_paise: 0, reserved_paise: 250000, can_paise: 250000, today_can_paise: 0, status: 'Safe', is_done: false, category_id: 4, category_name: 'Utilities', category_icon: '💡', subcategory_id: null, note: null, sort_order: 3, transactions_count: 0 },
    { id: 5, plan_id: 2, name: 'Mobile', kind: 'fixed', budget_paise: 100000, spent_paise: 49900, reserved_paise: 50100, can_paise: 50100, today_can_paise: 0, status: 'Safe', is_done: false, category_id: 7, category_name: 'Mobile', category_icon: '📱', subcategory_id: null, note: null, sort_order: 4, transactions_count: 1 },
    { id: 6, plan_id: 2, name: 'Entertainment', kind: 'reserve', budget_paise: 300000, spent_paise: 0, reserved_paise: 0, can_paise: 300000, today_can_paise: 0, status: 'Safe', is_done: false, category_id: 6, category_name: 'Entertainment', category_icon: '🎬', subcategory_id: null, note: null, sort_order: 5, transactions_count: 0 },
  ],
  pending_changes: [],
  exceeded: [],
  alerts: [
    { type: 'info', message: 'Food spending is on track. Daily limit: ₹243.93', item_id: 1, item_name: 'Food' },
  ],
  days_in_month: 31,
  days_elapsed: 3,
  days_remaining: 28,
  created_at: '2026-12-01T09:00:00Z',
  updated_at: '2026-12-03T13:00:00Z',
};

// November 2026 plan — closed
const novPlan = {
  id: 1,
  month_key: '2026-11',
  income_paise: 5000000,
  total_budget_paise: 2550000,
  total_spent_paise: 2283800,
  estimated_saving_paise: 2450000,
  actual_saving_paise: 2716200,
  approved_es_paise: 2716200,
  is_closed: true,
  closed_at: '2026-11-30T23:59:00Z',
  items: [
    { id: 7, plan_id: 1, name: 'Food', kind: 'daily', budget_paise: 700000, spent_paise: 373000, reserved_paise: 0, can_paise: 0, today_can_paise: 0, status: 'Completed', is_done: true, category_id: 1, category_name: 'Food', category_icon: '🍽️', subcategory_id: null, note: null, sort_order: 0, transactions_count: 5 },
    { id: 8, plan_id: 1, name: 'Transport', kind: 'daily', budget_paise: 200000, spent_paise: 88000, reserved_paise: 0, can_paise: 0, today_can_paise: 0, status: 'Completed', is_done: true, category_id: 2, category_name: 'Transport', category_icon: '🚆', subcategory_id: null, note: null, sort_order: 1, transactions_count: 2 },
    { id: 9, plan_id: 1, name: 'Rent', kind: 'fixed', budget_paise: 1200000, spent_paise: 1200000, reserved_paise: 0, can_paise: 0, today_can_paise: 0, status: 'Completed', is_done: true, category_id: 8, category_name: 'Rent', category_icon: '🏠', subcategory_id: null, note: null, sort_order: 2, transactions_count: 1 },
    { id: 10, plan_id: 1, name: 'Utilities', kind: 'fixed', budget_paise: 200000, spent_paise: 185000, reserved_paise: 0, can_paise: 0, today_can_paise: 0, status: 'Completed', is_done: true, category_id: 4, category_name: 'Utilities', category_icon: '💡', subcategory_id: null, note: null, sort_order: 3, transactions_count: 1 },
    { id: 11, plan_id: 1, name: 'Shopping', kind: 'reserve', budget_paise: 150000, spent_paise: 240000, reserved_paise: 0, can_paise: 0, today_can_paise: 0, status: 'Exceeded', is_done: false, category_id: 3, category_name: 'Shopping', category_icon: '🛍️', subcategory_id: null, note: null, sort_order: 4, transactions_count: 1 },
  ],
  pending_changes: [],
  exceeded: [
    { item_id: 11, item_name: 'Shopping', budget_paise: 150000, spent_paise: 240000, over_paise: 90000 },
  ],
  alerts: [],
  days_in_month: 30,
  days_elapsed: 30,
  days_remaining: 0,
  created_at: '2026-11-01T09:00:00Z',
  updated_at: '2026-11-30T23:59:00Z',
};

let plans = [decPlan, novPlan];

let recurring = [
  { id: 1, name: 'Salary', type: 'income', amount_paise: 5500000, frequency: 'monthly', day_of_month: 1, day_of_week: null, start_date: '2026-01-01', end_date: null, account_id: 1, account_name: 'SBI Savings', to_account_id: null, to_account_name: null, category_id: 9, category_name: 'Salary', category_icon: '💼', subcategory_id: null, note: 'Monthly salary credit', plan_item_id: null, is_active: true, last_posted_date: '2026-12-01', next_due_date: '2027-01-01', created_at: '2026-01-01T09:00:00Z' },
  { id: 2, name: 'House Rent', type: 'expense', amount_paise: 1200000, frequency: 'monthly', day_of_month: 1, day_of_week: null, start_date: '2026-01-01', end_date: null, account_id: 1, account_name: 'SBI Savings', to_account_id: null, to_account_name: null, category_id: 8, category_name: 'Rent', category_icon: '🏠', subcategory_id: null, note: 'Monthly house rent', plan_item_id: 3, is_active: true, last_posted_date: '2026-12-01', next_due_date: '2027-01-01', created_at: '2026-01-01T10:00:00Z' },
  { id: 3, name: 'Jio Mobile Bill', type: 'expense', amount_paise: 49900, frequency: 'monthly', day_of_month: 3, day_of_week: null, start_date: '2026-01-01', end_date: null, account_id: 1, account_name: 'SBI Savings', to_account_id: null, to_account_name: null, category_id: 7, category_name: 'Mobile', category_icon: '📱', subcategory_id: null, note: 'Jio monthly recharge ₹499', plan_item_id: 5, is_active: true, last_posted_date: '2026-12-03', next_due_date: '2027-01-03', created_at: '2026-01-01T10:00:00Z' },
];

let contacts = [
  { id: 1, name: 'Rahul Sharma', phone: '+91 98765 43210', avatar_color: '#3498db', total_lent_paise: 50000, total_borrowed_paise: 0, net_paise: 50000, history: [{ id: 1, contact_id: 1, amount_paise: 50000, direction: 'lent', date: '2026-11-10', note: 'Dinner split', transaction_id: null, settled_at: null, created_at: '2026-11-10T20:00:00Z' }], created_at: '2026-10-15T10:00:00Z', updated_at: '2026-11-10T20:00:00Z' },
  { id: 2, name: 'Priya Singh', phone: '+91 87654 32109', avatar_color: '#e74c3c', total_lent_paise: 0, total_borrowed_paise: 200000, net_paise: -200000, history: [{ id: 2, contact_id: 2, amount_paise: 200000, direction: 'borrowed', date: '2026-11-01', note: 'Emergency', transaction_id: null, settled_at: null, created_at: '2026-11-01T10:00:00Z' }], created_at: '2026-11-01T10:00:00Z', updated_at: '2026-11-01T10:00:00Z' },
];

const settings = {
  id: 1,
  theme: 'system',
  currency: 'INR',
  reminder: { enabled: true, time: '21:00', days: [1,2,3,4,5] },
  security: { lock_enabled: false, lock_timeout_minutes: 1, pattern_set: false, recovery_key_set: false },
  onboarded: true,
  last_choice_account_id: 4,
  last_choice_category_id: 1,
  work_days: [1,2,3,4,5],
  updated_at: '2026-12-01T09:00:00Z',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function json(res, data, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function notFound(res) { json(res, { detail: 'Not found' }, 404); }

async function readBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try { resolve(JSON.parse(body)); } catch { resolve({}); }
    });
  });
}

// ─── Server ───────────────────────────────────────────────────────────────────

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  const urlObj = new URL(req.url, 'http://localhost:8000');
  const path = urlObj.pathname.replace(/\/+$/, '');
  const params = urlObj.searchParams;
  const method = req.method;

  // ── /api/v1/accounts ──────────────────────────────────────────────────────
  if (path === '/api/v1/accounts') {
    if (method === 'GET') return json(res, accounts);
    if (method === 'POST') {
      const body = await readBody(req);
      const acc = { id: Date.now(), icon: '🏦', color: '#086B55', is_active: true, sort_order: accounts.length, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...body };
      accounts.push(acc);
      return json(res, acc, 201);
    }
  }
  const accMatch = path.match(/^\/api\/v1\/accounts\/(\d+)$/);
  if (accMatch) {
    const id = parseInt(accMatch[1]);
    const idx = accounts.findIndex(a => a.id === id);
    if (method === 'GET') return idx >= 0 ? json(res, accounts[idx]) : notFound(res);
    if (method === 'PUT' || method === 'PATCH') {
      if (idx < 0) return notFound(res);
      const body = await readBody(req);
      accounts[idx] = { ...accounts[idx], ...body, updated_at: new Date().toISOString() };
      return json(res, accounts[idx]);
    }
    if (method === 'DELETE') {
      if (idx < 0) return notFound(res);
      accounts.splice(idx, 1);
      res.writeHead(204); res.end(); return;
    }
  }

  // ── /api/v1/categories ────────────────────────────────────────────────────
  if (path === '/api/v1/categories') {
    if (method === 'GET') return json(res, categories);
    if (method === 'POST') {
      const body = await readBody(req);
      const cat = { id: Date.now(), sort_order: categories.length, is_active: true, subcategories: [], color: '#086B55', ...body };
      categories.push(cat);
      return json(res, cat, 201);
    }
  }
  const catMatch = path.match(/^\/api\/v1\/categories\/(\d+)$/);
  if (catMatch) {
    const id = parseInt(catMatch[1]);
    const idx = categories.findIndex(c => c.id === id);
    if (method === 'PUT') {
      if (idx < 0) return notFound(res);
      const body = await readBody(req);
      categories[idx] = { ...categories[idx], ...body };
      return json(res, categories[idx]);
    }
    if (method === 'DELETE') {
      if (idx < 0) return notFound(res);
      categories.splice(idx, 1);
      res.writeHead(204); res.end(); return;
    }
  }
  const subMatch = path.match(/^\/api\/v1\/categories\/(\d+)\/subcategories$/);
  if (subMatch && method === 'POST') {
    const catId = parseInt(subMatch[1]);
    const cat = categories.find(c => c.id === catId);
    if (!cat) return notFound(res);
    const body = await readBody(req);
    const sub = { id: Date.now(), category_id: catId, sort_order: cat.subcategories.length, is_active: true, ...body };
    cat.subcategories.push(sub);
    return json(res, sub, 201);
  }

  // ── /api/v1/transactions ──────────────────────────────────────────────────
  if (path === '/api/v1/transactions') {
    if (method === 'GET') {
      let list = [...transactions];
      const from = params.get('from');
      const to = params.get('to');
      const type = params.get('type');
      const acc = params.get('account_id');
      const cat = params.get('category_id');
      const hidden = params.get('is_hidden');
      const search = params.get('search');
      const limit = parseInt(params.get('limit') || '200');
      if (from) list = list.filter(t => t.date >= from);
      if (to) list = list.filter(t => t.date <= to);
      if (type) list = list.filter(t => t.type === type);
      if (acc) list = list.filter(t => t.account_id === parseInt(acc) || t.to_account_id === parseInt(acc));
      if (cat) list = list.filter(t => t.category_id === parseInt(cat));
      if (hidden === 'true') list = list.filter(t => t.is_hidden);
      else if (hidden !== 'true') list = list.filter(t => !t.is_hidden);
      if (search) {
        const s = search.toLowerCase();
        list = list.filter(t => (t.note||'').toLowerCase().includes(s) || (t.category_name||'').toLowerCase().includes(s) || (t.account_name||'').toLowerCase().includes(s));
      }
      list.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
      return json(res, list.slice(0, limit));
    }
    if (method === 'POST') {
      const body = await readBody(req);
      const acc = accounts.find(a => a.id === body.account_id);
      const cat = body.category_id ? categories.find(c => c.id === body.category_id) : null;
      const toAcc = body.to_account_id ? accounts.find(a => a.id === body.to_account_id) : null;
      const tx = {
        id: ++_txId, account_name: acc?.name || '', to_account_id: null, to_account_name: null,
        category_name: cat?.name || null, category_icon: cat?.icon || null,
        subcategory_id: null, subcategory_name: null, contact_id: null, contact_name: null,
        plan_item_id: null, recurring_id: null, is_hidden: false,
        created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
        ...body,
        ...(toAcc ? { to_account_name: toAcc.name } : {}),
      };
      transactions.push(tx);
      return json(res, tx, 201);
    }
  }
  const txMatch = path.match(/^\/api\/v1\/transactions\/(\d+)$/);
  if (txMatch) {
    const id = parseInt(txMatch[1]);
    const idx = transactions.findIndex(t => t.id === id);
    if (method === 'GET') return idx >= 0 ? json(res, transactions[idx]) : notFound(res);
    if (method === 'PUT' || method === 'PATCH') {
      if (idx < 0) return notFound(res);
      const body = await readBody(req);
      transactions[idx] = { ...transactions[idx], ...body, updated_at: new Date().toISOString() };
      return json(res, transactions[idx]);
    }
    if (method === 'DELETE') {
      if (idx < 0) return notFound(res);
      transactions.splice(idx, 1);
      res.writeHead(204); res.end(); return;
    }
  }

  // ── /api/v1/plans ─────────────────────────────────────────────────────────
  if (path === '/api/v1/plans') {
    if (method === 'GET') return json(res, plans);
    if (method === 'POST') {
      const body = await readBody(req);
      const existing = plans.find(p => p.month_key === body.month_key);
      if (existing) return json(res, { detail: 'Plan already exists for this month' }, 409);
      const totalBudget = (body.items||[]).reduce((s, i) => s + i.budget_paise, 0);
      const newPlan = {
        id: plans.length + 1, month_key: body.month_key, income_paise: body.income_paise,
        total_budget_paise: totalBudget, total_spent_paise: 0,
        estimated_saving_paise: body.income_paise - totalBudget,
        actual_saving_paise: null, approved_es_paise: null, is_closed: false, closed_at: null,
        items: (body.items||[]).map((item, i) => ({
          id: 100 + i, plan_id: plans.length + 1, spent_paise: 0, reserved_paise: 0,
          can_paise: item.budget_paise, today_can_paise: 0, status: 'Safe', is_done: false,
          category_id: null, category_name: null, category_icon: null, subcategory_id: null,
          note: null, sort_order: i, transactions_count: 0, ...item,
        })),
        pending_changes: [], exceeded: [], alerts: [],
        days_in_month: 31, days_elapsed: 1, days_remaining: 30,
        created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      };
      plans.unshift(newPlan);
      return json(res, newPlan, 201);
    }
  }
  const planMk = path.match(/^\/api\/v1\/plans\/(\d{4}-\d{2})$/);
  if (planMk) {
    const mk = planMk[1];
    const plan = plans.find(p => p.month_key === mk);
    if (method === 'GET') return plan ? json(res, plan) : json(res, { detail: 'No plan' }, 404);
    if (method === 'PATCH') {
      if (!plan) return notFound(res);
      const body = await readBody(req);
      if (body.income_paise !== undefined) {
        plan.income_paise = body.income_paise;
        plan.estimated_saving_paise = plan.income_paise - plan.total_budget_paise;
      }
      return json(res, plan);
    }
  }
  const planItem = path.match(/^\/api\/v1\/plans\/(\d{4}-\d{2})\/items$/);
  if (planItem && method === 'POST') {
    const mk = planItem[1];
    const plan = plans.find(p => p.month_key === mk);
    if (!plan) return notFound(res);
    const body = await readBody(req);
    const item = { id: Date.now(), plan_id: plan.id, spent_paise: 0, reserved_paise: 0, can_paise: body.budget_paise, today_can_paise: 0, status: 'Safe', is_done: false, category_id: null, category_name: null, category_icon: null, subcategory_id: null, note: null, sort_order: plan.items.length, transactions_count: 0, ...body };
    plan.items.push(item);
    plan.total_budget_paise += item.budget_paise;
    plan.estimated_saving_paise = plan.income_paise - plan.total_budget_paise;
    return json(res, item, 201);
  }
  const planItemToggle = path.match(/^\/api\/v1\/plans\/(\d{4}-\d{2})\/items\/(\d+)\/toggle$/);
  if (planItemToggle && method === 'PATCH') {
    const mk = planItemToggle[1];
    const itemId = parseInt(planItemToggle[2]);
    const plan = plans.find(p => p.month_key === mk);
    if (!plan) return notFound(res);
    const item = plan.items.find(i => i.id === itemId);
    if (!item) return notFound(res);
    item.is_done = !item.is_done;
    item.status = item.is_done ? 'Completed' : 'Safe';
    return json(res, item);
  }
  const planItemId = path.match(/^\/api\/v1\/plans\/(\d{4}-\d{2})\/items\/(\d+)$/);
  if (planItemId) {
    const mk = planItemId[1];
    const itemId = parseInt(planItemId[2]);
    const plan = plans.find(p => p.month_key === mk);
    if (!plan) return notFound(res);
    const idx = plan.items.findIndex(i => i.id === itemId);
    if (method === 'PUT') {
      if (idx < 0) return notFound(res);
      const body = await readBody(req);
      plan.items[idx] = { ...plan.items[idx], ...body };
      return json(res, plan.items[idx]);
    }
    if (method === 'DELETE') {
      if (idx < 0) return notFound(res);
      plan.items.splice(idx, 1);
      res.writeHead(204); res.end(); return;
    }
  }
  const planApprove = path.match(/^\/api\/v1\/plans\/(\d{4}-\d{2})\/approve$/);
  if (planApprove && method === 'POST') {
    const mk = planApprove[1];
    const plan = plans.find(p => p.month_key === mk);
    if (!plan) return notFound(res);
    plan.pending_changes = [];
    plan.approved_es_paise = plan.estimated_saving_paise;
    return json(res, plan);
  }
  const planClose = path.match(/^\/api\/v1\/plans\/(\d{4}-\d{2})\/close$/);
  if (planClose && method === 'POST') {
    const mk = planClose[1];
    const plan = plans.find(p => p.month_key === mk);
    if (!plan) return notFound(res);
    plan.is_closed = true;
    plan.closed_at = new Date().toISOString();
    plan.actual_saving_paise = plan.income_paise - plan.total_spent_paise;
    plan.approved_es_paise = plan.actual_saving_paise;
    return json(res, plan);
  }

  // ── /api/v1/recurring ─────────────────────────────────────────────────────
  if (path === '/api/v1/recurring') {
    if (method === 'GET') return json(res, recurring);
    if (method === 'POST') {
      const body = await readBody(req);
      const acc = accounts.find(a => a.id === body.account_id);
      const cat = body.category_id ? categories.find(c => c.id === body.category_id) : null;
      const r = { id: ++_txId, account_name: acc?.name || '', to_account_id: null, to_account_name: null, category_name: cat?.name || null, category_icon: cat?.icon || null, subcategory_id: null, plan_item_id: null, is_active: true, last_posted_date: null, next_due_date: null, created_at: new Date().toISOString(), ...body };
      recurring.push(r);
      return json(res, r, 201);
    }
  }
  const recMatch = path.match(/^\/api\/v1\/recurring\/(\d+)$/);
  if (recMatch) {
    const id = parseInt(recMatch[1]);
    const idx = recurring.findIndex(r => r.id === id);
    if (method === 'PUT') {
      if (idx < 0) return notFound(res);
      const body = await readBody(req);
      recurring[idx] = { ...recurring[idx], ...body };
      return json(res, recurring[idx]);
    }
    if (method === 'DELETE') {
      if (idx < 0) return notFound(res);
      recurring.splice(idx, 1);
      res.writeHead(204); res.end(); return;
    }
  }

  // ── /api/v1/contacts ──────────────────────────────────────────────────────
  if (path === '/api/v1/contacts') {
    if (method === 'GET') {
      const search = params.get('search');
      let list = [...contacts];
      if (search) list = list.filter(c => c.name.toLowerCase().includes(search.toLowerCase()) || (c.phone||'').includes(search));
      return json(res, list);
    }
    if (method === 'POST') {
      const body = await readBody(req);
      const c = { id: ++_txId, avatar_color: '#086B55', total_lent_paise: 0, total_borrowed_paise: 0, net_paise: 0, history: [], created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...body };
      contacts.push(c);
      return json(res, c, 201);
    }
  }
  const contactMatch = path.match(/^\/api\/v1\/contacts\/(\d+)$/);
  if (contactMatch) {
    const id = parseInt(contactMatch[1]);
    const idx = contacts.findIndex(c => c.id === id);
    if (method === 'PUT') {
      if (idx < 0) return notFound(res);
      const body = await readBody(req);
      contacts[idx] = { ...contacts[idx], ...body };
      return json(res, contacts[idx]);
    }
    if (method === 'DELETE') {
      if (idx < 0) return notFound(res);
      contacts.splice(idx, 1);
      res.writeHead(204); res.end(); return;
    }
  }

  // ── /api/v1/settings ──────────────────────────────────────────────────────
  if (path === '/api/v1/settings') {
    if (method === 'GET') return json(res, settings);
  }
  if (path === '/api/v1/settings/theme' && method === 'PATCH') {
    const body = await readBody(req);
    settings.theme = body.theme || settings.theme;
    return json(res, settings);
  }
  if (path === '/api/v1/settings/reminders' && method === 'PATCH') {
    const body = await readBody(req);
    Object.assign(settings.reminder, body);
    return json(res, settings);
  }
  if (path === '/api/v1/settings/security' && method === 'PATCH') {
    const body = await readBody(req);
    Object.assign(settings.security, body);
    return json(res, settings);
  }
  if (path === '/api/v1/settings/onboard' && method === 'POST') {
    const body = await readBody(req);
    settings.onboarded = true;
    return json(res, settings);
  }
  if (path === '/api/v1/settings/unlock' && method === 'POST') {
    return json(res, { ok: true });
  }
  if (path === '/api/v1/settings/change-password' && method === 'POST') {
    return json(res, { ok: true });
  }
  if (path === '/api/v1/settings/recovery-key' && method === 'POST') {
    return json(res, { recovery_key: 'HD-DEMO-1234-ABCD-5678-EFGH' });
  }
  if (path === '/api/v1/settings/last-choice' && method === 'PATCH') {
    const body = await readBody(req);
    Object.assign(settings, body);
    return json(res, settings);
  }

  // ── /api/v1/reports ───────────────────────────────────────────────────────
  if (path === '/api/v1/reports' && method === 'GET') {
    const from = params.get('from') || '2026-12-01';
    const to = params.get('to') || '2026-12-31';
    const list = transactions.filter(t => !t.is_hidden && t.date >= from && t.date <= to);
    const income = list.filter(t => t.type === 'income').reduce((s, t) => s + t.amount_paise, 0);
    const expense = list.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount_paise, 0);
    // by_category
    const catMap = {};
    for (const t of list.filter(t => t.type === 'expense')) {
      const k = t.category_name || 'Other';
      catMap[k] = (catMap[k] || 0) + t.amount_paise;
    }
    const by_category = Object.entries(catMap).map(([label, value]) => ({ label, value }));
    // by_month
    const monthMap = {};
    for (const t of list) {
      const m = t.date.slice(0, 7);
      monthMap[m] = (monthMap[m] || 0) + (t.type === 'expense' ? t.amount_paise : 0);
    }
    const by_month = Object.entries(monthMap).map(([label, value]) => ({ label, value }));
    // by_account
    const accMap = {};
    for (const t of list.filter(t => t.type === 'expense')) {
      accMap[t.account_name] = (accMap[t.account_name] || 0) + t.amount_paise;
    }
    const by_account = Object.entries(accMap).map(([label, value]) => ({ label, value }));
    return json(res, {
      period: 'custom', from, to,
      total_income_paise: income, total_expense_paise: expense, net_paise: income - expense,
      by_category, by_month, by_account,
      top_transactions: list.sort((a, b) => b.amount_paise - a.amount_paise).slice(0, 5),
    });
  }

  // ── /api/v1/backup ────────────────────────────────────────────────────────
  if (path === '/api/v1/backup/export' && method === 'GET') {
    const data = JSON.stringify({ accounts, categories, transactions, plans, recurring, settings });
    res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': 'attachment; filename="hisabdoot-backup.hdb"' });
    res.end(data);
    return;
  }

  // ── 404 ───────────────────────────────────────────────────────────────────
  json(res, { detail: `Not found: ${method} ${path}` }, 404);
});

server.listen(8000, () => {
  console.log('✅ HisabDoot Mock Backend running at http://localhost:8000');
  console.log('   Demo data loaded: 4 accounts, 11 categories, 24 transactions, 2 plans, 3 recurring');
});
