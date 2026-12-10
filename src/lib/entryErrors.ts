import { ApiError, isNetworkError } from './api';

/** Plain-language text for entry and category API errors (Sprint 2 error codes). */
const MESSAGES: Record<string, string> = {
  // 3rd break test 10 Dec 2026
  range_too_long: 'Choose a range of 10 years or less.',
  limit_reached: 'You have reached the limit for this list. Delete one you no longer use first.',
  body_too_large: 'This is too large to save.',
  too_many_days: 'Too many days at once. Mark fewer days.',
  future_date: 'The date cannot be in the future.',
  to_acc_required: 'Select the account to move money to.',
  transfer_same_account: 'Choose two different accounts for a transfer.',
  cat_kind_mismatch: 'This category belongs to the other entry type. Pick another category.',
  item_not_in_month: "The estimate item is not in this entry's month. Pick another item or Unplanned.",
  sub_not_in_cat: 'The subcategory belongs to another category.',
  sub_without_cat: 'Pick a category for this subcategory.',
  category_name_taken: 'A category with this name already exists.',
  subcategory_name_taken: 'This category already has a subcategory with this name.',
  category_has_subs: 'Delete its subcategories first.',
  category_in_use: 'This category has entries. Move or delete them first.',
  subcategory_in_use: 'This subcategory has entries. Move or delete them first.',
  restore_ref_missing: 'Cannot undo: its account or category was deleted.',
  already_exists: 'This entry is already back.',
  not_found: 'This entry no longer exists.',
  validation_error: 'Check the highlighted fields.',
  // Sprint 6 (HIS-51)
  min_reminders: 'At least 10 reminders are needed each day.',
  // Sprint 3 (HIS-29..HIS-36)
  future_month: 'A plan can be made for this month or an earlier one only.',
  plan_exists: 'This month already has a plan.',
  due_required: 'Enter the day a fixed item is due (1–31).',
  invalid_estimate: 'An estimate must be above zero.',
  pending_changed: 'Some changes were updated after you opened this list. Check them and approve again.',
  month_closed: 'This month is already closed.',
  // Sprint 4
  month_not_ended: 'A month can be closed only after it ends.',
  // Sprint 5
  // Sprint 8 (HIS-73, HIS-76)
  invalid_phone: 'Enter a WhatsApp number: 10 digits for India, or + and the country code.',
  duplicate_contact: 'A contact with this number is already saved.',
  password_required: 'Enter your app password (or use your fingerprint) to do this. A pattern unlock only shows hidden items.',
};

function monthName(mk?: string): string {
  if (!mk || !/^\d{4}-\d{2}$/.test(mk)) return 'that month';
  const m = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(mk.slice(5)) - 1];
  return `${m} ${mk.slice(0, 4)}`;
}

function rupees(paise: number): string {
  return '₹' + (paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

export function entryErrorMessage(e: unknown, fallback = 'Failed to save.'): string {
  if (isNetworkError(e) || e instanceof TypeError) return "Couldn't reach the server.";
  if (e instanceof ApiError) {
    const d = e.detail as { entries?: number } | undefined;
    if (e.message === 'category_in_use' || e.message === 'subcategory_in_use') {
      const n = d?.entries ?? 0;
      const what = e.message === 'category_in_use' ? 'category' : 'subcategory';
      return n > 0
        ? `${n} ${n === 1 ? 'entry uses' : 'entries use'} this ${what}. Move or delete them first.`
        : `This ${what} is in use. Move or delete its entries first.`;
    }
    const x = (e.detail ?? {}) as { month?: string; balance?: number; count?: number };
    if (e.message === 'no_plan_for_month') return `Set up the plan for ${monthName(x.month)} first. Entries need the month's plan.`;
    if (e.message === 'money_mismatch' && typeof x.balance === 'number')
      return `Money in hand must match your accounts (${rupees(x.balance)}). Fix account balances in More → Accounts.`;
    if (e.message === 'items_open') return `Complete all items first (${x.count ?? 'some'} still open).`;
    if (e.message === 'pending_changes')
      return `Approve the ${x.count ?? ''} pending change${x.count === 1 ? '' : 's'} first.`;
    if (MESSAGES[e.message]) return MESSAGES[e.message];
    if (e.status >= 500) return 'The server is having trouble. Try again in a moment.';
    return e.message || fallback;
  }
  return e instanceof Error ? e.message : fallback;
}
