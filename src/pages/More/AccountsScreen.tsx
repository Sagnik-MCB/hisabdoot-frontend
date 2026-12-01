import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { accounts } from '../../lib/api';
import { fmt, short } from '../../lib/format';
import { useUIStore } from '../../store';
import type { Account } from '../../types';
import AccountFormSheet from './AccountFormSheet';
import Button from '../../components/ui/Button';

const TYPE_ICONS: Record<string, string> = {
  cash: '💵',
  savings: '🏦',
  current: '🏢',
  wallet: '📱',
  credit: '💳',
  investment: '📈',
};

const TYPE_LABELS: Record<string, string> = {
  cash: 'Cash',
  savings: 'Savings account',
  current: 'Current account',
  wallet: 'UPI / Wallet',
  credit: 'Credit card',
  investment: 'Investment',
};

export default function AccountsScreen() {
  const { setSub, showToast } = useUIStore();
  const qc = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editAccount, setEditAccount] = useState<Account | undefined>();

  const { data: accs = [], isLoading } = useQuery<Account[]>({
    queryKey: ['accounts'],
    queryFn: () => accounts.list(),
  });

  const totalBalance = accs.reduce((s, a) => s + a.balance_paise, 0);

  async function handleDelete(acc: Account) {
    if (!confirm(`Delete "${acc.name}"? This cannot be undone.`)) return;
    try {
      await accounts.delete(acc.id);
      qc.invalidateQueries({ queryKey: ['accounts'] });
      showToast(`"${acc.name}" deleted.`);
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Failed to delete.');
    }
  }

  return (
    <>
      <div className="flex-1 overflow-y-auto overscroll-contain pb-6">
        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-4 pb-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSub(null)}
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[var(--page)] transition-colors text-[var(--mute)]"
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M13 4l-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <h1 className="text-[20px] font-bold text-[var(--ink)]">Accounts</h1>
          </div>
          <button
            onClick={() => { setEditAccount(undefined); setFormOpen(true); }}
            className="text-[13px] font-semibold text-[var(--brand)] bg-[var(--tint)] px-3 py-1.5 rounded-lg"
          >
            + Account
          </button>
        </div>

        {/* Total balance card */}
        <div
          className="mx-4 mb-4 rounded-2xl px-5 py-4"
          style={{ background: 'linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%)' }}
        >
          <p className="text-white/70 text-[12px] font-medium uppercase tracking-wide mb-1">
            Total balance
          </p>
          <p className="text-white text-[28px] font-bold num leading-tight">
            {fmt(totalBalance)}
          </p>
          <p className="text-white/60 text-[12px] mt-0.5">
            across {accs.length} account{accs.length !== 1 ? 's' : ''}
          </p>
        </div>

        {/* Loading */}
        {isLoading && (
          <div className="flex justify-center py-6">
            <div className="w-5 h-5 border-2 border-[var(--brand)] border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {/* Account list */}
        {accs.length > 0 && (
          <div className="bg-[var(--card)] border-y border-[var(--line)] divide-y divide-[var(--line)]">
            {accs.map((acc) => (
              <div
                key={acc.id}
                className="flex items-center gap-3 px-4 py-3.5"
              >
                <div className="w-10 h-10 rounded-full bg-[var(--tint)] flex items-center justify-center flex-shrink-0">
                  <span className="text-[20px]">{TYPE_ICONS[acc.type] ?? '🏦'}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[15px] font-medium text-[var(--ink)]">{acc.name}</p>
                  <p className="text-[12px] text-[var(--mute)]">{TYPE_LABELS[acc.type] ?? acc.type}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p
                    className={`text-[15px] font-semibold num ${
                      acc.balance_paise < 0 ? 'text-[var(--neg)]' : 'text-[var(--ink)]'
                    }`}
                  >
                    {short(acc.balance_paise)}
                  </p>
                  <div className="flex gap-2 justify-end mt-0.5">
                    <button
                      onClick={() => { setEditAccount(acc); setFormOpen(true); }}
                      className="text-[11px] text-[var(--brand)]"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(acc)}
                      className="text-[11px] text-[var(--neg)]"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty state */}
        {!isLoading && accs.length === 0 && (
          <div className="mx-4 bg-[var(--card)] border border-[var(--line)] rounded-2xl px-4 py-8 flex flex-col items-center text-center">
            <span className="text-[40px] mb-3">🏦</span>
            <p className="text-[15px] font-semibold text-[var(--ink)] mb-1">No accounts yet</p>
            <p className="text-[13px] text-[var(--mute)] mb-4">
              Add a cash or bank account to get started.
            </p>
            <Button onClick={() => { setEditAccount(undefined); setFormOpen(true); }}>
              + Add account
            </Button>
          </div>
        )}

        {/* Transfer button */}
        {accs.length >= 2 && (
          <div className="px-4 mt-4">
            <button
              onClick={() => useUIStore.getState().setSheet({ type: 'add-transaction', data: { defaultType: 'transfer' } })}
              className="w-full border border-[var(--brand)] text-[var(--brand)] text-[14px] font-medium rounded-xl py-3 hover:bg-[var(--tint)] transition-colors"
            >
              + Transfer between accounts
            </button>
            <p className="text-[11px] text-[var(--mute)] text-center mt-2 px-2">
              Transfers move money between your accounts without affecting income or expense totals.
            </p>
          </div>
        )}
      </div>

      <AccountFormSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        account={editAccount}
      />
    </>
  );
}
