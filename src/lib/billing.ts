import { Capacitor, registerPlugin } from '@capacitor/core';
import { allowAway } from '../store/security';
import type { BillingStatus } from './api';

/** 13 Dec 2026: bridge to the local Android plugin `plugins/hisab-billing` (Google Play). */
export interface PlayProduct { productId: string; offerToken: string; price: string; priceMicros: number; currency: string; period: string }
export interface PlayPurchase { purchaseToken: string; productId: string | null; acknowledged: boolean; pending: boolean }

interface HisabBillingPlugin {
  products(o: { ids: string[] }): Promise<{ products: PlayProduct[] }>;
  buy(o: { productId: string; offerToken: string; accountId?: string }): Promise<PlayPurchase>;
  restore(): Promise<{ purchases: PlayPurchase[] }>;
  manage(o: { productId?: string }): Promise<void>;
}

const native = Capacitor.isNativePlatform() ? registerPlugin<HisabBillingPlugin>('HisabBilling') : null;
export const billingAvailable = (): boolean => !!native;

/** The plans (Hisabdoot Subscription Plan doc). Play's own price is shown when it loads. */
export interface PlanInfo { id: string; label: string; rupees: number; months: number; billed: string }
export const PLANS: PlanInfo[] = [
  { id: 'hd_monthly', label: 'Monthly', rupees: 99, months: 1, billed: 'every month' },
  { id: 'hd_quarterly', label: 'Quarterly', rupees: 249, months: 3, billed: 'every 3 months' },
  { id: 'hd_half_yearly', label: 'Half-yearly', rupees: 449, months: 6, billed: 'every 6 months' },
  { id: 'hd_yearly', label: 'Yearly', rupees: 799, months: 12, billed: 'every year' },
];
/** Saving against paying monthly, rounded as in the plan doc (quarterly 16%, half-yearly 24%, yearly 33%). */
export const savingPct = (p: PlanInfo) => Math.round((1 - p.rupees / (99 * p.months)) * 100);
export const perMonth = (p: PlanInfo) => Math.round((p.rupees / p.months) * 100) / 100;

export async function playProducts(ids: string[]): Promise<PlayProduct[]> {
  if (!native) return [];
  return (await native.products({ ids })).products;
}

export async function playBuy(productId: string, offerToken: string, accountId: string): Promise<PlayPurchase> {
  if (!native) throw new Error('play_unavailable');
  allowAway();   // Play's sheet takes the app to the background: do not lock
  return native.buy({ productId, offerToken, accountId });
}

export async function playRestore(): Promise<PlayPurchase[]> {
  if (!native) return [];
  return (await native.restore()).purchases;
}

export async function playManage(productId?: string): Promise<void> {
  if (!native) return;
  allowAway();
  await native.manage({ productId });
}

const DAY = 24 * 3600_000;
/** Offline, the last known plan keeps the app open this long after it was last checked. */
export const OFFLINE_GRACE_MS = 7 * DAY;

/**
 * What the app may show: 'open' (trial or paid), or 'paywall' (only the Plans screen).
 * The server decides; the phone only adds the trial end it already knows and the
 * offline grace for a status that could not be refreshed.
 */
export function access(st: BillingStatus | undefined, now = Date.now(), fetchedAt = now): 'open' | 'paywall' {
  if (!st || !st.enforced) return 'open';
  if (st.state === 'expired') return 'paywall';
  const checkedAgo = now - fetchedAt;
  if (st.state === 'trial' && st.trial_ends_at && Date.parse(st.trial_ends_at) < now) return 'paywall';
  if (st.state === 'active' && st.expires_at && Date.parse(st.expires_at) < now && checkedAgo > OFFLINE_GRACE_MS) return 'paywall';
  return 'open';
}

export function trialDaysLeft(st: BillingStatus | undefined, now = Date.now()): number | null {
  if (!st || st.state !== 'trial' || !st.trial_ends_at) return null;
  return Math.max(0, Math.ceil((Date.parse(st.trial_ends_at) - now) / DAY));
}

export function billingErrorText(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e ?? '');
  if (/cancel/.test(m)) return '';
  if (m === 'billing_not_configured') return 'Subscriptions are not available yet. Please try again later.';
  if (m === 'purchase_other_account') return 'This Google Play purchase belongs to another Hisabdoot account.';
  if (m === 'play_unavailable') return 'Google Play is not available on this phone.';
  if (m === 'plan_unavailable' || m === 'load_products_first') return 'This plan is not available right now. Try again in a minute.';
  if (m === 'already_owned') return 'You already have this plan. Tap Restore purchase.';
  if (m === 'network_error') return 'You are offline. Connect to the internet and try again.';
  return 'The purchase could not be completed. Please try again.';
}
