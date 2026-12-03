import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { settings, accounts, ApiError } from '../../lib/api';
import { useUIStore } from '../../store';
import { useSecurityStore } from '../../store/security';
import { generateDek, makeKeyBundle } from '../../lib/crypto';
import Shield from '../../components/ui/Shield';
import PatternGrid from '../../components/security/PatternGrid';
import RecoveryKeyReveal from '../../components/security/RecoveryKeyReveal';
import { PASSWORD_MIN, PATTERN_MIN, describeUnlockError, unlockWithPassword } from '../../components/security/actions';
import type { Account } from '../../types';

type Step = 'welcome' | 'password' | 'resume' | 'recovery' | 'accounts';

/**
 * First-run setup (HIS-16/17/18), shown automatically while settings.onboarded is false.
 * App password (mandatory) → optional pattern → recovery key (mandatory) → opening balances.
 * `resume` = account already onboarded but without a recovery key (setup was interrupted).
 */
export default function Onboarding({ resume, onComplete }: { resume?: boolean; onComplete: () => void }) {
  const qc = useQueryClient();
  const showToast = useUIStore((s) => s.showToast);
  const [step, setStep] = useState<Step>(resume ? 'resume' : 'welcome');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pattern, setPattern] = useState<number[] | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [recoveryKey, setRecoveryKey] = useState('');
  const [skipBalances, setSkipBalances] = useState(false);
  const [balances, setBalances] = useState<Record<string, string>>({});

  const { data: accs = [] } = useQuery<Account[]>({ queryKey: ['accounts'], queryFn: () => accounts.list(), enabled: step === 'accounts' });

  function start(sample: boolean) {
    setSkipBalances(sample);
    setErr('');
    setStep('password');
  }

  async function fetchInitialKey() {
    const { key } = await settings.recoveryInitial();
    setRecoveryKey(key);
    setStep('recovery');
  }

  async function handlePasswordNext() {
    setErr('');
    if (password.length < PASSWORD_MIN) { setErr(`App password must be at least ${PASSWORD_MIN} characters.`); return; }
    if (password !== confirmPwd) { setErr('Passwords do not match.'); return; }
    if (drawing) { setErr('Finish drawing your pattern, or cancel it.'); return; }
    setBusy(true);
    try {
      try {
        const r = await settings.onboard({ password, pattern: pattern ? pattern.join('') : null });
        useSecurityStore.getState().setUnlock(r.unlock_token, r.expires_in);
      } catch (e) {
        // Already onboarded (e.g. retried after a network drop) → just unlock with the same password.
        if (e instanceof ApiError && e.status === 409) await unlockWithPassword(password);
        else throw e;
      }
      await fetchInitialKey();
    } catch (e) {
      setErr(e instanceof ApiError && e.status === 422 ? 'Password or pattern is not valid.' : describeUnlockError(e).message);
    } finally { setBusy(false); }
  }

  async function handleResume() {
    setErr('');
    if (!password) { setErr('Enter your app password.'); return; }
    setBusy(true);
    try {
      await unlockWithPassword(password);
      await fetchInitialKey();
    } catch (e) { setErr(describeUnlockError(e).message); }
    finally { setBusy(false); }
  }

  async function handleRecoverySaved() {
    setErr('');
    setBusy(true);
    try {
      // HIS-18: data key wrapped with the app password and with the recovery key.
      const dek = useSecurityStore.getState().dek ?? await generateDek();
      await settings.putKeys(await makeKeyBundle(dek, password, recoveryKey));
      useSecurityStore.getState().setDek(dek);
      setPassword(''); setConfirmPwd('');
      if (skipBalances || resume) await finish();
      else setStep('accounts');
    } catch (e) {
      setErr(e instanceof Error ? `Could not save your keys: ${e.message}` : 'Could not save your keys.');
    } finally { setBusy(false); }
  }

  async function finish() {
    await qc.invalidateQueries();
    showToast('Welcome to Hisabdoot!');
    onComplete();
  }

  async function handleBalances() {
    setErr('');
    setBusy(true);
    try {
      for (const a of accs) {
        const raw = balances[a.id];
        if (raw === undefined || raw.trim() === '') continue;
        const paise = Math.round(parseFloat(raw) * 100);
        if (!Number.isFinite(paise) || paise < 0) { setErr(`Enter a valid amount for ${a.name}.`); setBusy(false); return; }
        if (paise !== (a.opening_paise ?? 0)) await accounts.update(a.id, { ...a, opening_paise: paise });
      }
      await finish();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not save balances.');
    } finally { setBusy(false); }
  }

  const error = err ? <p className="err" role="alert">{err}</p> : null;

  if (step === 'welcome') return (
    <div className="onb" style={{ flex: 1, minHeight: '100%' }}>
      <Shield size={130} />
      <h1>Hisabdoot</h1>
      <p>Know your money. Stay in control.</p>
      <p style={{ color: 'var(--brandink)', fontWeight: 600, fontSize: 14, textAlign: 'center' }}>हिसाबदूत</p>
      <button className="btn wide" onClick={() => start(false)}>Set up my app</button>
      <button className="btn ghost wide" onClick={() => start(true)}>Use sample data instead</button>
      <button className="btn ghost wide" disabled title="Coming soon">Restore from Google Drive · Coming soon</button>
      <div className="chips" style={{ justifyContent: 'center' }}>
        {['No ads', 'No tracking', 'Hidden entries encrypted'].map((f) => <span key={f} className="chip">{f}</span>)}
      </div>
    </div>
  );

  if (step === 'password') return (
    <div className="onb" style={{ flex: 1, minHeight: '100%' }}>
      <h2>Protect hidden entries</h2>
      <p className="muted">This app password is separate from your login and your phone lock. You need it to see hidden entries and change security settings.</p>
      <label className="f" htmlFor="o1"><span>App password (at least {PASSWORD_MIN} characters)</span>
        <input id="o1" type="password" autoComplete="new-password" value={password} onChange={(e) => { setPassword(e.target.value); setErr(''); }} />
      </label>
      <label className="f" htmlFor="o2"><span>Repeat password</span>
        <input id="o2" type="password" autoComplete="new-password" value={confirmPwd} onChange={(e) => { setConfirmPwd(e.target.value); setErr(''); }} />
      </label>
      <div className="card">
        <div className="kv">
          <span>Pattern, optional (at least {PATTERN_MIN} dots)</span>
          {!drawing && (pattern
            ? <span className="acts"><b>Set ✓</b><button type="button" className="btn sm ghost" onClick={() => setPattern(null)}>Remove</button></span>
            : <button type="button" className="btn sm ghost" onClick={() => setDrawing(true)}>Add pattern</button>)}
        </div>
        {drawing && (
          <PatternGrid mode="set" min={PATTERN_MIN} onComplete={(d) => { setPattern(d); setDrawing(false); }} onCancel={() => setDrawing(false)} />
        )}
      </div>
      {error}
      <button className="btn wide" onClick={handlePasswordNext} disabled={busy}>{busy ? 'Saving…' : 'Continue'}</button>
      <button className="btn ghost wide" onClick={() => setStep('welcome')} disabled={busy}>Back</button>
    </div>
  );

  if (step === 'resume') return (
    <div className="onb" style={{ flex: 1, minHeight: '100%' }}>
      <Shield size={96} />
      <h2>Finish setting up</h2>
      <p className="muted">Your account does not have a recovery key yet. Enter your app password to create one.</p>
      <label className="f" htmlFor="o5"><span>App password</span>
        <input id="o5" type="password" autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setErr(''); }}
          onKeyDown={(e) => { if (e.key === 'Enter') void handleResume(); }} />
      </label>
      {error}
      <button className="btn wide" onClick={handleResume} disabled={busy || !password}>{busy ? 'Checking…' : 'Continue'}</button>
    </div>
  );

  if (step === 'recovery') return (
    <div className="onb" style={{ flex: 1, minHeight: '100%' }}>
      <h2>Your recovery key</h2>
      <RecoveryKeyReveal value={recoveryKey} busy={busy} onDone={handleRecoverySaved} doneLabel={busy ? 'Securing…' : 'Continue'} />
      {error}
    </div>
  );

  // Opening balances: edit the default accounts created for the new user (no duplicates).
  return (
    <div className="onb" style={{ flex: 1, minHeight: '100%' }}>
      <h2>What do you hold now?</h2>
      <p className="muted">Enter the current balance of each account. You can change these later in Accounts.</p>
      {accs.length === 0 && <p className="muted">Loading accounts…</p>}
      {accs.map((a) => (
        <label className="f" htmlFor={'ob-' + a.id} key={a.id}>
          <span>{a.icon} {a.name} (₹)</span>
          <input id={'ob-' + a.id} type="number" inputMode="decimal" min="0" step="0.01" placeholder={String((a.opening_paise ?? 0) / 100)}
            value={balances[a.id] ?? ''} onChange={(e) => setBalances((b) => ({ ...b, [a.id]: e.target.value }))} />
        </label>
      ))}
      {error}
      <button className="btn wide" onClick={handleBalances} disabled={busy}>{busy ? 'Saving…' : "Let's go"}</button>
      <button className="btn ghost wide" onClick={() => void finish()} disabled={busy}>Skip for now</button>
    </div>
  );
}
