import { describe, expect, it } from 'vitest';
import { access, PLANS, savingPct, perMonth, trialDaysLeft, OFFLINE_GRACE_MS,
  autoRestoreDue, restorable, AUTO_RESTORE_MIN_GAP, AUTO_RESTORE_EVERY } from './billing';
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

describe('auto-restore rate limit (20 Dec 2026)', () => {
  const H = 3600_000;
  const trial = { ...base, trial_ends_at: '2027-01-12T10:00:00Z' };
  const active = (expires: string) => ({ ...base, state: 'active' as const, expires_at: expires });
  it('waits for the server status, then runs once on first open', () => {
    expect(autoRestoreDue(undefined, null, now)).toBe(false);
    expect(autoRestoreDue(trial, null, now)).toBe(true);
  });
  it('never twice within the minimum gap, even when locked', () => {
    expect(autoRestoreDue({ ...base, state: 'expired' }, now - AUTO_RESTORE_MIN_GAP + 1, now)).toBe(false);
    expect(autoRestoreDue({ ...base, state: 'expired' }, now - AUTO_RESTORE_MIN_GAP, now)).toBe(true);
  });
  it('soon when locked or the free month ended; when the plan ends within a day', () => {
    expect(autoRestoreDue({ ...base, trial_ends_at: '2026-12-13T09:00:00Z' }, now - 11 * 60_000, now)).toBe(true);
    expect(autoRestoreDue(active('2026-12-14T09:00:00Z'), now - 11 * 60_000, now)).toBe(true);
    expect(autoRestoreDue(active('2026-12-12T00:00:00Z'), now - 11 * 60_000, now)).toBe(true);
  });
  it('otherwise at most every 12 hours', () => {
    expect(autoRestoreDue(active('2027-01-13T10:00:00Z'), now - 11 * H, now)).toBe(false);
    expect(autoRestoreDue(active('2027-01-13T10:00:00Z'), now - AUTO_RESTORE_EVERY, now)).toBe(true);
  });
  it('paid plan ended while the free month runs: checks Play after the minimum gap (21 Dec 2026)', () => {
    // bought 08:26 (5 min test renewal), app reopened 08:36: the server says 'trial', no expires_at
    const bought = Date.parse('2026-12-21T08:26:00Z');
    const lapsed: BillingStatus = { ...trial, expires_at: null, product_id: null };
    expect(autoRestoreDue(lapsed, bought, Date.parse('2026-12-21T08:36:00Z'))).toBe(true);
    expect(autoRestoreDue(lapsed, bought, Date.parse('2026-12-21T08:33:00Z'))).toBe(false);
    expect(autoRestoreDue(trial, now - 2 * H, now)).toBe(true);
  });
  it('sends only paid purchases of our plans', () => {
    const p = (productId: string | null, pending = false) => ({ purchaseToken: 't', productId, acknowledged: false, pending });
    expect(restorable([p('hd_monthly'), p('hd_yearly', true), p(null), p('other_app_plan')]).map((x) => x.productId))
      .toEqual(['hd_monthly']);
  });
});
