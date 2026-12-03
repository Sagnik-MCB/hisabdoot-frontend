import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Sheet from '../../components/ui/Sheet';
import Button from '../../components/ui/Button';
import { recurring, accounts, categories, plans } from '../../lib/api';
import { useUIStore } from '../../store';
import { today, mkOf } from '../../lib/format';
import type { RecurringEntry, Account, Category, PlanItem } from '../../types';

interface RecurringFormSheetProps {
  open: boolean;
  onClose: () => void;
  entry?: RecurringEntry;
}

const FREQ_OPTS = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

export default function RecurringFormSheet({ open, onClose, entry }: RecurringFormSheetProps) {
  const qc = useQueryClient();
  const { showToast } = useUIStore();
  const mk = mkOf(today());

  const [type, setType] = useState<'expense' | 'income' | 'transfer'>(entry?.type ?? 'expense');
  const [name, setName] = useState(entry?.name ?? '');
  const [amount, setAmount] = useState(entry ? String(entry.amount_paise / 100) : '');
  const [freq, setFreq] = useState<RecurringEntry['frequency']>(entry?.frequency ?? 'monthly');
  const [nextDate, setNextDate] = useState(entry?.next_due_date ?? today());
  const [accountId, setAccountId] = useState<number | ''>(entry?.account_id ?? '');
  const [categoryId, setCategoryId] = useState<number | ''>(entry?.category_id ?? '');
  const [planItemId, setPlanItemId] = useState<number | ''>(entry?.plan_item_id ?? '');
  const [isHidden, setIsHidden] = useState(entry?.is_active === false ? true : false);
  const [isActive, setIsActive] = useState(entry?.is_active ?? true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const { data: accs = [] } = useQuery<Account[]>({
    queryKey: ['accounts'],
    queryFn: () => accounts.list(),
  });

  const { data: cats = [] } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: () => categories.list(),
  });

  const { data: plan } = useQuery({
    queryKey: ['plan', mk],
    queryFn: async () => {
      try {
        return await plans.get(mk);
      } catch {
        return null;
      }
    },
  });

  const planItems: PlanItem[] = plan?.items ?? [];
  const isEdit = !!entry;

  async function handleSave() {
    setError('');
    if (!name.trim()) { setError('Name is required.'); return; }
    const paise = Math.round(parseFloat(amount || '0') * 100);
    if (!paise || paise <= 0) { setError('Enter a valid amount.'); return; }
    if (!accountId) { setError('Select an account.'); return; }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        type,
        amount_paise: paise,
        frequency: freq,
        start_date: nextDate,
        account_id: accountId as number,
        category_id: categoryId || undefined,
        plan_item_id: planItemId || undefined,
        is_active: isActive,
      };
      if (isEdit) {
        await recurring.update(entry.id, payload);
        showToast('Recurring entry updated.');
      } else {
        await recurring.create(payload);
        showToast('Recurring entry created.');
      }
      qc.invalidateQueries({ queryKey: ['recurring'] });
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!isEdit) return;
    if (!confirm('Delete this recurring entry?')) return;
    setDeleting(true);
    try {
      await recurring.delete(entry.id);
      showToast('Recurring entry deleted.');
      qc.invalidateQueries({ queryKey: ['recurring'] });
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to delete.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={isEdit ? 'Edit recurring entry' : 'New recurring entry'} noPad>
      <div className="seg" style={{ margin: '12px 16px 0' }}>
        {(['expense', 'income', 'transfer'] as const).map((t) => (
          <button key={t} className={type === t ? 'on' : ''} onClick={() => setType(t)} style={{ textTransform: 'capitalize' }}>{t}</button>
        ))}
      </div>
      <label className="f" htmlFor="rn">Name<input id="rn" type="text" value={name} onChange={(e) => setName(e.target.value)} autoFocus /></label>
      <div className="grid2" style={{ padding: '0 16px' }}>
        <label className="f" htmlFor="ra">Amount (₹)<input id="ra" type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        <label className="f" htmlFor="rf">Frequency
          <select id="rf" value={freq} onChange={(e) => setFreq(e.target.value as RecurringEntry['frequency'])}>
            {FREQ_OPTS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </select>
        </label>
        <label className="f" htmlFor="rd">Next date<input id="rd" type="date" value={nextDate} onChange={(e) => setNextDate(e.target.value)} /></label>
        <label className="f" htmlFor="rc">Category
          <select id="rc" value={categoryId} onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : '')}>
            <option value="">None</option>
            {cats.filter((c) => c.type === type || type === 'transfer').map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
          </select>
        </label>
      </div>
      <label className="f" htmlFor="rac">Account
        <select id="rac" value={accountId} onChange={(e) => setAccountId(e.target.value ? Number(e.target.value) : '')}>
          <option value="">Select account…</option>
          {accs.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </label>
      {planItems.length > 0 && (
        <label className="f" htmlFor="rp">Estimate item
          <select id="rp" value={planItemId} onChange={(e) => setPlanItemId(e.target.value ? Number(e.target.value) : '')}>
            <option value="">None</option>
            {planItems.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
      )}
      <label className="chk" style={{ padding: '8px 16px' }}>
        <input type="checkbox" checked={isHidden} onChange={(e) => setIsHidden(e.target.checked)} />
        <span>Hidden entry</span>
      </label>
      <label className="chk" style={{ padding: '4px 16px' }}>
        <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
        <span>Active</span>
      </label>
      {error && <p className="err" style={{ padding: '0 16px' }}>{error}</p>}
      <div className="acts" style={{ padding: '8px 16px 32px' }}>
        {isEdit && <button className="btn danger ghost" onClick={handleDelete} disabled={deleting}>{deleting ? 'Deleting…' : 'Delete'}</button>}
        <button className="btn" onClick={handleSave} disabled={saving} style={{ flex: 1 }}>{saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create'}</button>
      </div>
    </Sheet>
  );
}
