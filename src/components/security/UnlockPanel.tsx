import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { settings, type SettingsWithSecurity } from '../../lib/api';
import PatternGrid from './PatternGrid';
import RecoveryKeyReveal from './RecoveryKeyReveal';
import {
  PASSWORD_MIN, describeUnlockError, getBiometry, hasBioOnDevice, resetWithRecoveryKey,
  unlockWithBiometric, unlockWithPassword, unlockWithPattern, type BiometryInfo,
} from './actions';

type Mode = 'password' | 'pattern' | 'finger' | 'face' | 'recovery' | 'newkey';

interface UnlockPanelProps {
  title?: string;
  reason?: string;
  /** Only methods that give the data key (password, biometric). */
  needDek?: boolean;
  onSuccess: () => void;
  onCancel?: () => void;
  /** Try biometric automatically when it is the default method (lock screen). */
  autoBio?: boolean;
}

/**
 * Unlock UI shared by the auth sheet and the lock screen. No bypasses: every
 * method goes through the server (/settings/unlock) or the phone's biometric prompt.
 */
export default function UnlockPanel({ title = 'Unlock Hisabdoot', reason, needDek, onSuccess, onCancel, autoBio }: UnlockPanelProps) {
  const qc = useQueryClient();
  const { data: s } = useQuery<SettingsWithSecurity>({ queryKey: ['settings'], queryFn: () => settings.get() });
  const [bio, setBio] = useState<BiometryInfo & { enrolled: boolean }>({ native: false, fingerprint: false, face: false, enrolled: false });
  const [mode, setMode] = useState<Mode>('password');
  const [pw, setPw] = useState('');
  const [rk, setRk] = useState('');
  const [np, setNp] = useState('');
  const [np2, setNp2] = useState('');
  const [newKey, setNewKey] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [patReset, setPatReset] = useState(0);
  const autoTried = useRef(false);
  const pwRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const [b, enrolled] = await Promise.all([getBiometry(), hasBioOnDevice()]);
      if (live) setBio({ ...b, enrolled });
    })();
    return () => { live = false; };
  }, []);

  const canFinger = !!s?.finger && !!s?.bio_enabled && bio.fingerprint && bio.enrolled;
  const canFace = !!s?.face && !!s?.bio_enabled && bio.face && bio.enrolled;
  const canPattern = !!s?.has_pattern && !needDek;
  const modes: [Mode, string][] = [
    ['password', 'Password'],
    ...(canPattern ? [['pattern', 'Pattern'] as [Mode, string]] : []),
    ...(canFinger ? [['finger', 'Fingerprint'] as [Mode, string]] : []),
    ...(canFace ? [['face', 'Face'] as [Mode, string]] : []),
  ];

  // Prefer biometric on the lock screen, and try it once automatically.
  const autoRunBio = useEffectEvent((face: boolean) => { void runBio(face); });
  useEffect(() => {
    if (!autoBio || autoTried.current || (!canFinger && !canFace)) return;
    autoTried.current = true;
    const m: Mode = canFinger ? 'finger' : 'face';
    setMode(m);
    autoRunBio(m === 'face');
  }, [autoBio, canFinger, canFace]);

  useEffect(() => {
    if (!lockedUntil) return;
    const t = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= lockedUntil) { setLockedUntil(null); setErr(''); }
    }, 1000);
    return () => clearInterval(t);
  }, [lockedUntil]);

  const wait = lockedUntil ? Math.max(0, Math.ceil((lockedUntil - now) / 1000)) : 0;
  const waiting = wait > 0;

  function fail(e: unknown, what: string) {
    const f = describeUnlockError(e, what);
    setErr(f.message);
    if (f.lockedUntil) { setLockedUntil(f.lockedUntil); setNow(Date.now()); }
  }

  async function runPassword() {
    if (!pw || busy || waiting) return;
    setBusy(true); setErr('');
    try { await unlockWithPassword(pw); setPw(''); onSuccess(); }
    catch (e) { fail(e, 'Password'); setPw(''); pwRef.current?.focus(); }
    finally { setBusy(false); }
  }

  async function runPattern(dots: number[]) {
    if (busy || waiting) return;
    setBusy(true); setErr('');
    try { await unlockWithPattern(dots); onSuccess(); }
    catch (e) { fail(e, 'Pattern'); setPatReset((n) => n + 1); }
    finally { setBusy(false); }
  }

  async function runBio(face: boolean) {
    if (busy) return;
    setBusy(true); setErr('');
    try { await unlockWithBiometric(face); onSuccess(); }
    catch (e) {
      const code = (e as { code?: string })?.code;
      if (code === 'userCancel' || code === 'appCancel' || code === 'systemCancel' || code === 'userFallback') setErr('');
      else fail(e, face ? 'Face' : 'Fingerprint');
    }
    finally { setBusy(false); }
  }

  async function runRecovery() {
    setErr('');
    if (!rk.trim()) { setErr('Enter your recovery key.'); return; }
    if (np.length < PASSWORD_MIN) { setErr(`New password must be at least ${PASSWORD_MIN} characters.`); return; }
    if (np !== np2) { setErr('Passwords do not match.'); return; }
    setBusy(true);
    try {
      const key = await resetWithRecoveryKey(rk, np);
      setNewKey(key); setRk(''); setNp(''); setNp2('');
      setMode('newkey');
      qc.invalidateQueries({ queryKey: ['settings'] });
    } catch (e) { fail(e, 'Recovery key'); }
    finally { setBusy(false); }
  }

  const heading = mode === 'recovery' ? 'Reset app password' : mode === 'newkey' ? 'Your new recovery key' : title;

  return (
    <>
      <h3>{heading}</h3>
      {reason && mode !== 'newkey' && mode !== 'recovery' && <p className="muted">{reason}</p>}
      {needDek && mode === 'password' && <p className="muted">Use your app password{canFinger || canFace ? ' or biometric' : ''} — it is needed to open encrypted data.</p>}

      {modes.length > 1 && mode !== 'recovery' && mode !== 'newkey' && (
        <div className="seg" role="tablist" aria-label="Unlock method">
          {modes.map(([m, label]) => (
            <button key={m} type="button" role="tab" aria-selected={mode === m} className={mode === m ? 'on' : ''}
              onClick={() => { setMode(m); setErr(''); }}>{label}</button>
          ))}
        </div>
      )}

      {waiting && <p className="err" role="status">Too many wrong attempts. Wait <b>{wait}</b> seconds before trying again.</p>}
      {err && !waiting && <p className="err" role="alert">{err}</p>}

      {mode === 'password' && (
        <form onSubmit={(e) => { e.preventDefault(); void runPassword(); }} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          <label className="f" htmlFor="unlock-pw" style={{ textAlign: 'left' }}>
            <span>App password</span>
            <input id="unlock-pw" ref={pwRef} type="password" autoComplete="off" value={pw} autoFocus
              onChange={(e) => { setPw(e.target.value); if (!waiting) setErr(''); }} disabled={waiting || busy} />
          </label>
          <button type="submit" className="btn wide" disabled={!pw || busy || waiting}>{busy ? 'Checking…' : 'Unlock'}</button>
        </form>
      )}

      {mode === 'pattern' && (
        <PatternGrid key={patReset} mode="enter" onComplete={runPattern} disabled={waiting} busy={busy} />
      )}

      {(mode === 'finger' || mode === 'face') && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <button type="button" className={'bio' + (busy ? ' scan' : '')} aria-label={mode === 'face' ? 'Unlock with face' : 'Unlock with fingerprint'}
            onClick={() => runBio(mode === 'face')} disabled={busy || waiting}>
            {mode === 'face' ? '🙂' : '☝️'}
          </button>
          <p className="muted">{busy ? 'Waiting for your phone…' : mode === 'face' ? 'Tap to unlock with your face.' : 'Tap to unlock with your fingerprint.'}</p>
        </div>
      )}

      {mode === 'recovery' && (
        <form onSubmit={(e) => { e.preventDefault(); void runRecovery(); }} style={{ display: 'flex', flexDirection: 'column', gap: 11, textAlign: 'left' }}>
          <p className="muted">Enter the recovery key you saved during setup and choose a new app password. Your pattern will be removed and a new recovery key will be created.</p>
          <label className="f" htmlFor="rec-key"><span>Recovery key</span>
            <input id="rec-key" type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="XXXX-XXXX-XXXX-XXXX" value={rk} onChange={(e) => setRk(e.target.value)} />
          </label>
          <label className="f" htmlFor="rec-np"><span>New password (at least {PASSWORD_MIN} characters)</span>
            <input id="rec-np" type="password" autoComplete="new-password" value={np} onChange={(e) => setNp(e.target.value)} />
          </label>
          <label className="f" htmlFor="rec-np2"><span>Repeat new password</span>
            <input id="rec-np2" type="password" autoComplete="new-password" value={np2} onChange={(e) => setNp2(e.target.value)} />
          </label>
          <button type="submit" className="btn wide" disabled={busy || waiting}>{busy ? 'Resetting…' : 'Reset password'}</button>
        </form>
      )}

      {mode === 'newkey' && (
        <RecoveryKeyReveal value={newKey} onDone={onSuccess} doneLabel="Done"
          note="Your password was reset. Your old recovery key no longer works — save this new one. It is shown only now." />
      )}

      {mode !== 'newkey' && (
        <div className="acts" style={{ justifyContent: 'center' }}>
          {mode === 'recovery'
            ? <button type="button" className="btn sm ghost" onClick={() => { setMode('password'); setErr(''); }}>Back</button>
            : onCancel && <button type="button" className="btn sm ghost" onClick={onCancel}>Cancel</button>}
          {mode !== 'recovery' && (
            <button type="button" className="btn sm ghost" onClick={() => { setMode('recovery'); setErr(''); }}>Forgot password?</button>
          )}
        </div>
      )}
    </>
  );
}
