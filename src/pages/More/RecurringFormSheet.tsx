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
    <Sheet open={open} onClose={onClose} title={isEdit ? 'Edit recurring entry' : 'New recurring entry'}>
      <div className="px-4 py-4 flex flex-col gap-4 pb-8">
        {/* Type */}
        <div>
          <label className="block text-[12px] font-medium text-[var(--mute)] mb-2">Type</label>
          <div className="flex gap-1">
            {(['expense', 'income', 'transfer'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setType(t)}
                className={`flex-1 py-2 rounded-xl border text-[12px] font-medium capitalize transition-colors ${
                  type === t
                    ? 'border-[var(--brand)] bg-[var(--tint)] text-[var(--brand)]'
                    : 'border-[var(--line)] text-[var(--mute)]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Name */}
        <div>
          <label className="block text-[12px] font-medium text-[var(--mute)] mb-1">Name *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Monthly salary"
          />
        </div>

        {/* Amount + Frequency grid */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[12px] font-medium text-[var(--mute)] mb-1">Amount (₹) *</label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              min="0"
              step="0.01"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[var(--mute)] mb-1">Frequency</label>
            <select value={freq} onChange={(e) => setFreq(e.target.value as RecurringEntry['frequency'])}>
              {FREQ_OPTS.map((f) => (
                <option key={f.value} value={f.value}>{f.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[var(--mute)] mb-1">Next due date</label>
            <input
              type="date"
              value={nextDate}
              onChange={(e) => setNextDate(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[var(--mute)] mb-1">Category</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : '')}
            >
              <option value="">None</option>
              {cats.filter((c) => c.type === type || type === 'transfer').map((c) => (
                <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Account */}
        <div>
          <label className="block text-[12px] font-medium text-[var(--mute)] mb-1">Account *</label>
          <select
            value={accountId}
            onChange={(e) => setAccountId(e.target.value ? Number(e.target.value) : '')}
          >
            <option value="">Select account…</option>
            {accs.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>

        {/* Estimate item */}
        {planItems.length > 0 && (
          <div>
            <label className="block text-[12px] font-medium text-[var(--mute)] mb-1">Estimate item</label>
            <select
              value={planItemId}
              onChange={(e) => setPlanItemId(e.target.value ? Number(e.target.value) : '')}
            >
              <option value="">None</option>
              {planItems.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        )}

        {/* Toggles */}
        <div className="flex flex-col gap-3">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-[14px] text-[var(--ink)]">Hidden entry</span>
            <div
              onClick={() => setIsHidden(!isHidden)}
              className={`w-11 h-6 rounded-full relative transition-colors ${
                isHidden ? 'bg-[var(--brand)]' : 'bg-[var(--line)]'
              }`}
            >
              <span
                className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                  isHidden ? 'translate-x-5.5' : 'translate-x-0.5'
                }`}
                style={{ transform: isHidden ? 'translateX(22px)' : 'translateX(2px)' }}
              />
            </div>
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-[14px] text-[var(--ink)]">Active</span>
            <div
              onClick={() => setIsActive(!isActive)}
              className={`w-11 h-6 rounded-full relative transition-colors ${
                isActive ? 'bg-[var(--brand)]' : 'bg-[var(--line)]'
              }`}
            >
              <span
                className="absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform"
                style={{ transform: isActive ? 'translateX(22px)' : 'translateX(2px)' }}
              />
            </div>
          </label>
        </div>

        {error && <p className="text-[13px] text-[var(--neg)]">{error}</p>}

        <div className="flex gap-2">
          {isEdit && (
            <Button variant="danger" onClick={handleDelete} disabled={deleting} className="flex-1">
              {deleting ? 'Deleting…' : 'Delete'}
            </Button>
          )}
          <Button
            onClick={handleSave}
            disabled={saving}
            className={isEdit ? 'flex-1' : ''}
            wide={!isEdit}
          >
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create'}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
