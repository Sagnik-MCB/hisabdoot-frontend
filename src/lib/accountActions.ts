import { accounts, ApiError } from './api';

/** Archive (active=false) or restore an account. Accounts with entries are never deleted (HIS-19). */
export async function setAccountActive(id: string, active: boolean): Promise<void> {
  await accounts.setActive(id, active);
}

/** Friendly text for account API errors (HIS-19). */
export function accountErrorMessage(e: unknown, fallback: string): string {
  if (e instanceof ApiError) {
    if (e.status === 409 || e.message === 'account_in_use') {
      return 'This account has entries, so it cannot be deleted. Archive it instead.';
    }
    if (e.status === 422) return 'Please check the account details. Opening balance cannot be negative.';
  }
  return e instanceof Error ? e.message : fallback;
}
