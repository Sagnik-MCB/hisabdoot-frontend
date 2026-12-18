import { useState, type ReactNode } from 'react';
import Shield from '../../components/ui/Shield';
import { mmss, useOnline } from './authErrors';
import { openExternal } from '../../lib/shareNative';
import { PRIVACY_URL } from '../../lib/links';

/** Shared shell for Login / Register (prototype `.onb` layout). */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const online = useOnline();
  return (
    <div className="onb" style={{ flex: 1, minHeight: '100%' }}>
      <Shield size={96} />
      <h1>Hisabdoot</h1>
      <p className="muted" style={{ textAlign: 'center' }}>{subtitle}</p>
      <h2 style={{ fontSize: 20, fontWeight: 800, margin: '8px 0 0' }}>{title}</h2>
      {!online && <div className="banner warn" role="status"><span>You are offline. Connect to the internet to continue.</span></div>}
      {children}
      <p className="muted" style={{ textAlign: 'center', fontSize: 13, margin: 0 }}>
        By creating an account you agree to the{' '}
        <a href={PRIVACY_URL} className="link" onClick={(e) => { e.preventDefault(); void openExternal(PRIVACY_URL); }}>Privacy Policy</a>
      </p>
      <p className="muted" style={{ textAlign: 'center' }}>No ads, no tracking. We only ask for your email.</p>
    </div>
  );
}



export function PasswordField({ id, label, value, onChange, autoComplete, error }: {
  id: string; label: string; value: string; onChange: (v: string) => void; autoComplete: string; error?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <label className="f" htmlFor={id}>
      <span>{label}</span>
      <span style={{ position: 'relative', display: 'block' }}>
        <input id={id} type={show ? 'text' : 'password'} value={value} autoComplete={autoComplete}
          onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} style={{ paddingRight: 64 }} />
        <button type="button" className="link" onClick={() => setShow((v) => !v)}
          aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}
          style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', textDecoration: 'none' }}>
          {show ? 'Hide' : 'Show'}
        </button>
      </span>
      {error && <small className="err" role="alert">{error}</small>}
    </label>
  );
}

export function FormError({ message, wait }: { message: string; wait: number }) {
  if (!message) return null;
  return (
    <p className="err" role="alert">
      {message}{wait > 0 ? <> Try again in <b>{mmss(wait)}</b>.</> : null}
    </p>
  );
}

