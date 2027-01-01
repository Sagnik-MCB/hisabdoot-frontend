import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api';
import { authErrorMessage } from './authErrors';
import { resetProblems, type ResetForm } from './resetForm';

const ok: ResetForm = { email: 'a@hisab.dev', method: 'password', credential: 'app-pass-1', password: 'brand-new-1', confirm: 'brand-new-1' };

describe('Forgot password form (2 Jan 2027)', () => {
  it('a filled form has no problems', () => {
    expect(resetProblems(ok)).toEqual({});
    expect(resetProblems({ ...ok, method: 'recovery', credential: 'abcd efgh ijkl mnop' })).toEqual({});
  });
  it('asks for the right secret for the chosen method', () => {
    expect(resetProblems({ ...ok, credential: ' ' }).credential).toBe('Enter your app password.');
    expect(resetProblems({ ...ok, method: 'recovery', credential: '' }).credential).toBe('Enter your recovery key.');
  });
  it('checks the email and the new password', () => {
    const v = resetProblems({ ...ok, email: 'nope', password: 'short', confirm: 'other' });
    expect(Object.keys(v).sort()).toEqual(['confirm', 'email', 'password']);
  });
  it('explains a failed reset and the lock countdown', () => {
    expect(authErrorMessage(new ApiError(401, 'reset_failed')).message).toMatch(/app password or recovery key is not correct/);
    const until = Date.now() + 30_000;
    expect(authErrorMessage(new ApiError(429, 'too_many_attempts', { locked_until: until })).retryAt).toBe(until);
    const r = authErrorMessage(new ApiError(429, 'too_many_attempts', { retry_after: 60 })).retryAt!;
    expect(r - Date.now()).toBeGreaterThan(55_000);
  });
});
