import { useState } from 'react';
import { auth } from '../../lib/api';
import { AuthShell, PasswordField, FormError } from './AuthForm';
import { authErrorMessage, useCountdown, useOnline } from './authErrors';
import { LOGIN_MIN, resetProblems, type ResetErrors, type ResetMethod } from './resetForm';

/**
 * 2 Jan 2027: Forgot password. No email is sent: the user proves the account with the app
 * password or the recovery key they set in the app, then picks a new login password and is
 * logged in. Every other phone is logged out.
 */
export default function ForgotPasswordScreen({ initialEmail, onLogin }: { initialEmail: string; onLogin: () => void }) {
  const online = useOnline();
  const [email, setEmail] = useState(initialEmail);
  const [method, setMethod] = useState<ResetMethod>('password');
  const [credential, setCredential] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errs, setErrs] = useState<ResetErrors>({});
  const [err, setErr] = useState('');
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const wait = useCountdown(retryAt);
  const clear = (k: keyof ResetErrors) => { setErrs((x) => ({ ...x, [k]: undefined })); setErr(''); };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    const v = resetProblems({ email, method, credential, password, confirm });
    setErrs(v);
    if (Object.keys(v).length) return;
    if (!online) { setErr('You are offline. Connect to the internet and try again.'); return; }
    setLoading(true);
    try {
      await auth.resetPassword(email, method, credential, password);
      // App gate re-renders on the new session.
    } catch (e2) {
      const m = authErrorMessage(e2);
      setErr(m.message); setRetryAt(m.retryAt);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Forgot password" subtitle="Set a new login password.">
      <p className="muted" style={{ margin: 0 }}>
        Prove it is your account with the app password or the recovery key you set in Hisabdoot.
        This works only if you set an app password in the app.
      </p>
      <form onSubmit={submit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <label className="f" htmlFor="fp-email">
          <span>Email</span>
          <input id="fp-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
            value={email} onChange={(e) => { setEmail(e.target.value); clear('email'); }} aria-invalid={!!errs.email} />
          {errs.email && <small className="err" role="alert">{errs.email}</small>}
        </label>
        <div className="seg" role="tablist" aria-label="Prove it with">
          <button type="button" role="tab" aria-selected={method === 'password'} className={method === 'password' ? 'on' : ''}
            onClick={() => { setMethod('password'); setCredential(''); clear('credential'); }}>App password</button>
          <button type="button" role="tab" aria-selected={method === 'recovery'} className={method === 'recovery' ? 'on' : ''}
            onClick={() => { setMethod('recovery'); setCredential(''); clear('credential'); }}>Recovery key</button>
        </div>
        {method === 'password' ? (
          <PasswordField id="fp-app" label="App password" value={credential}
            onChange={(v) => { setCredential(v); clear('credential'); }} autoComplete="off" error={errs.credential} />
        ) : (
          <label className="f" htmlFor="fp-key">
            <span>Recovery key</span>
            <input id="fp-key" type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false}
              placeholder="XXXX-XXXX-XXXX-XXXX" value={credential}
              onChange={(e) => { setCredential(e.target.value); clear('credential'); }} aria-invalid={!!errs.credential} />
            {errs.credential && <small className="err" role="alert">{errs.credential}</small>}
          </label>
        )}
        <PasswordField id="fp-pw" label={`New login password (at least ${LOGIN_MIN} characters)`} value={password}
          onChange={(v) => { setPassword(v); clear('password'); }} autoComplete="new-password" error={errs.password} />
        <PasswordField id="fp-pw2" label="Confirm new password" value={confirm}
          onChange={(v) => { setConfirm(v); clear('confirm'); }} autoComplete="new-password" error={errs.confirm} />
        <FormError message={err} wait={wait} />
        <button type="submit" className="btn wide" disabled={loading || wait > 0}>{loading ? 'Saving…' : 'Set new password'}</button>
      </form>
      <p className="muted" style={{ textAlign: 'center' }}>Your app password and data stay as they are. Other phones are logged out.</p>
      <p style={{ textAlign: 'center' }}>
        <button type="button" className="link" onClick={onLogin}>Back to log in</button>
      </p>
    </AuthShell>
  );
}
