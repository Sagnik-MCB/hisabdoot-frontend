import { EMAIL_RE } from './authErrors';

export const LOGIN_MIN = 8;
export type ResetMethod = 'password' | 'recovery';
export interface ResetForm { email: string; method: ResetMethod; credential: string; password: string; confirm: string }
export type ResetErrors = Partial<Record<'email' | 'credential' | 'password' | 'confirm', string>>;

/** 2 Jan 2027: what is wrong with the Forgot password form before it is sent. */
export function resetProblems(f: ResetForm): ResetErrors {
  const v: ResetErrors = {};
  if (!EMAIL_RE.test(f.email.trim())) v.email = 'Enter a valid email address.';
  if (!f.credential.trim()) {
    v.credential = f.method === 'password' ? 'Enter your app password.' : 'Enter your recovery key.';
  }
  if (f.password.length < LOGIN_MIN) v.password = `Password must be at least ${LOGIN_MIN} characters.`;
  if (f.confirm !== f.password) v.confirm = 'Passwords do not match.';
  return v;
}
