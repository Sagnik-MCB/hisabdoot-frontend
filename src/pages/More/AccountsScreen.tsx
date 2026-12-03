import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { accounts } from '../../lib/api';
import { fmt } from '../../lib/format';
import { useUIStore } from '../../store';
import type { Account } from '../../types';
import AccountFormSheet from './AccountFormSheet';
import { accountTypeMeta } from '../../lib/accountTypes';

export default function AccountsScreen() {
  const { setSub } = useUIStore();
  const [formOpen, setFormOpen] = useState(false);
  const [editAccount, setEditAccount] = useState<Account | undefined>();
  // New key per open so the form never shows a previous account's values.
  const [formKey, setFormKey] = useState(0);
  const openForm = (acc?: Account) => { setEditAccount(acc); setFormKey((k) => k + 1); setFormOpen(true); };

  const { data: accs = [], isLoading } = useQuery<Account[]>({
    queryKey: ['accounts'],
    queryFn: () => accounts.list(),
  });

  const active = accs.filter((a) => a.is_active);
  const archived = accs.filter((a) => !a.is_active);
  const totalBalance = active.reduce((s, a) => s + a.balance_paise, 0);

  const row = (acc: Account) => {
    const meta = accountTypeMeta(acc.type);
    return (
      <button key={acc.id} className="row" onClick={() => openForm(acc)} style={acc.is_active ? undefined : { opacity: 0.6 }}>
        <span className="av" style={{ background: meta.color, color: '#fff' }}>{meta.icon}</span>
        <span className="mid">
          <b>{acc.name}</b>
          <small>{meta.label}{acc.is_active ? '' : ' · archived'}</small>
        </span>
        <span className={'amt' + (acc.balance_paise < 0 ? ' neg' : '')}>
          {fmt(acc.balance_paise)}
        </span>
      </button>
    );
  };


  return (
    <>
      <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
        {/* Header */}
        <div className="shead">
          <button className="hbtn" onClick={() => setSub(null)} aria-label="Back">‹</button>
          <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Accounts</h2>
          <button className="btn sm" onClick={() => openForm()}>
            + Account
          </button>
        </div>

        {/* Total balance card */}
        <div className="card tint">
          <small>Total across accounts</small>
          <strong className="big">{fmt(totalBalance)}</strong>
        </div>

        {/* Account list */}
        {active.length > 0 && <div className="list">{active.map(row)}</div>}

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
            <button className="btn sm" onClick={() => openForm()}>+ Add account</button>
          </div>
        )}

        {archived.length > 0 && (
          <>
            <div className="sh"><h3>Archived</h3></div>
            <div className="list">{archived.map(row)}</div>
          </>
        )}
      </div>

      <AccountFormSheet
        key={formKey}
        open={formOpen}
        onClose={() => setFormOpen(false)}
        account={editAccount}
      />
    </>
  );
}
