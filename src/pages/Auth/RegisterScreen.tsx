import { useState } from 'react';
import { auth } from '../../lib/api';
import { AuthShell, PasswordField, FormError } from './AuthForm';
import { authErrorMessage, useCountdown, useOnline, EMAIL_RE } from './authErrors';

const LOGIN_MIN = 8;

function strength(pw: string): string {
  if (!pw) return '';
  let n = 0;
  if (pw.length >= 12) n++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) n++;
  if (/\d/.test(pw)) n++;
  if (/[^A-Za-z0-9]/.test(pw)) n++;
  if (pw.length < LOGIN_MIN) return `At least ${LOGIN_MIN} characters.`;
  return n >= 3 ? 'Strong password.' : n >= 2 ? 'Good password.' : 'Weak: add numbers, symbols or more length.';
}

export default function RegisterScreen({ onLogin }: { onLogin: () => void }) {
  const online = useOnline();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errs, setErrs] = useState<{ email?: string; password?: string; confirm?: string }>({});
  const [err, setErr] = useState('');
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const wait = useCountdown(retryAt);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    const v: typeof errs = {};
    if (!EMAIL_RE.test(email.trim())) v.email = 'Enter a valid email address.';
    if (password.length < LOGIN_MIN) v.password = `Password must be at least ${LOGIN_MIN} characters.`;
    if (confirm !== password) v.confirm = 'Passwords do not match.';
    setErrs(v);
    if (Object.keys(v).length) return;
    if (!online) { setErr('You are offline. Connect to the internet and try again.'); return; }
    setLoading(true);
    try {
      await auth.register(email, password);
    } catch (e2) {
      const m = authErrorMessage(e2);
      setErr(m.message); setRetryAt(m.retryAt);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Create your account" subtitle="Your ledger, synced to your account.">
      <form onSubmit={submit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <label className="f" htmlFor="rg-email">
          <span>Email</span>
          <input id="rg-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
            value={email} onChange={(e) => { setEmail(e.target.value); setErrs((x) => ({ ...x, email: undefined })); }} aria-invalid={!!errs.email} />
          {errs.email && <small className="err" role="alert">{errs.email}</small>}
        </label>
        <PasswordField id="rg-pw" label={`Password (at least ${LOGIN_MIN} characters)`} value={password}
          onChange={(v) => { setPassword(v); setErrs((x) => ({ ...x, password: undefined })); }} autoComplete="new-password" error={errs.password} />
        {password && !errs.password && <small>{strength(password)}</small>}
        <PasswordField id="rg-pw2" label="Confirm password" value={confirm}
          onChange={(v) => { setConfirm(v); setErrs((x) => ({ ...x, confirm: undefined })); }} autoComplete="new-password" error={errs.confirm} />
        <FormError message={err} wait={wait} />
        {err.startsWith('An account with this email') && (
          <button type="button" className="link" onClick={onLogin} style={{ alignSelf: 'flex-start' }}>Log in instead</button>
        )}
        <button type="submit" className="btn wide" disabled={loading || wait > 0}>{loading ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="muted" style={{ textAlign: 'center' }}>This is your login password. You will set a separate app password next to protect hidden entries.</p>
      <p style={{ textAlign: 'center' }}>
        <span className="muted">Already have an account? </span>
        <button type="button" className="link" onClick={onLogin}>Log in</button>
      </p>
    </AuthShell>
  );
}
