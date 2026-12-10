import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { settings, transactions, ApiError, type SettingsWithSecurity } from '../../lib/api';
import { useUIStore } from '../../store';
import { useSecurityStore, requestUnlock, lockNow, UnlockCancelled, type UnlockOptions } from '../../store/security';
import { fmt, dLabel } from '../../lib/format';
import { Sheet } from '../../components/ui';
import PatternGrid from '../../components/security/PatternGrid';
import RecoveryKeyReveal from '../../components/security/RecoveryKeyReveal';
import {
  PASSWORD_MIN, PATTERN_MIN, describeUnlockError, getBiometry, enableBiometric, disableBiometric, hasBioOnDevice,
  rewrapPassword, rewrapRecovery, type BiometryInfo,
} from '../../components/security/actions';
import type { Transaction } from '../../types';

type SheetKind = null | 'password' | 'pattern' | 'recovery';

export default function SecurityScreen() {
  const { setSub, unlocked, showToast } = useUIStore();
  const hasDek = useSecurityStore((s) => !!s.dek);
  const qc = useQueryClient();
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [bio, setBio] = useState<BiometryInfo | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const { data: s } = useQuery<SettingsWithSecurity>({ queryKey: ['settings'], queryFn: () => settings.get() });

  const { data: hiddenTxs = [] } = useQuery<Transaction[]>({
    queryKey: ['transactions', 'hidden'],
    queryFn: async () => (await transactions.list({ is_hidden: true, limit: 50 })).filter((t) => t.is_hidden),
    enabled: unlocked,
  });

  // Set up on this phone? (The key is lost on reinstall; server flags alone are not enough.)
  const [enrolled, setEnrolled] = useState(false);
  useEffect(() => { void getBiometry().then(setBio); }, []);
  useEffect(() => { void hasBioOnDevice().then(setEnrolled); }, [s?.bio_enabled, s?.finger, s?.face]);

  /** Run a protected change: unlock first (HD-10), then the action. */
  async function guarded(key: string, fn: () => Promise<void>, opts: UnlockOptions = {}) {
    setBusy(key);
    try {
      // HIS-48: lock settings need the password or biometric; the pattern is not offered (needDek)
      await requestUnlock({ needDek: true, reason: 'Enter your app password to change security settings.', ...opts });
      await fn();
      await qc.invalidateQueries({ queryKey: ['settings'] });
    } catch (e) {
      if (!(e instanceof UnlockCancelled)) {
        const code = (e as { code?: string })?.code;
        if (code !== 'userCancel' && code !== 'appCancel' && code !== 'systemCancel') showToast(describeUnlockError(e).message);
      }
    } finally { setBusy(null); }
  }

  function toggleAppLock() {
    void guarded('lock', async () => {
      await settings.updateSecurity({ app_lock: !s?.app_lock });
      showToast(s?.app_lock ? 'App lock turned off.' : 'App lock turned on.');
    });
  }

  // Phone testing 10 Dec 2026: fingerprint and face are separate switches. Fingerprint alone
  // asks Android for a strong biometric (fingerprint only on most phones); face allows both.
  // Shown "On" only when it really works on the unlock screen: server on + key on this phone.
  const ready = !!s?.bio_enabled && enrolled;
  const fingerOn = ready && !!s?.finger && !!bio?.strong;
  const faceOn = ready && !!s?.face && !!bio?.available;

  function toggleBio(kind: 'finger' | 'face') {
    const next = { finger: kind === 'finger' ? !fingerOn : fingerOn, face: kind === 'face' ? !faceOn : faceOn };
    const name = kind === 'finger' ? 'Fingerprint' : 'Face';
    const turningOn = next[kind];
    if (!next.finger && !next.face) {
      void guarded(kind, async () => {
        await settings.updateSecurity({ finger: false, face: false });
        await disableBiometric();
        setEnrolled(false);
        showToast(`${name} unlock turned off.`);
      });
    } else if (!turningOn) {
      void guarded(kind, async () => {
        await settings.updateSecurity(next);
        showToast(`${name} unlock turned off.`);
      });
    } else {
      void guarded(kind, async () => {
        await enableBiometric(!!s?.bio_enabled, next);
        await settings.updateSecurity(next);
        setEnrolled(true);
        showToast(`${name} unlock turned on.`);
      }, { needDek: true, reason: `Enter your app password to turn on ${name.toLowerCase()} unlock.` });
    }
  }

  function removePattern() {
    void guarded('pattern', async () => {
      await settings.setPattern(null);
      showToast('Pattern removed.');
    });
  }

  async function openProtected(kind: Exclude<SheetKind, null>, opts: UnlockOptions = {}) {
    try {
      await requestUnlock({ needDek: true, reason: 'Enter your app password to continue.', ...opts });
      setSheet(kind);
    } catch { /* cancelled */ }
  }

  const bioRow = (kind: 'finger' | 'face') => {
    const on = kind === 'finger' ? fingerOn : faceOn;
    const name = kind === 'finger' ? 'Fingerprint' : 'Face';
    const note = kind === 'finger'
      ? (bio?.face ? 'Only your fingerprint. On a few phones with strong face unlock, face works too.' : 'Uses the fingerprint set up on your phone')
      : 'Uses the face set up on your phone. Android also accepts your fingerprint here.';
    const missing = !bio ? 'Checking…'
      : !bio.native ? 'Not available on this device'
      : !bio.available ? 'Not set up on this phone'
      : kind === 'finger' && !bio.strong ? 'No fingerprint set up on this phone'
      : null;
    return (
      <div className="kv">
        <span>{name} unlock<small>{note}</small></span>
        {missing && !on ? <small>{missing}</small> : (
          <button className={'btn sm' + (on ? '' : ' ghost')} onClick={() => toggleBio(kind)} disabled={busy !== null || !bio?.native} aria-pressed={on} aria-label={`${name} unlock`}>
            {busy === kind ? '…' : on ? 'On' : 'Off'}
          </button>
        )}
      </div>
    );
  };

  const showFinger = !bio || !bio.native || bio.fingerprint || (!bio.face && bio.available);
  const showFace = !!bio?.face;

  return (
    <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
      <div className="shead">
        <button className="hbtn" onClick={() => setSub(null)} aria-label="Back">‹</button>
        <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Security and privacy</h2>
      </div>
      <div className="card tint" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 12 }}>
        <b>{unlocked ? 'Hidden entries are visible' : 'Hidden entries are locked'}</b>
        {unlocked && !hasDek && (
          <>
            <p className="muted">Unlocked with pattern: encrypted notes stay hidden until you enter your app password.</p>
            <button className="btn sm ghost" onClick={() => requestUnlock({ needDek: true, reason: 'Enter your app password to show hidden notes.' }).catch(() => {})}>
              Enter password to show hidden notes
            </button>
          </>
        )}
        <button className="btn sm" onClick={() => {
          if (unlocked) { lockNow(!!s?.app_lock); showToast('Locked.'); }
          else requestUnlock({ reason: 'Unlock to show hidden entries.' }).catch(() => {});
        }}>
          {unlocked ? 'Lock now' : 'Unlock'}
        </button>
      </div>
      <div className="card">
        <h3>Unlock methods</h3>
        <div className="kv">
          <span>App password (separate from your login and phone lock)</span>
          <button className="btn sm ghost" onClick={() => openProtected('password')}>Change</button>
        </div>
        <div className="kv">
          <span>Pattern {s?.has_pattern ? 'set' : 'not set'}</span>
          <span className="acts">
            {s?.has_pattern && <button className="btn sm ghost" onClick={removePattern} disabled={busy !== null}>Remove</button>}
            <button className="btn sm ghost" onClick={() => openProtected('pattern')}>{s?.has_pattern ? 'Change pattern' : 'Set pattern'}</button>
          </span>
        </div>
        {showFinger && bioRow('finger')}
        {showFace && bioRow('face')}
        <div className="kv">
          <span>Lock the whole app</span>
          <button className={'btn sm' + (s?.app_lock ? '' : ' ghost')} onClick={toggleAppLock} disabled={busy !== null} aria-pressed={!!s?.app_lock}>
            {busy === 'lock' ? '…' : s?.app_lock ? 'On' : 'Off'}
          </button>
        </div>
        <div className="kv">
          <span>Recovery key</span>
          <button className="btn sm ghost" onClick={() => openProtected('recovery', { needDek: true, reason: 'Enter your app password to create a new recovery key.' })}>Create new key</button>
        </div>
        <p className="muted">Your app password is needed to change any of these or to unhide an entry.</p>
      </div>
      <div className="card">
        <h3>Protection</h3>
        <ul>
          <li>Locks when you leave the app or after 1 minute without use.</li>
          <li>After 3 wrong attempts a delay starts at 30 seconds and doubles (up to 10 minutes).</li>
          <li>Hidden notes and backup files are encrypted on this phone with your own key (AES-256-GCM). The server never sees that key.</li>
          <li>If both the app password and the recovery key are lost, hidden details cannot be recovered.</li>
        </ul>
      </div>
      {unlocked && (
        <>
          <div className="sh"><h3>Hidden entries</h3></div>
          {hiddenTxs.length === 0 ? (
            <div className="none"><p>No hidden entry.</p></div>
          ) : (
            <div className="list">
              {hiddenTxs.map((tx) => (
                <div className="row static" key={tx.id}>
                  <span className="av">{tx.category_icon ?? '🔒'}</span>
                  <span className="mid">
                    <b>{tx.category_name ?? tx.type}</b>
                    <small>{dLabel(tx.date)}{tx.note ? ` · ${tx.note}` : ''}</small>
                  </span>
                  <span className={'amt ' + tx.type}>{fmt(tx.amount_paise)}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {sheet === 'password' && <ChangePasswordSheet onClose={() => setSheet(null)} />}
      {sheet === 'pattern' && <PatternSheet hasPattern={!!s?.has_pattern} onClose={() => setSheet(null)} />}
      {sheet === 'recovery' && <NewRecoveryKeySheet onClose={() => setSheet(null)} />}
    </div>
  );
}

// ─── Change password ───────────────────────────────────────────────────────

function ChangePasswordSheet({ onClose }: { onClose: () => void }) {
  const showToast = useUIStore((s) => s.showToast);
  const [cur, setCur] = useState('');
  const [np, setNp] = useState('');
  const [np2, setNp2] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    if (!cur) { setErr('Enter your current app password.'); return; }
    if (np.length < PASSWORD_MIN) { setErr(`New password must be at least ${PASSWORD_MIN} characters.`); return; }
    if (np !== np2) { setErr('Passwords do not match.'); return; }
    setBusy(true);
    try {
      await requestUnlock({ reason: 'Unlock to change your app password.' });
      const r = await settings.changePassword({ current_password: cur, new_password: np });
      if (r?.unlock_token) useSecurityStore.getState().setUnlock(r.unlock_token, r.expires_in ?? 600);
      await rewrapPassword(np, cur);
      showToast('App password changed.');
      onClose();
    } catch (e2) {
      if (e2 instanceof UnlockCancelled) return;
      setErr(e2 instanceof ApiError && (e2.status === 401 || e2.status === 400) && e2.message !== 'too_many_attempts'
        ? 'Current password is not correct.'
        : describeUnlockError(e2).message);
    } finally { setBusy(false); }
  }

  return (
    <Sheet open onClose={onClose} title="Change app password">
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
        <label className="f" htmlFor="cp-cur"><span>Current app password</span>
          <input id="cp-cur" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} autoFocus />
        </label>
        <label className="f" htmlFor="cp-new"><span>New password (at least {PASSWORD_MIN} characters)</span>
          <input id="cp-new" type="password" autoComplete="new-password" value={np} onChange={(e) => setNp(e.target.value)} />
        </label>
        <label className="f" htmlFor="cp-new2"><span>Repeat new password</span>
          <input id="cp-new2" type="password" autoComplete="new-password" value={np2} onChange={(e) => setNp2(e.target.value)} />
        </label>
        {err && <p className="err" role="alert">{err}</p>}
        <div className="acts">
          <button type="button" className="btn ghost grow" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn grow" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
        </div>
      </form>
    </Sheet>
  );
}

// ─── Set / change pattern ──────────────────────────────────────────────────

function PatternSheet({ hasPattern, onClose }: { hasPattern: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const showToast = useUIStore((s) => s.showToast);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [resetKey, setResetKey] = useState(0);

  async function save(dots: number[]) {
    setErr(''); setBusy(true);
    try {
      await requestUnlock({ reason: 'Unlock to change your pattern.' });
      await settings.setPattern(dots.join(''));
      await qc.invalidateQueries({ queryKey: ['settings'] });
      showToast(hasPattern ? 'Pattern changed.' : 'Pattern set.');
      onClose();
    } catch (e) {
      if (e instanceof UnlockCancelled) return;
      setErr(describeUnlockError(e, 'Pattern').message);
      setResetKey((n) => n + 1);
    } finally { setBusy(false); }
  }

  return (
    <Sheet open onClose={onClose} title={hasPattern ? 'Change pattern' : 'Set pattern'}>
      <p className="muted">Connect at least {PATTERN_MIN} dots. Each dot can be used once.</p>
      <PatternGrid key={resetKey} mode="set" min={PATTERN_MIN} onComplete={save} onCancel={onClose} busy={busy} />
      {err && <p className="err" role="alert">{err}</p>}
    </Sheet>
  );
}

// ─── New recovery key (prepare → show → commit) ────────────────────────────

function NewRecoveryKeySheet({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const showToast = useUIStore((s) => s.showToast);
  const [prep, setPrep] = useState<{ key: string; prepare_id: string } | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function create() {
    setErr(''); setBusy(true);
    try {
      await requestUnlock({ needDek: true, reason: 'Enter your app password to create a new recovery key.' });
      setPrep(await settings.recoveryPrepare());
    } catch (e) {
      if (!(e instanceof UnlockCancelled)) setErr(describeUnlockError(e).message);
    } finally { setBusy(false); }
  }

  async function commit() {
    if (!prep) return;
    setErr(''); setBusy(true);
    try {
      await settings.recoveryCommit(prep.prepare_id);
      await rewrapRecovery(prep.key);
      await qc.invalidateQueries({ queryKey: ['settings'] });
      showToast('New recovery key saved. The old key no longer works.');
      onClose();
    } catch (e) {
      if (!(e instanceof UnlockCancelled)) setErr(describeUnlockError(e).message);
    } finally { setBusy(false); }
  }

  return (
    <Sheet open onClose={() => !busy && onClose()} title="New recovery key">
      {!prep ? (
        <>
          <p className="muted">A new key replaces your current recovery key. Your current key keeps working until you confirm you saved the new one.</p>
          {err && <p className="err" role="alert">{err}</p>}
          <div className="acts">
            <button className="btn ghost grow" onClick={onClose} disabled={busy}>Cancel</button>
            <button className="btn grow" onClick={create} disabled={busy}>{busy ? 'Creating…' : 'Create new key'}</button>
          </div>
        </>
      ) : (
        <>
          <RecoveryKeyReveal value={prep.key} onDone={commit} busy={busy} doneLabel="Use this key"
            note="Write this key down or copy it somewhere safe. It is shown only now." />
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn ghost wide" onClick={onClose} disabled={busy}>Cancel (keep the old key)</button>
        </>
      )}
    </Sheet>
  );
}
