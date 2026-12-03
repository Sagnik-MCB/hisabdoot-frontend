import { useState, useEffect, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { plans } from '../../lib/api';
import { evalExpr, paiseToRupeeStr } from '../../lib/calc';
import { fmt } from '../../lib/format';
import { useUIStore } from '../../store';
import { Sheet, Numpad } from '../../components/ui';
import type { PlanItem } from '../../types';

type ItemKind = PlanItem['kind'];

interface ItemFormState {
  name: string;
  expr: string; // rupee expression for estimate
  kind: ItemKind;
  dueDay: string;
  isHidden: boolean;
}

function defaultForm(item?: PlanItem): ItemFormState {
  return {
    name: item?.name ?? '',
    expr: item ? paiseToRupeeStr(item.budget_paise) : '',
    kind: item?.kind ?? 'reserve',
    dueDay: '',
    isHidden: false,
  };
}

function exprToPaise(expr: string): number {
  if (!expr) return 0;
  const raw = expr.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/');
  const v = evalExpr(raw);
  return isNaN(v) ? 0 : Math.round(Math.abs(v) * 100);
}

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

  const budgetPaise = exprToPaise(form.expr);
  const nameErr = submitted && !form.name.trim() ? 'Name is required.' : '';
  const budgetErr = submitted && budgetPaise === 0 ? 'Enter an estimate amount.' : '';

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
    const data = { name: form.name.trim(), kind: form.kind, budget_paise: budgetPaise };
    if (isEdit) { editMut.mutate(data); } else { addMut.mutate(data); }
  };

  const isBusy = addMut.isPending || editMut.isPending;
  const apiError = addMut.error || editMut.error;

  const nameRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) {
      const t = setTimeout(() => nameRef.current?.focus(), 80);
      return () => clearTimeout(t);
    }
  }, [open]);

  // Keyboard handler for physical keyboard
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!open) return;
      const target = e.target as HTMLElement;
      // Only intercept keys when the name input is NOT focused
      if (target.id === 'ifn') return;
      const key = e.key;
      if (/^[0-9]$/.test(key) || key === '.') {
        setF('expr', form.expr + key);
      } else if (key === '+') {
        setF('expr', form.expr + '+');
      } else if (key === '-') {
        setF('expr', form.expr + '−');
      } else if (key === 'Backspace' && target.tagName !== 'INPUT') {
        setF('expr', form.expr.slice(0, -1));
      } else if (key === 'Enter') {
        handleSave();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, form.expr]);

  return (
    <Sheet open={open} onClose={onClose} title={isEdit ? 'Edit item' : 'Add item'}>
      {/* Name */}
      <label className="f" htmlFor="ifn">
        Name
        <input id="ifn" ref={nameRef} type="text" value={form.name} onChange={(e) => setF('name', e.target.value)} />
      </label>
      {nameErr && <p className="err">{nameErr}</p>}

      {/* Estimate — numpad */}
      <small style={{ color: 'var(--mute)', fontSize: 12 }}>Estimate (₹)</small>
      <Numpad
        expr={form.expr}
        txType="expense"
        onChange={(e) => setF('expr', e)}
        onConfirm={handleSave}
      />
      {budgetErr && <p className="err">{budgetErr}</p>}

      {/* Type + Due day */}
      <label className="f" htmlFor="ift">
        Type
        <select id="ift" value={form.kind} onChange={(e) => setF('kind', e.target.value as ItemKind)}>
          <option value="daily">Daily, spread across days</option>
          <option value="fixed">Fixed, paid once</option>
          <option value="reserve">Occasional</option>
        </select>
      </label>
      {form.kind === 'fixed' && (
        <label className="f" htmlFor="ifdu">
          Due day
          <input id="ifdu" type="number" min="1" max="31" value={form.dueDay} onChange={(e) => setF('dueDay', e.target.value)} />
        </label>
      )}

      {/* Hidden */}
      <label className="chk">
        <input type="checkbox" checked={form.isHidden} onChange={(e) => setF('isHidden', e.target.checked)} />
        <span>Hide this item and its linked expenses</span>
      </label>

      {!isEdit && (
        <p className="muted">
          Adding an item mid-month lowers estimated saving by its estimate, after approval.
        </p>
      )}

      {apiError && (
        <p className="err">
          {apiError instanceof Error ? apiError.message : 'Failed to save item.'}
        </p>
      )}

      <div className="sfoot">
        <button className="btn wide" onClick={handleSave} disabled={isBusy}>
          {isBusy ? 'Saving…' : isEdit ? 'Update item' : 'Save item'}
        </button>
      </div>
    </Sheet>
  );
}
