import { useState } from 'react';
import { auth } from '../../lib/api';
import { AuthShell, PasswordField, FormError } from './AuthForm';
import { authErrorMessage, useCountdown, useOnline, EMAIL_RE } from './authErrors';

export default function LoginScreen({ onRegister, onForgot }: { onRegister: () => void; onForgot: (email: string) => void }) {
  const online = useOnline();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailErr, setEmailErr] = useState('');
  const [err, setErr] = useState('');
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const wait = useCountdown(retryAt);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(''); setEmailErr('');
    if (!EMAIL_RE.test(email.trim())) { setEmailErr('Enter a valid email address.'); return; }
    if (!password) { setErr('Enter your password.'); return; }
    if (!online) { setErr('You are offline. Connect to the internet and try again.'); return; }
    setLoading(true);
    try {
      await auth.login(email, password);
      // App gate re-renders on the new session.
    } catch (e2) {
      const m = authErrorMessage(e2);
      setErr(m.message); setRetryAt(m.retryAt);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Log in" subtitle="Know your money. Stay in control.">
      <form onSubmit={submit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <label className="f" htmlFor="li-email">
          <span>Email</span>
          <input id="li-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
            value={email} onChange={(e) => { setEmail(e.target.value); setEmailErr(''); }} aria-invalid={!!emailErr} />
          {emailErr && <small className="err" role="alert">{emailErr}</small>}
        </label>
        <PasswordField id="li-pw" label="Password" value={password} onChange={(v) => { setPassword(v); setErr(''); }} autoComplete="current-password" />
        <button type="button" className="link" style={{ alignSelf: 'flex-end', marginTop: -4 }} onClick={() => onForgot(email)}>Forgot password?</button>
        <FormError message={err} wait={wait} />
        <button type="submit" className="btn wide" disabled={loading || wait > 0}>{loading ? 'Logging in…' : 'Log in'}</button>
      </form>
      <p style={{ textAlign: 'center' }}>
        <span className="muted">New to Hisabdoot? </span>
        <button type="button" className="link" onClick={onRegister}>Create an account</button>
      </p>
    </AuthShell>
  );
}
