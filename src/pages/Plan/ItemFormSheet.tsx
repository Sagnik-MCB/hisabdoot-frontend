import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { plans } from '../../lib/api';
import { rupeeInputToPaise, paiseToRupeeStr } from '../../lib/calc';
import { useUIStore } from '../../store';
import { Sheet } from '../../components/ui';
import type { PlanItem } from '../../types';

// ─── Types ───────────────────────────────────────────────────────────────────

type ItemKind = PlanItem['kind'];

interface ItemFormState {
  name: string;
  budgetRupees: string;
  kind: ItemKind;
  dueDay: string;
  isHidden: boolean;
}

function defaultForm(item?: PlanItem): ItemFormState {
  return {
    name: item?.name ?? '',
    budgetRupees: item ? paiseToRupeeStr(item.budget_paise) : '',
    kind: item?.kind ?? 'reserve',
    dueDay: '',
    isHidden: false,
  };
}

// ─── Main sheet ───────────────────────────────────────────────────────────────

interface ItemFormSheetProps {
  open: boolean;
  onClose: () => void;
  monthKey: string;
  existingItem?: PlanItem;
  isMidMonth?: boolean;
}

export default function ItemFormSheet({
  open,
  onClose,
  monthKey,
  existingItem,
  isMidMonth = false,
}: ItemFormSheetProps) {
  const isEdit = !!existingItem;
  const qc = useQueryClient();
  const { showToast } = useUIStore();
  const [form, setForm] = useState<ItemFormState>(() => defaultForm(existingItem));
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(defaultForm(existingItem));
      setSubmitted(false);
    }
  }, [open, existingItem]);

  const setF = <K extends keyof ItemFormState>(key: K, val: ItemFormState[K]) =>
    setForm((f) => ({ ...f, [key]: val }));

  // ── Validation ──
  const nameErr = submitted && !form.name.trim() ? 'Name is required.' : '';
  const budgetPaise = rupeeInputToPaise(form.budgetRupees);
  const budgetErr = submitted && budgetPaise === 0 ? 'Enter a budget amount.' : '';

  // ── Mutations ──
  const addMut = useMutation({
    mutationFn: (data: Parameters<typeof plans.addItem>[1]) =>
      plans.addItem(monthKey, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['plan', monthKey] });
      showToast('Item added');
      onClose();
    },
  });

  const editMut = useMutation({
    mutationFn: (data: Partial<PlanItem>) =>
      plans.updateItem(monthKey, existingItem!.id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['plan', monthKey] });
      showToast('Item updated');
      onClose();
    },
  });

  const handleSave = () => {
    setSubmitted(true);
    if (!form.name.trim() || budgetPaise === 0) return;

    const data = {
      name: form.name.trim(),
      kind: form.kind,
      budget_paise: budgetPaise,
      note: undefined as string | undefined,
    };

    if (isEdit) {
      editMut.mutate(data);
    } else {
      addMut.mutate(data);
    }
  };

  const isBusy = addMut.isPending || editMut.isPending;
  const apiError = addMut.error || editMut.error;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit Item' : 'Add Estimate Item'}
    >
      <div className="px-4 pb-8 flex flex-col gap-5">
        {/* Mid-month note */}
        {!isEdit && isMidMonth && (
          <div className="bg-[var(--amtint)] border border-[var(--amber)] rounded-xl px-4 py-3 text-[13px] text-[var(--ink)] leading-snug">
            Adding a new item mid-month will lower your Estimated Saving. The change will
            appear as a pending approval.
          </div>
        )}

        {/* Name */}
        <div>
          <label className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-1 block">
            Item name
          </label>
          <input
            type="text"
            placeholder="e.g. Groceries, Rent, Netflix…"
            value={form.name}
            onChange={(e) => setF('name', e.target.value)}
            autoFocus
            className={clsx(nameErr && 'border-[var(--neg)]')}
          />
          {nameErr && <p className="text-[12px] text-[var(--neg)] mt-1">{nameErr}</p>}
        </div>

        {/* Budget */}
        <div>
          <label className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-1 block">
            Estimate (₹)
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="0.00"
            value={form.budgetRupees}
            onChange={(e) => setF('budgetRupees', e.target.value)}
            className={clsx('num', budgetErr && 'border-[var(--neg)]')}
          />
          {budgetErr && <p className="text-[12px] text-[var(--neg)] mt-1">{budgetErr}</p>}
        </div>

        {/* Kind */}
        <div>
          <label className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-2 block">
            Type
          </label>
          <div className="flex gap-2">
            {(['daily', 'fixed', 'reserve'] as ItemKind[]).map((k) => (
              <button
                key={k}
                onClick={() => setF('kind', k)}
                className={clsx(
                  'flex-1 py-2.5 rounded-xl text-[13px] font-semibold border capitalize transition-colors',
                  form.kind === k
                    ? 'bg-[var(--brand)] text-white border-[var(--brand)]'
                    : 'bg-[var(--card)] text-[var(--mute)] border-[var(--line)]',
                )}
              >
                {k === 'reserve' ? 'Occasional' : k.charAt(0).toUpperCase() + k.slice(1)}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-[var(--mute)] mt-2 leading-snug">
            {form.kind === 'daily' && 'Budget spreads across each day. Tracks daily limit.'}
            {form.kind === 'fixed' && 'Single fixed payment (e.g. rent, EMI). Due on a specific day.'}
            {form.kind === 'reserve' && 'Occasional spending (e.g. medical, travel). No daily tracking.'}
          </p>
        </div>

        {/* Due day — fixed only */}
        {form.kind === 'fixed' && (
          <div>
            <label className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-1 block">
              Due day of month
            </label>
            <input
              type="number"
              min="1"
              max="31"
              placeholder="e.g. 5"
              value={form.dueDay}
              onChange={(e) => setF('dueDay', e.target.value)}
            />
          </div>
        )}

        {/* Hidden */}
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            className="w-auto mt-0.5"
            checked={form.isHidden}
            onChange={(e) => setF('isHidden', e.target.checked)}
          />
          <span className="text-[13px] text-[var(--mute)] leading-snug">
            Hide this item from the main plan view. It will still count towards your
            estimated saving.
          </span>
        </label>

        {/* API error */}
        {apiError && (
          <p className="text-[13px] text-[var(--neg)]">
            {apiError instanceof Error ? apiError.message : 'Failed to save item.'}
          </p>
        )}

        {/* Save */}
        <button
          onClick={handleSave}
          disabled={isBusy}
          className={clsx(
            'w-full py-3.5 rounded-xl text-[15px] font-semibold transition-all mt-1',
            isBusy
              ? 'bg-[var(--line)] text-[var(--mute)] cursor-not-allowed'
              : 'bg-[var(--brand)] text-white active:scale-[0.98]',
          )}
        >
          {isBusy ? 'Saving…' : isEdit ? 'Update Item' : 'Add Item'}
        </button>
      </div>
    </Sheet>
  );
}
