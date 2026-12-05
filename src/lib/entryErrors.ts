import { ApiError, isNetworkError } from './api';

/** Plain-language text for entry and category API errors (Sprint 2 error codes). */
const MESSAGES: Record<string, string> = {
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
};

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
    if (MESSAGES[e.message]) return MESSAGES[e.message];
    if (e.status >= 500) return 'The server is having trouble. Try again in a moment.';
    return e.message || fallback;
  }
  return e instanceof Error ? e.message : fallback;
}
