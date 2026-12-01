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
    <div className="flex-1 overflow-y-auto overscroll-contain pb-6">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 pt-4 pb-3">
        <button
          onClick={() => setSub(null)}
          className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[var(--page)] transition-colors text-[var(--mute)]"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path d="M13 4l-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h1 className="text-[20px] font-bold text-[var(--ink)]">Security and privacy</h1>
      </div>

      {/* Lock status card */}
      <div
        className="mx-4 mb-4 rounded-2xl px-5 py-4 flex items-center justify-between"
        style={{
          background: unlocked
            ? 'linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%)'
            : 'var(--card)',
          border: unlocked ? 'none' : '1px solid var(--line)',
        }}
      >
        <div className="flex items-center gap-3">
          <Shield size={40} />
          <div>
            <p className={`text-[16px] font-bold ${unlocked ? 'text-white' : 'text-[var(--ink)]'}`}>
              {unlocked ? 'Unlocked' : 'Locked'}
            </p>
            <p className={`text-[12px] ${unlocked ? 'text-white/70' : 'text-[var(--mute)]'}`}>
              {unlocked ? 'Hidden entries are visible' : 'Hidden entries are protected'}
            </p>
          </div>
        </div>
        <button
          onClick={handleLockToggle}
          className={`px-4 py-2 rounded-xl text-[13px] font-semibold transition-colors ${
            unlocked
              ? 'bg-white/20 text-white hover:bg-white/30'
              : 'bg-[var(--brand)] text-white hover:bg-[var(--brand-light)]'
          }`}
        >
          {unlocked ? 'Lock' : 'Unlock'}
        </button>
      </div>

      {/* Unlock methods */}
      <div className="bg-[var(--card)] border-y border-[var(--line)] mb-4">
        <div className="px-4 py-3 border-b border-[var(--line)]">
          <p className="text-[11px] font-semibold text-[var(--mute)] uppercase tracking-wide">
            Unlock methods
          </p>
        </div>

        {/* App password */}
        <div className="px-4 py-3 border-b border-[var(--line)]">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[14px] text-[var(--ink)]">App password</p>
              <p className="text-[12px] text-[var(--mute)]">Set</p>
            </div>
            <button
              onClick={() => setChangingPwd(!changingPwd)}
              className="text-[12px] font-medium text-[var(--brand)]"
            >
              Change
            </button>
          </div>
          {changingPwd && (
            <div className="mt-3 flex flex-col gap-2">
              <input type="password" placeholder="Current password" value={currentPwd} onChange={(e) => setCurrentPwd(e.target.value)} />
              <input type="password" placeholder="New password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} />
              <input type="password" placeholder="Confirm new password" value={confirmPwd} onChange={(e) => setConfirmPwd(e.target.value)} />
              {pwdError && <p className="text-[12px] text-[var(--neg)]">{pwdError}</p>}
              <div className="flex gap-2">
                <button onClick={() => setChangingPwd(false)} className="flex-1 border border-[var(--line)] rounded-xl py-2 text-[13px] text-[var(--mute)]">Cancel</button>
                <button onClick={handleChangePassword} className="flex-1 bg-[var(--brand)] text-white rounded-xl py-2 text-[13px] font-medium">Change</button>
              </div>
            </div>
          )}
        </div>

        {/* Pattern */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--line)]">
          <div>
            <p className="text-[14px] text-[var(--ink)]">Pattern</p>
            <p className="text-[12px] text-[var(--mute)]">
              {sec?.pattern_set ? 'Set' : 'Not set'}
            </p>
          </div>
          <button className="text-[12px] font-medium text-[var(--brand)]">Set pattern</button>
        </div>

        {/* Fingerprint */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--line)]">
          <div>
            <p className="text-[14px] text-[var(--ink)]">Fingerprint</p>
          </div>
          <button
            className={`w-11 h-6 rounded-full relative transition-colors ${false ? 'bg-[var(--brand)]' : 'bg-[var(--line)]'}`}
            onClick={() => showToast('Fingerprint not available in prototype.')}
          >
            <span className="absolute top-0.5 w-5 h-5 bg-white rounded-full shadow" style={{ transform: 'translateX(2px)' }} />
          </button>
        </div>

        {/* Face unlock */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--line)]">
          <div>
            <p className="text-[14px] text-[var(--ink)]">Face unlock</p>
          </div>
          <button
            className="w-11 h-6 rounded-full bg-[var(--line)] relative"
            onClick={() => showToast('Face unlock not available in prototype.')}
          >
            <span className="absolute top-0.5 w-5 h-5 bg-white rounded-full shadow" style={{ transform: 'translateX(2px)' }} />
          </button>
        </div>

        {/* Lock whole app */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--line)]">
          <div>
            <p className="text-[14px] text-[var(--ink)]">Lock whole app</p>
            <p className="text-[12px] text-[var(--mute)]">Require unlock to open app</p>
          </div>
          <button
            onClick={() => handleUpdateSecurity({ lock_enabled: !sec?.lock_enabled })}
            className={`w-11 h-6 rounded-full relative transition-colors ${
              sec?.lock_enabled ? 'bg-[var(--brand)]' : 'bg-[var(--line)]'
            }`}
          >
            <span
              className="absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform"
              style={{ transform: sec?.lock_enabled ? 'translateX(22px)' : 'translateX(2px)' }}
            />
          </button>
        </div>

        {/* Recovery key */}
        <div className="flex items-center justify-between px-4 py-3">
          <div>
            <p className="text-[14px] text-[var(--ink)]">Recovery key</p>
            <p className="text-[12px] text-[var(--mute)]">
              {sec?.recovery_key_set ? 'Key is set' : 'Not set'}
            </p>
          </div>
          <button onClick={handleNewRecoveryKey} className="text-[12px] font-medium text-[var(--brand)]">
            Create new key
          </button>
        </div>
      </div>

      {/* Protection bullets */}
      <div className="mx-4 mb-4 bg-[var(--tint)] border border-[var(--brand)] rounded-xl px-4 py-3">
        <p className="text-[12px] font-semibold text-[var(--brand)] mb-2">What's protected</p>
        {[
          'Transactions marked as hidden',
          'Your app password and pattern',
          'Recovery key',
          'Backup file encryption',
        ].map((item) => (
          <div key={item} className="flex items-start gap-2 mb-1">
            <span className="text-[var(--brand)] mt-0.5">•</span>
            <span className="text-[12px] text-[var(--ink)]">{item}</span>
          </div>
        ))}
      </div>

      {/* Hidden entries (shown when unlocked) */}
      {unlocked && (
        <div>
          <p className="px-4 pb-2 text-[11px] font-semibold text-[var(--mute)] uppercase tracking-wide">
            Hidden transactions ({hiddenTxs.length})
          </p>
          {hiddenTxs.length === 0 && (
            <div className="mx-4 bg-[var(--card)] border border-[var(--line)] rounded-xl px-4 py-4 text-center text-[13px] text-[var(--mute)]">
              No hidden transactions.
            </div>
          )}
          {hiddenTxs.length > 0 && (
            <div className="bg-[var(--card)] border-y border-[var(--line)] divide-y divide-[var(--line)]">
              {hiddenTxs.map((tx) => (
                <div key={tx.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="text-[20px]">{tx.category_icon ?? '🔒'}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-medium text-[var(--ink)]">
                      {tx.category_name ?? tx.type}
                    </p>
                    <p className="text-[11px] text-[var(--mute)]">{dLabel(tx.date)}</p>
                  </div>
                  <p
                    className={`text-[14px] font-semibold num ${
                      tx.type === 'income' ? 'text-[var(--pos)]' : 'text-[var(--neg)]'
                    }`}
                  >
                    {fmt(tx.amount_paise)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
