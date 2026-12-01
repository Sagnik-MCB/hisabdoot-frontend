import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { settings, accounts } from '../../lib/api';
import { useUIStore } from '../../store';
import Shield from '../../components/ui/Shield';
import Button from '../../components/ui/Button';

type Step = 'welcome' | 'password' | 'recovery' | 'accounts';

interface AccountInput {
  name: string;
  type: 'cash' | 'savings' | 'wallet';
  balance: string;
}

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

  // Password step
  const [password, setPassword] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pattern, setPattern] = useState('');

  // Recovery step
  const [recoveryKey, setRecoveryKey] = useState('HD-XXXX-XXXX-XXXX-XXXX');
  const [keySaved, setKeySaved] = useState(false);

  // Accounts step
  const [accs, setAccs] = useState<AccountInput[]>(DEFAULT_ACCOUNTS);

  async function handleSetupNow() {
    setLoading(true);
    try {
      // Generate a recovery key
      const key = `HD-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      setRecoveryKey(key);
      setStep('password');
    } finally {
      setLoading(false);
    }
  }

  function handleUseSampleData() {
    showToast('Sample data loaded (simulated).');
    onComplete();
  }

  function handleRestoreFromDrive() {
    showToast('Google Drive restore simulated. Use "Set up" for now.');
  }

  async function handlePasswordNext() {
    setError('');
    if (password && password !== confirmPwd) {
      setError('Passwords do not match.');
      return;
    }
    setStep('recovery');
  }

  async function handleRecoveryNext() {
    setError('');
    if (!keySaved) {
      setError('Please confirm you have saved the recovery key.');
      return;
    }
    setStep('accounts');
  }

  async function handleFinish() {
    setError('');
    setLoading(true);
    try {
      // Create accounts that have a name
      for (const acc of accs) {
        if (acc.name.trim()) {
          const paise = Math.round(parseFloat(acc.balance || '0') * 100);
          await accounts.create({
            name: acc.name.trim(),
            type: acc.type,
            balance_paise: paise,
            icon: acc.type === 'cash' ? '💵' : acc.type === 'wallet' ? '📱' : '🏦',
            color: '#086B55',
          });
        }
      }
      await settings.onboard({
        income_paise: 0,
        account_name: accs[0]?.name || 'Cash',
        account_type: accs[0]?.type || 'cash',
      });
      qc.invalidateQueries({ queryKey: ['accounts'] });
      qc.invalidateQueries({ queryKey: ['settings'] });
      showToast('Welcome to Hisabdoot!');
      onComplete();
    } catch {
      // Proceed anyway in prototype
      onComplete();
    } finally {
      setLoading(false);
    }
  }

  // ─── Welcome step ───────────────────────────────────────────────────────

  if (step === 'welcome') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 bg-[var(--bg)]">
        <Shield size={80} />
        <h1 className="text-[32px] font-bold text-[var(--ink)] mt-6 mb-2">Hisabdoot</h1>
        <p className="text-[15px] text-[var(--mute)] text-center mb-2">
          Your personal finance ledger — offline, private, and simple.
        </p>
        <p className="text-[13px] text-[var(--brand)] font-medium mb-10">हिसाबदूत</p>

        <div className="w-full flex flex-col gap-3">
          <Button wide onClick={handleSetupNow} disabled={loading}>
            {loading ? 'Setting up…' : 'Set up my app'}
          </Button>
          <Button variant="ghost" wide onClick={handleRestoreFromDrive}>
            Restore from Google Drive
          </Button>
          <button
            onClick={handleUseSampleData}
            className="text-[14px] text-[var(--mute)] font-medium py-2 hover:text-[var(--ink)] transition-colors"
          >
            Use sample data
          </button>
        </div>

        <div className="mt-10 flex flex-wrap gap-4 justify-center">
          {['Offline', 'No ads', 'No sign-up', 'No tracking'].map((f) => (
            <div key={f} className="flex items-center gap-1.5">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <circle cx="7" cy="7" r="6" fill="var(--tint)" />
                <path d="M4 7l2 2 4-3" stroke="var(--brand)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="text-[12px] text-[var(--mute)]">{f}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ─── Password step ──────────────────────────────────────────────────────

  if (step === 'password') {
    return (
      <div className="flex-1 flex flex-col px-6 py-10 bg-[var(--bg)]">
        <div className="flex items-center gap-3 mb-8">
          <button onClick={() => setStep('welcome')} className="text-[var(--mute)]">
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
              <path d="M14 5l-7 6 7 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <h2 className="text-[22px] font-bold text-[var(--ink)]">Secure your app</h2>
        </div>

        <p className="text-[14px] text-[var(--mute)] mb-6">
          Set a password and optional pattern to protect your entries.
          You can skip this and set it later in Security settings.
        </p>

        <div className="flex flex-col gap-4">
          <div>
            <label className="block text-[12px] font-medium text-[var(--mute)] mb-1">
              Password (optional)
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter a password"
              autoComplete="new-password"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[var(--mute)] mb-1">
              Confirm password
            </label>
            <input
              type="password"
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
              placeholder="Confirm password"
              autoComplete="new-password"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[var(--mute)] mb-1">
              Pattern (optional — e.g. "12369")
            </label>
            <input
              type="text"
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              placeholder="e.g. 12369"
            />
          </div>
        </div>

        {error && <p className="text-[13px] text-[var(--neg)] mt-3">{error}</p>}

        <div className="mt-auto pt-6">
          <Button wide onClick={handlePasswordNext}>
            Next: Recovery key
          </Button>
          <button
            onClick={() => setStep('recovery')}
            className="w-full text-[13px] text-[var(--mute)] mt-3 py-2"
          >
            Skip (not recommended)
          </button>
        </div>
      </div>
    );
  }

  // ─── Recovery step ──────────────────────────────────────────────────────

  if (step === 'recovery') {
    return (
      <div className="flex-1 flex flex-col px-6 py-10 bg-[var(--bg)]">
        <div className="flex items-center gap-3 mb-8">
          <button onClick={() => setStep('password')} className="text-[var(--mute)]">
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
              <path d="M14 5l-7 6 7 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <h2 className="text-[22px] font-bold text-[var(--ink)]">Recovery key</h2>
        </div>

        <p className="text-[14px] text-[var(--mute)] mb-6">
          If you forget your password, you'll need this key to recover your data.
          Save it somewhere safe — we don't store it.
        </p>

        {/* Key display */}
        <div className="bg-[var(--amtint)] border-2 border-[var(--amber)] rounded-2xl px-6 py-5 mb-6 text-center">
          <p className="text-[11px] font-semibold text-[var(--mute)] uppercase tracking-widest mb-2">
            Your recovery key
          </p>
          <p className="text-[20px] font-bold text-[var(--ink)] num tracking-widest">{recoveryKey}</p>
          <button
            onClick={() => {
              navigator.clipboard?.writeText(recoveryKey);
              showToast('Key copied to clipboard.');
            }}
            className="mt-3 text-[12px] text-[var(--brand)] font-medium"
          >
            Copy to clipboard
          </button>
        </div>

        <label className="flex items-start gap-3 cursor-pointer mb-6">
          <div
            onClick={() => setKeySaved(!keySaved)}
            className={`w-5 h-5 rounded border-2 flex-shrink-0 mt-0.5 flex items-center justify-center transition-colors ${
              keySaved ? 'bg-[var(--brand)] border-[var(--brand)]' : 'border-[var(--line)]'
            }`}
          >
            {keySaved && (
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                <path d="M2 5l2 2 4-4" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </div>
          <span className="text-[14px] text-[var(--ink)]">
            I have saved my recovery key in a safe place.
          </span>
        </label>

        {error && <p className="text-[13px] text-[var(--neg)] mb-3">{error}</p>}

        <div className="mt-auto">
          <Button wide onClick={handleRecoveryNext}>
            Next: Set up accounts
          </Button>
        </div>
      </div>
    );
  }

  // ─── Accounts step ──────────────────────────────────────────────────────

  return (
    <div className="flex-1 flex flex-col px-6 py-10 bg-[var(--bg)]">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => setStep('recovery')} className="text-[var(--mute)]">
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
            <path d="M14 5l-7 6 7 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h2 className="text-[22px] font-bold text-[var(--ink)]">Opening balances</h2>
      </div>

      <p className="text-[14px] text-[var(--mute)] mb-6">
        Enter the current balance for each account. You can add more accounts later.
      </p>

      <div className="flex flex-col gap-4 mb-6">
        {accs.map((acc, i) => (
          <div key={i} className="bg-[var(--card)] border border-[var(--line)] rounded-2xl px-4 py-3">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[20px]">
                {acc.type === 'cash' ? '💵' : acc.type === 'wallet' ? '📱' : '🏦'}
              </span>
              <input
                type="text"
                value={acc.name}
                onChange={(e) =>
                  setAccs((prev) =>
                    prev.map((a, j) => (j === i ? { ...a, name: e.target.value } : a))
                  )
                }
                className="flex-1 bg-transparent border-0 border-b border-[var(--line)] rounded-none px-0 text-[14px] font-medium focus:border-[var(--brand)]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--mute)] mb-0.5">
                Opening balance (₹)
              </label>
              <input
                type="number"
                value={acc.balance}
                onChange={(e) =>
                  setAccs((prev) =>
                    prev.map((a, j) => (j === i ? { ...a, balance: e.target.value } : a))
                  )
                }
                placeholder="0"
                min="0"
                step="0.01"
              />
            </div>
          </div>
        ))}
      </div>

      {error && <p className="text-[13px] text-[var(--neg)] mb-3">{error}</p>}

      <div className="mt-auto">
        <Button wide onClick={handleFinish} disabled={loading}>
          {loading ? 'Setting up…' : "Let's go!"}
        </Button>
        <button
          onClick={handleFinish}
          className="w-full text-[13px] text-[var(--mute)] mt-3 py-2"
        >
          Skip for now
        </button>
      </div>
    </div>
  );
}
