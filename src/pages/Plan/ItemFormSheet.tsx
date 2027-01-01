import { useState, useEffect, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { plans } from '../../lib/api';
import { invalidatePlan } from '../../lib/queryKeys';
import { paiseToRupeeStr } from '../../lib/calc';
import { exprToPaise } from '../../lib/amountExpr';
import { useUIStore } from '../../store';
import { entryErrorMessage } from '../../lib/entryErrors';
import { Sheet, Numpad } from '../../components/ui';
import type { PlanItem } from '../../types';
import { keypadEdit, keySaves } from './itemKeys';
import { isTypingTarget } from '../../lib/dayDone';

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
    dueDay: item?.due ? String(item.due) : '',
    isHidden: !!item?.hidden,
  };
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
  isMidMonth: _isMidMonth = false,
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
  const budgetErr = submitted && budgetPaise <= 0 ? 'The estimate must be above zero.' : '';
  const dueNum = Number(form.dueDay);
  const dueOk = form.kind !== 'fixed' || (Number.isInteger(dueNum) && dueNum >= 1 && dueNum <= 31);
  const dueErr = submitted && !dueOk ? 'Enter the due day (1–31).' : '';

  const addMut = useMutation({
    mutationFn: (data: Parameters<typeof plans.addItem>[1]) =>
      plans.addItem(monthKey, data),
    onSuccess: () => {
      void invalidatePlan(qc, monthKey);
      showToast('Item added');
      onClose();
    },
  });

  const editMut = useMutation({
    mutationFn: (data: Partial<PlanItem>) =>
      plans.updateItem(monthKey, existingItem!.id, data),
    onSuccess: () => {
      void invalidatePlan(qc, monthKey);
      showToast('Item updated');
      onClose();
    },
  });

  const handleSave = () => {
    setSubmitted(true);
    if (!form.name.trim() || budgetPaise <= 0 || !dueOk) return;
    // HIS-29: send the due day of a fixed item and the hidden flag (encrypted by itemBodyEnc)
    const data = { name: form.name.trim(), kind: form.kind, budget_paise: budgetPaise,
                   due: form.kind === 'fixed' ? dueNum : null, hidden: form.isHidden };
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

  // Hardware keyboard: keys go to the Estimate keypad only when no field has focus, so typing
  // in Due day (or Name) never changes the estimate (1 Jan 2027)
  const saveRef = useRef(handleSave);
  useEffect(() => { saveRef.current = handleSave; });
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      const target = e.target as Element | null;
      if (keySaves(target, e.key)) { e.preventDefault(); saveRef.current(); return; }
      if (e.key === '/' && !isTypingTarget(target)) e.preventDefault();
      setForm((f) => {
        const next = keypadEdit(f.expr, target, e.key);
        return next === null ? f : { ...f, expr: next };
      });
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open]);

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
          <input id="ifdu" type="number" min="1" max="31" inputMode="numeric" value={form.dueDay} onChange={(e) => setF('dueDay', e.target.value)} />
        </label>
      )}
      {dueErr && <p className="err">{dueErr}</p>}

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
          {entryErrorMessage(apiError, 'Failed to save item.')}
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
