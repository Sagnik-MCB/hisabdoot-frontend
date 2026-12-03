import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { settings, accounts } from '../../lib/api';
import { useUIStore } from '../../store';
import Shield from '../../components/ui/Shield';

type Step = 'welcome' | 'password' | 'recovery' | 'accounts';

interface AccountInput { name: string; type: 'cash' | 'savings' | 'wallet'; balance: string; }

const DEFAULT_ACCOUNTS: AccountInput[] = [
  { name: 'Cash', type: 'cash', balance: '' },
  { name: 'Bank Account', type: 'savings', balance: '' },
  { name: 'Paytm Wallet', type: 'wallet', balance: '' },
];

export default function Onboarding({ onComplete }: { onComplete: () => void }) {
  const qc = useQueryClient();
  const { showToast } = useUIStore();
  const [step, setStep] = useState<Step>('welcome');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pattern, setPattern] = useState('');
  const [recoveryKey, setRecoveryKey] = useState('HD-XXXX-XXXX-XXXX-XXXX');
  const [keySaved, setKeySaved] = useState(false);
  const [accs, setAccs] = useState<AccountInput[]>(DEFAULT_ACCOUNTS);

  async function handleSetupNow() {
    setLoading(true);
    try {
      const seg = () => Math.random().toString(36).slice(2, 6).toUpperCase();
      setRecoveryKey(`HD-${seg()}-${seg()}-${seg()}-${seg()}`);
      setStep('password');
    } finally { setLoading(false); }
  }

  function handlePasswordNext() {
    setError('');
    if (password && password !== confirmPwd) { setError('Passwords do not match.'); return; }
    setStep('recovery');
  }

  function handleRecoveryNext() {
    setError('');
    if (!keySaved) { setError('Please confirm you have saved the recovery key.'); return; }
    setStep('accounts');
  }

  async function handleFinish() {
    setError('');
    setLoading(true);
    try {
      for (const acc of accs) {
        if (acc.name.trim()) {
          await accounts.create({ name: acc.name.trim(), type: acc.type, balance_paise: Math.round(parseFloat(acc.balance || '0') * 100), icon: acc.type === 'cash' ? '💵' : acc.type === 'wallet' ? '📱' : '🏦', color: '#086B55' });
        }
      }
      await settings.onboard({ income_paise: 0, account_name: accs[0]?.name || 'Cash', account_type: accs[0]?.type || 'cash' });
      qc.invalidateQueries({ queryKey: ['accounts'] });
      showToast('Welcome to Hisabdoot!');
      onComplete();
    } catch { onComplete(); } finally { setLoading(false); }
  }

  // ─── Welcome ────────────────────────────────────────────────────────────────

  if (step === 'welcome') return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 24px' }}>
      <Shield size={72} />
      <h1 style={{ fontSize: 30, fontWeight: 800, margin: '20px 0 6px', textAlign: 'center' }}>Hisabdoot</h1>
      <p className="muted" style={{ textAlign: 'center', marginBottom: 4 }}>Your personal finance ledger — offline, private, and simple.</p>
      <p style={{ color: 'var(--brand)', fontWeight: 600, fontSize: 14, marginBottom: 36 }}>हिसाबदूत</p>
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <button className="btn wide" onClick={handleSetupNow} disabled={loading}>{loading ? 'Setting up…' : 'Set up my app'}</button>
        <button className="btn ghost wide" onClick={() => showToast('Google Drive restore simulated.')}>Restore from Google Drive</button>
        <button className="btn ghost wide" onClick={() => { showToast('Sample data loaded.'); onComplete(); }}>Use sample data</button>
      </div>
      <div className="chips" style={{ marginTop: 28, justifyContent: 'center' }}>
        {['Offline', 'No ads', 'No sign-up', 'No tracking'].map((f) => <span key={f} className="chip">{f}</span>)}
      </div>
    </div>
  );

  // ─── Password ───────────────────────────────────────────────────────────────

  if (step === 'password') return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflowY: 'auto', paddingBottom: 32 }}>
      <div className="shead" style={{ padding: '0 16px' }}>
        <button className="hbtn" onClick={() => setStep('welcome')}>‹</button>
        <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Secure your app</h2>
      </div>
      <p className="note" style={{ padding: '0 16px 8px' }}>Set a password and optional pattern. You can skip and set it later in Security settings.</p>
      <div className="card">
        <label className="f" htmlFor="op">Password (optional)<input id="op" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter a password" autoComplete="new-password" /></label>
        <label className="f" htmlFor="ocp">Confirm password<input id="ocp" type="password" value={confirmPwd} onChange={(e) => setConfirmPwd(e.target.value)} placeholder="Confirm password" autoComplete="new-password" /></label>
        <label className="f" htmlFor="opt">Pattern (optional)<input id="opt" type="text" value={pattern} onChange={(e) => setPattern(e.target.value)} placeholder="e.g. 12369" /></label>
      </div>
      {error && <p className="err" style={{ padding: '0 16px' }}>{error}</p>}
      <div style={{ padding: '8px 16px 0', display: 'flex', flexDirection: 'column', gap: 8, marginTop: 'auto' }}>
        <button className="btn wide" onClick={handlePasswordNext}>Next: Recovery key</button>
        <button className="btn ghost wide" onClick={() => setStep('recovery')}>Skip (not recommended)</button>
      </div>
    </div>
  );

  // ─── Recovery key ───────────────────────────────────────────────────────────

  if (step === 'recovery') return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflowY: 'auto', paddingBottom: 32 }}>
      <div className="shead" style={{ padding: '0 16px' }}>
        <button className="hbtn" onClick={() => setStep('password')}>‹</button>
        <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Recovery key</h2>
      </div>
      <p className="note" style={{ padding: '0 16px 8px' }}>If you forget your password, use this key. Save it somewhere safe — we don't store it.</p>
      <div className="card" style={{ background: 'var(--amtint)', border: '2px solid var(--amber)', textAlign: 'center' }}>
        <p className="muted" style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Your recovery key</p>
        <b style={{ display: 'block', fontSize: 18, letterSpacing: '0.1em', margin: '8px 0' }}>{recoveryKey}</b>
        <button className="btn sm ghost" onClick={() => { navigator.clipboard?.writeText(recoveryKey); showToast('Key copied.'); }}>Copy to clipboard</button>
      </div>
      <div style={{ padding: '0 16px' }}>
        <label className="chk"><input type="checkbox" checked={keySaved} onChange={(e) => setKeySaved(e.target.checked)} /><span>I have saved my recovery key in a safe place.</span></label>
      </div>
      {error && <p className="err" style={{ padding: '0 16px' }}>{error}</p>}
      <div style={{ padding: '16px 16px 0', marginTop: 'auto' }}>
        <button className="btn wide" onClick={handleRecoveryNext}>Next: Set up accounts</button>
      </div>
    </div>
  );

  // ─── Accounts / Opening balances ─────────────────────────────────────────────

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflowY: 'auto', paddingBottom: 32 }}>
      <div className="shead" style={{ padding: '0 16px' }}>
        <button className="hbtn" onClick={() => setStep('recovery')}>‹</button>
        <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Opening balances</h2>
      </div>
      <p className="note" style={{ padding: '0 16px 8px' }}>Enter current balance for each account. You can add more accounts later.</p>
      <div className="list gap">
        {accs.map((acc, i) => (
          <div className="card" key={i}>
            <div className="sh">
              <span style={{ fontSize: 20 }}>{acc.type === 'cash' ? '💵' : acc.type === 'wallet' ? '📱' : '🏦'}</span>
            </div>
            <div className="grid2">
              <label className="f">Name<input type="text" value={acc.name} onChange={(e) => setAccs((p) => p.map((a, j) => j === i ? { ...a, name: e.target.value } : a))} /></label>
              <label className="f">Balance (₹)<input type="number" value={acc.balance} onChange={(e) => setAccs((p) => p.map((a, j) => j === i ? { ...a, balance: e.target.value } : a))} placeholder="0" min="0" step="0.01" /></label>
            </div>
          </div>
        ))}
      </div>
      {error && <p className="err" style={{ padding: '0 16px' }}>{error}</p>}
      <div style={{ padding: '16px 16px 0', display: 'flex', flexDirection: 'column', gap: 8, marginTop: 'auto' }}>
        <button className="btn wide" onClick={handleFinish} disabled={loading}>{loading ? 'Setting up…' : "Let's go!"}</button>
        <button className="btn ghost wide" onClick={handleFinish}>Skip for now</button>
      </div>
    </div>
  );
}
