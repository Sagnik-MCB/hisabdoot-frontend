import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { settings, transactions } from '../../lib/api';
import { useUIStore } from '../../store';
import { fmt, dLabel } from '../../lib/format';
import type { AppSettings, Transaction } from '../../types';
import Shield from '../../components/ui/Shield';

export default function SecurityScreen() {
  const { setSub, unlocked, setUnlocked, setAppLocked, showToast } = useUIStore();
  const qc = useQueryClient();

  const [changingPwd, setChangingPwd] = useState(false);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdError, setPwdError] = useState('');

  const { data: appSettings } = useQuery<AppSettings>({
    queryKey: ['settings'],
    queryFn: () => settings.get(),
  });

  const { data: hiddenTxs = [] } = useQuery<Transaction[]>({
    queryKey: ['transactions', 'hidden'],
    queryFn: () => transactions.list({ is_hidden: true, limit: 50 }),
    enabled: unlocked,
  });

  async function handleLockToggle() {
    if (unlocked) {
      setUnlocked(false);
      setAppLocked(true);
      showToast('App locked.');
    } else {
      setUnlocked(true);
      setAppLocked(false);
      showToast('App unlocked.');
    }
  }

  async function handleChangePassword() {
    setPwdError('');
    if (!newPwd) { setPwdError('Enter a new password.'); return; }
    if (newPwd !== confirmPwd) { setPwdError('Passwords do not match.'); return; }
    try {
      await settings.changePassword({ current_password: currentPwd, new_password: newPwd });
      showToast('Password changed.');
      setChangingPwd(false);
      setCurrentPwd(''); setNewPwd(''); setConfirmPwd('');
    } catch (e: unknown) {
      setPwdError(e instanceof Error ? e.message : 'Failed to change password.');
    }
  }

  async function handleNewRecoveryKey() {
    try {
      const res = await settings.newRecoveryKey();
      showToast(`New recovery key: ${res.recovery_key}`);
    } catch {
      showToast('Failed to create recovery key.');
    }
  }

  async function handleUpdateSecurity(update: Parameters<typeof settings.updateSecurity>[0]) {
    try {
      await settings.updateSecurity(update);
      qc.invalidateQueries({ queryKey: ['settings'] });
    } catch {
      showToast('Failed to update security settings.');
    }
  }

  const sec = appSettings?.security;

  return (
    <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
      <div className="shead">
        <button className="hbtn" onClick={() => setSub(null)} aria-label="Back">‹</button>
        <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Security and privacy</h2>
      </div>
      <div className="card tint">
        <b>{unlocked ? 'Hidden entries are visible' : 'Hidden entries are locked'}</b>
        <button className="btn sm" onClick={handleLockToggle}>
          {unlocked ? 'Lock now' : 'Unlock to view'}
        </button>
      </div>
      <div className="card">
        <h3>Unlock methods</h3>
        <div className="kv">
          <span>App password (separate from phone lock)</span>
          <button className="btn sm ghost" onClick={() => setChangingPwd(!changingPwd)}>Change</button>
        </div>
        {changingPwd && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
            <input type="password" placeholder="Current password" value={currentPwd} onChange={(e) => setCurrentPwd(e.target.value)} />
            <input type="password" placeholder="New password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} />
            <input type="password" placeholder="Confirm new password" value={confirmPwd} onChange={(e) => setConfirmPwd(e.target.value)} />
            {pwdError && <p className="err">{pwdError}</p>}
            <div className="acts">
              <button className="btn sm ghost" onClick={() => setChangingPwd(false)}>Cancel</button>
              <button className="btn sm" onClick={handleChangePassword}>Change</button>
            </div>
          </div>
        )}
        <div className="kv">
          <span>Pattern {sec?.pattern_set ? 'set' : 'not set'}</span>
          <button className="btn sm ghost">Set pattern</button>
        </div>
        <div className="kv">
          <span>Fingerprint</span>
          <button className="btn sm ghost" onClick={() => showToast('Fingerprint not available in prototype.')}>Off</button>
        </div>
        <div className="kv">
          <span>Face unlock</span>
          <small>Not supported on this phone</small>
        </div>
        <div className="kv">
          <span>Lock the whole app</span>
          <button className={'btn sm' + (sec?.lock_enabled ? '' : ' ghost')} onClick={() => handleUpdateSecurity({ lock_enabled: !sec?.lock_enabled })}>
            {sec?.lock_enabled ? 'On' : 'Off'}
          </button>
        </div>
        <div className="kv">
          <span>Recovery key</span>
          <button className="btn sm ghost" onClick={handleNewRecoveryKey}>Create new key</button>
        </div>
        <p className="muted">Your password is needed to change any of these or to unhide an entry.</p>
      </div>
      <div className="card">
        <h3>Protection</h3>
        <ul>
          <li>Locks on leaving the app, screen off, or 1 minute idle.</li>
          <li>After 3 wrong attempts a delay starts at 30 seconds and doubles.</li>
          <li>Backups are encrypted with your password (AES-256).</li>
          <li>If both password and recovery key are lost, hidden details cannot be recovered.</li>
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
                    <small>{dLabel(tx.date)}</small>
                  </span>
                  <span className={'amt ' + tx.type}>{fmt(tx.amount_paise)}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
