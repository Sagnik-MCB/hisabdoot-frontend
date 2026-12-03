import type { AccountType } from '../types';

export interface AccountTypeMeta {
  value: AccountType;
  label: string;
  icon: string;
  color: string;
}

/** Canonical account types (HIS-19). Must match the backend `Literal`. */
export const ACCOUNT_TYPES: readonly AccountTypeMeta[] = [
  { value: 'cash', label: 'Cash', icon: '💵', color: '#2E7D32' },
  { value: 'bank', label: 'Bank', icon: '🏦', color: '#086B55' },
  { value: 'upi', label: 'UPI', icon: '📲', color: '#5E35B1' },
  { value: 'card', label: 'Card', icon: '💳', color: '#C62828' },
  { value: 'wallet', label: 'Wallet', icon: '👛', color: '#EF6C00' },
] as const;

const BY_VALUE = new Map(ACCOUNT_TYPES.map((t) => [t.value, t]));

/** Legacy values that may still arrive from old data/backups. */
const LEGACY: Record<string, AccountType> = {
  savings: 'bank',
  current: 'bank',
  investment: 'bank',
  credit: 'card',
};

export function normalizeAccountType(type: string | null | undefined): AccountType {
  const t = (type ?? '').toLowerCase();
  if (BY_VALUE.has(t as AccountType)) return t as AccountType;
  return LEGACY[t] ?? 'bank';
}

export function accountTypeMeta(type: string | null | undefined): AccountTypeMeta {
  return BY_VALUE.get(normalizeAccountType(type))!;
}
