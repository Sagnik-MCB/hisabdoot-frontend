import { useState } from 'react';
import Sheet from '../../components/ui/Sheet';
import Button from '../../components/ui/Button';
import { accounts } from '../../lib/api';
import { useQueryClient } from '@tanstack/react-query';
import { useUIStore } from '../../store';
import type { Account } from '../../types';

interface AccountFormSheetProps {
  open: boolean;
  onClose: () => void;
  account?: Account;
}

type AccountType = Account['type'];

const ACCOUNT_TYPES: { value: AccountType; label: string; icon: string }[] = [
  { value: 'cash', label: 'Cash', icon: '💵' },
  { value: 'savings', label: 'Bank (Savings)', icon: '🏦' },
  { value: 'current', label: 'Bank (Current)', icon: '🏢' },
  { value: 'wallet', label: 'UPI / Wallet', icon: '📱' },
  { value: 'credit', label: 'Credit Card', icon: '💳' },
  { value: 'investment', label: 'Investment', icon: '📈' },
];

export default function AccountFormSheet({ open, onClose, account }: AccountFormSheetProps) {
  const qc = useQueryClient();
  const { showToast } = useUIStore();
  const [name, setName] = useState(account?.name ?? '');
  const [type, setType] = useState<AccountType>(account?.type ?? 'savings');
  const [openingBalance, setOpeningBalance] = useState(
    account ? String(account.balance_paise / 100) : '0'
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const isEdit = !!account;

  async function handleSave() {
    setError('');
    if (!name.trim()) {
      setError('Account name is required.');
      return;
    }
    const paise = Math.round(parseFloat(openingBalance || '0') * 100);
    if (isNaN(paise)) {
      setError('Invalid opening balance.');
      return;
    }
    setSaving(true);
    try {
      if (isEdit) {
        await accounts.update(account.id, { name: name.trim(), type, balance_paise: paise });
        showToast('Account updated.');
      } else {
        await accounts.create({
          name: name.trim(),
          type,
          balance_paise: paise,
          icon: ACCOUNT_TYPES.find((t) => t.value === type)?.icon ?? '🏦',
          color: '#086B55',
        });
        showToast('Account created.');
      }
      qc.invalidateQueries({ queryKey: ['accounts'] });
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save account.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={isEdit ? 'Edit account' : 'New account'}>
      <div className="px-4 py-4 flex flex-col gap-4 pb-8">
        {/* Name */}
        <div>
          <label className="block text-[12px] font-medium text-[var(--mute)] mb-1">
            Account name *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. SBI Savings"
            autoFocus
          />
        </div>

        {/* Type */}
        <div>
          <label className="block text-[12px] font-medium text-[var(--mute)] mb-2">
            Account type
          </label>
          <div className="grid grid-cols-2 gap-2">
            {ACCOUNT_TYPES.map((t) => (
              <button
                key={t.value}
                onClick={() => setType(t.value)}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left transition-colors ${
                  type === t.value
                    ? 'border-[var(--brand)] bg-[var(--tint)] text-[var(--brand)]'
                    : 'border-[var(--line)] bg-[var(--card)] text-[var(--ink)]'
                }`}
              >
                <span className="text-[16px]">{t.icon}</span>
                <span className="text-[13px] font-medium">{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Opening balance */}
        <div>
          <label className="block text-[12px] font-medium text-[var(--mute)] mb-1">
            {isEdit ? 'Current balance (₹)' : 'Opening balance (₹)'}
          </label>
          <input
            type="number"
            value={openingBalance}
            onChange={(e) => setOpeningBalance(e.target.value)}
            placeholder="0.00"
            step="0.01"
            min="0"
          />
        </div>

        {error && (
          <p className="text-[13px] text-[var(--neg)]">{error}</p>
        )}

        <Button wide onClick={handleSave} disabled={saving}>
          {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create account'}
        </Button>
      </div>
    </Sheet>
  );
}
