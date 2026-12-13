import { describe, expect, it } from 'vitest';
import { access, PLANS, savingPct, perMonth, trialDaysLeft, OFFLINE_GRACE_MS } from './billing';
import type { BillingStatus } from './api';

const base: BillingStatus = { state: 'trial', enforced: true, trial_ends_at: null, expires_at: null, product_id: null,
  auto_renewing: false, products: [], server_time: '' };
const now = Date.parse('2026-12-13T10:00:00Z');

describe('subscription access', () => {
  it('trial is open until its end, then only the Plans screen', () => {
    expect(access({ ...base, trial_ends_at: '2027-01-12T10:00:00Z' }, now)).toBe('open');
    expect(access({ ...base, trial_ends_at: '2026-12-13T09:59:00Z' }, now)).toBe('paywall');
  });
  it('expired is the paywall; switched off never locks', () => {
    expect(access({ ...base, state: 'expired' }, now)).toBe('paywall');
    expect(access({ ...base, state: 'expired', enforced: false }, now)).toBe('open');
    expect(access(undefined, now)).toBe('open');
  });
  it('a paid plan stays open offline for 7 days after the last check', () => {
    const st = { ...base, state: 'active' as const, expires_at: '2026-12-12T00:00:00Z' };
    expect(access(st, now, now - 3 * 24 * 3600_000)).toBe('open');
    expect(access(st, now, now - OFFLINE_GRACE_MS - 1)).toBe('paywall');
  });
  it('days left in the free month', () => {
    expect(trialDaysLeft({ ...base, trial_ends_at: '2027-01-12T10:00:00Z' }, now)).toBe(30);
    expect(trialDaysLeft({ ...base, state: 'active' }, now)).toBeNull();
  });
  it('plan prices and savings match the plan doc', () => {
    expect(PLANS.map((p) => p.rupees)).toEqual([99, 249, 449, 799]);
    expect(PLANS.map(savingPct)).toEqual([0, 16, 24, 33]);
    expect(perMonth(PLANS[3])).toBe(66.58);
  });
});
