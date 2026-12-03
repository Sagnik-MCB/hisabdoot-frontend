import { useState } from 'react';
import Sheet from '../../components/ui/Sheet';
import { accounts } from '../../lib/api';
import { accountErrorMessage, setAccountActive } from '../../lib/accountActions';
import { useQueryClient } from '@tanstack/react-query';
import { useUIStore } from '../../store';
import { ACCOUNT_TYPES, accountTypeMeta } from '../../lib/accountTypes';
import { paiseToRupeeStr, rupeeInputToPaise } from '../../lib/calc';
import { invalidateMoney } from '../../lib/queryKeys';
import type { Account, AccountType } from '../../types';

interface AccountFormSheetProps {
  open: boolean;
  onClose: () => void;
  account?: Account;
}

const VALID_RUPEES = /^\s*\d*(\.\d{0,2})?\s*$/;

/**
 * Render with a fresh `key` each time it opens (see AccountsScreen) so the
 * fields always start from the selected account, never from a previous one.
 */
export default function AccountFormSheet({ open, onClose, account }: AccountFormSheetProps) {
  const qc = useQueryClient();
  const { showToast } = useUIStore();
  const [name, setName] = useState(account?.name ?? '');
  const [type, setType] = useState<AccountType>(account ? accountTypeMeta(account.type).value : 'bank');
  const [openingBalance, setOpeningBalance] = useState(
    account ? paiseToRupeeStr(account.opening_paise ?? 0) : '0',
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
    if (openingBalance.trim().startsWith('-')) {
      setError('Opening balance cannot be negative.');
      return;
    }
    if (!VALID_RUPEES.test(openingBalance)) {
      setError('Enter a valid opening balance, e.g. 1500 or 1500.50.');
      return;
    }
    const paise = rupeeInputToPaise(openingBalance || '0');
    setSaving(true);
    try {
      if (isEdit) {
        await accounts.update(account.id, { name: name.trim(), type, opening_paise: paise });
        showToast('Account updated.');
      } else {
        const meta = accountTypeMeta(type);
        await accounts.create({
          name: name.trim(),
          type,
          balance_paise: paise,
          icon: meta.icon,
          color: meta.color,
        });
        showToast('Account created.');
      }
      void invalidateMoney(qc);
      onClose();
    } catch (e: unknown) {
      setError(accountErrorMessage(e, 'Failed to save account.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleArchive(active: boolean) {
    if (!account) return;
    if (!active && !confirm(`Archive "${account.name}"? Its entries stay; it will no longer be offered for new entries.`)) return;
    setError('');
    setSaving(true);
    try {
      await setAccountActive(account.id, active);
      showToast(active ? 'Account restored.' : 'Account archived.');
      void invalidateMoney(qc);
      onClose();
    } catch (e: unknown) {
      setError(accountErrorMessage(e, 'Failed to update account.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={isEdit ? 'Edit account' : 'New account'} noPad>
      <label className="f" htmlFor="afn">Account name<input id="afn" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. SBI Savings" autoFocus /></label>
      <label className="f" htmlFor="aft">Type
        <select id="aft" value={type} onChange={(e) => setType(e.target.value as AccountType)}>
          {ACCOUNT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.icon} {t.label}</option>)}
        </select>
      </label>
      <label className="f" htmlFor="afb">Opening balance (₹)
        <input id="afb" type="number" inputMode="decimal" value={openingBalance} onChange={(e) => setOpeningBalance(e.target.value)} min="0" step="0.01" />
      </label>
      {error && <p className="err" role="alert" style={{ padding: '0 16px' }}>{error}</p>}
      <button className="btn wide" onClick={handleSave} disabled={saving} style={{ margin: '8px 16px 8px' }}>
        {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create account'}
      </button>
      {isEdit && (
        <button className="btn ghost wide" onClick={() => handleArchive(!account.is_active)} disabled={saving} style={{ margin: '0 16px 32px' }}>
          {account.is_active ? 'Archive account' : 'Restore account'}
        </button>
      )}
      {!isEdit && <div style={{ height: 24 }} />}
    </Sheet>
  );
}
