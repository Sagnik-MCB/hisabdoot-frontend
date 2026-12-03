import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { accounts } from '../../lib/api';
import { fmt } from '../../lib/format';
import { useUIStore } from '../../store';
import type { Account } from '../../types';
import AccountFormSheet from './AccountFormSheet';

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
      <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
        {/* Header */}
        <div className="shead">
          <button className="hbtn" onClick={() => setSub(null)} aria-label="Back">‹</button>
          <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Accounts</h2>
          <button className="btn sm" onClick={() => { setEditAccount(undefined); setFormOpen(true); }}>
            + Account
          </button>
        </div>

        {/* Total balance card */}
        <div className="card tint">
          <small>Total across accounts</small>
          <strong className="big">{fmt(totalBalance)}</strong>
        </div>

        {/* Account list */}
        {accs.length > 0 && (
          <div className="list">
            {accs.map((acc) => (
              <button
                key={acc.id}
                className="row"
                onClick={() => { setEditAccount(acc); setFormOpen(true); }}
              >
                <span className="av">{TYPE_ICONS[acc.type] ?? '🏦'}</span>
                <span className="mid">
                  <b>{acc.name}</b>
                  <small>{TYPE_LABELS[acc.type] ?? acc.type}</small>
                </span>
                <span className={'amt' + (acc.balance_paise < 0 ? ' neg' : '')}>
                  {fmt(acc.balance_paise)}
                </span>
              </button>
            ))}
          </div>
        )}

        <button
          className="btn ghost wide"
          onClick={() => useUIStore.getState().setSheet({ type: 'add-transaction', data: { defaultType: 'transfer' } })}
        >
          ⇄ Transfer between accounts
        </button>

        <p className="note">A transfer moves money between accounts. It counts as neither income nor expense and does not change estimated saving.</p>

        {/* Empty state */}
        {!isLoading && accs.length === 0 && (
          <div className="none">
            <p>No accounts yet. Add a cash or bank account to get started.</p>
            <button className="btn sm" onClick={() => { setEditAccount(undefined); setFormOpen(true); }}>+ Add account</button>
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
