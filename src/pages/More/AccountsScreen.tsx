import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { accounts, plans, ApiError } from '../../lib/api';
import { fmt, mLabel, mkOf, today } from '../../lib/format';
import { invalidateMoney } from '../../lib/queryKeys';
import { entryErrorMessage } from '../../lib/entryErrors';
import type { MonthlyPlan } from '../../types';
import { useUIStore } from '../../store';
import type { Account } from '../../types';
import AccountFormSheet from './AccountFormSheet';
import { accountTypeMeta } from '../../lib/accountTypes';

export default function AccountsScreen() {
  const { setSub, showToast } = useUIStore();
  const qc = useQueryClient();
  const mk = mkOf(today());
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

  // Phone testing 07 Dec 2026: the accounts' total can be taken as this month's money in hand.
  // Money in hand is what the accounts held when the month started (this month's entries are
  // counted against the estimates), so that is the figure used.
  const { data: plan } = useQuery<MonthlyPlan | null>({
    queryKey: ['plan', mk],
    queryFn: async () => { try { return await plans.get(mk); } catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e; } },
  });
  const { data: startTotal } = useQuery({
    queryKey: ['money-in-hand', mk],
    queryFn: () => plans.moneyInHand(mk),
    enabled: !!plan && !plan.is_closed,
  });
  const differs = !!plan && !plan.is_closed && startTotal !== undefined && startTotal !== plan.income_paise;
  const useAsMoneyInHand = useMutation({
    mutationFn: async (paise: number) => {
      const updated = await plans.update(mk, { income_paise: paise });
      // The user chose this figure themselves, so its saving change is approved at once.
      const chg = updated.pending_changes.find((c) => c.id === 'm:plan');
      if (chg) await plans.approve(mk, [chg]);
    },
    onSuccess: () => { void invalidateMoney(qc, mk); showToast('Money in hand updated. Estimated saving and forecast now use it.'); },
    onError: (e) => showToast(entryErrorMessage(e, 'Could not update money in hand.')),
  });
  void useAsMoneyInHand;   // its button is turned off for now (08 Dec 2026)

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

        {plan && !plan.is_closed && (
          <div className="card">
            <div className="kv"><span>Money in hand · {mLabel(mk)} plan</span><b>{fmt(plan.income_paise)}</b></div>
            {startTotal !== undefined && (
              <div className="kv"><span>Accounts total on 1 {mLabel(mk)}</span><b>{fmt(startTotal)}</b></div>
            )}
            {/* "Use ₹X as money in hand": turned off for now (08 Dec 2026); remove the comment to bring it back
            {differs && startTotal !== undefined && (
              <button className="btn wide" disabled={useAsMoneyInHand.isPending} onClick={() => useAsMoneyInHand.mutate(startTotal)}>
                {useAsMoneyInHand.isPending ? 'Updating…' : `Use ${fmt(startTotal)} as money in hand`}
              </button>
            )}
            */}
            <p className="note" style={{ margin: 0 }}>
              {differs
                ? 'Money in hand is different from what your accounts held when the month started.'
                : 'Money in hand matches your accounts.'}
            </p>
          </div>
        )}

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
