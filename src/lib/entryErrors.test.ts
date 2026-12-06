import { describe, expect, it, vi } from 'vitest';

vi.mock('@capacitor/preferences', () => ({ Preferences: { get: vi.fn(), set: vi.fn(), remove: vi.fn() } }));

const { ApiError } = await import('./api');
const { entryErrorMessage } = await import('./entryErrors');

const err = (status: number, body: Record<string, unknown>) =>
  new ApiError(status, String(body.detail), body);

describe('Sprint 3 error messages', () => {
  it('names the month that needs a plan', () => {
    expect(entryErrorMessage(err(422, { detail: 'no_plan_for_month', month: '2026-11' })))
      .toBe("Set up the plan for Nov 2026 first. Entries need the month's plan.");
  });
  it('shows the accounts total on a money mismatch', () => {
    expect(entryErrorMessage(err(422, { detail: 'money_mismatch', balance: 5000050 })))
      .toBe('Money in hand must match your accounts (₹50,000.5). Fix account balances in More → Accounts.');
  });
  it('explains a blocked close', () => {
    expect(entryErrorMessage(err(409, { detail: 'items_open', count: 2 }))).toBe('Complete all items first (2 still open).');
    // HIS-46: no hidden count is ever shown
    expect(entryErrorMessage(err(409, { detail: 'pending_changes', count: 3 })))
      .toBe('Approve the 3 pending changes first.');
    expect(entryErrorMessage(err(409, { detail: 'pending_changed' }))).toMatch(/approve again/);
  });
});

describe('Sprint 5 error messages', () => {
  it('asks for the password when a pattern unlock is not enough (HIS-48)', () => {
    expect(entryErrorMessage(err(403, { detail: 'password_required' }))).toMatch(/app password/);
  });
});
