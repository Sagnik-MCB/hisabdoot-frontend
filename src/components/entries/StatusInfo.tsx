import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { Pill } from '../ui';
import { fmt } from '../../lib/format';
import type { PlanItem } from '../../types';

export default function StatusInfo({ item }: { item: PlanItem }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const budget = item.budget_paise;
  const spent = item.spent_paise;
  const left = budget - spent;
  const forecast = item.forecast_paise;
  const pct = budget > 0 ? (spent / budget * 100).toFixed(2) : '0';
  const reason = item.status === 'Overspend Risk'
    ? `If you keep spending at the predicted rate, you may spend ${fmt(forecast)} this month. That is ${fmt(Math.max(0, forecast - budget))} more than your budget. You have not gone over your budget yet.`
    : item.status === 'Watch' ? `You have used ${pct}% of your budget. You have reached the 75% warning level (${fmt(budget * .75)}).`
    : item.status === 'Critical' ? `You have used ${pct}% of your budget. You have reached the 90% warning level (${fmt(budget * .9)}). Be careful with further spending.`
    : item.status === 'Exceeded' ? `You have spent ${fmt(Math.max(0, -left))} more than your budget.`
    : item.status === 'Completed' ? 'You marked this item as complete.'
    : `You have used ${pct}% of your budget and your predicted spending of ${fmt(forecast)} is within your budget.`;
  return <span className="status-info">
    <Pill status={item.status} />
    <button type="button" className="status-info-button" aria-label={`Why ${item.status} for ${item.name}?`} onClick={() => dialog.current?.showModal()}>ⓘ</button>
    {createPortal(<dialog ref={dialog} className="status-dialog" onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }} onCancel={e => { e.stopPropagation(); }}>
      <h3>{item.name}: {item.status}</h3>
      <p>Monthly budget: <b>{fmt(budget)}</b></p>
      <p>Spent so far: <b>{fmt(spent)}</b></p>
      <p>{left < 0 ? 'Over budget' : 'Total left'}: <b>{fmt(Math.abs(left))}</b></p>
      <p>{reason}</p>
      <button type="button" className="btn" onClick={() => dialog.current?.close()}>Got it</button>
    </dialog>, document.body)}
  </span>;
}
