import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { plans as plansApi } from '../../lib/api';
import { mLabel } from '../../lib/format';
import CloseMonthSheet from './CloseMonthSheet';
import type { MonthlyPlan } from '../../types';

/**
 * 13 Dec 2026: the Plan screen shows only this month, and a month can be closed only after it
 * ends, so an ended month had no Close button anywhere. Each ended month that is not closed
 * gets a card here that opens its Close sheet.
 */
export default function UnclosedMonths({ allPlans, currentMk }: { allPlans: MonthlyPlan[]; currentMk: string }) {
  const [openMk, setOpenMk] = useState<string | null>(null);
  const unclosed = allPlans
    .filter((p) => !p.is_closed && p.month_key < currentMk)
    .sort((a, b) => a.month_key.localeCompare(b.month_key));
  if (unclosed.length === 0) return null;
  return (
    <>
      {/* Same side padding as the plan below, with a gap under the top bar. */}
      <div style={{ flexShrink: 0, padding: '14px 16px 0', display: 'flex', flexDirection: 'column', gap: 12 }}>
      {unclosed.map((p) => (
        <div className="card tint" key={p.month_key}>
          <div className="kv">
            <span>
              <b>{mLabel(p.month_key)} is not closed</b>
              <br />
              <small className="muted">Close it to save its month record.</small>
            </span>
            <button className="btn sm" onClick={() => setOpenMk(p.month_key)}>Close {mLabel(p.month_key)}</button>
          </div>
        </div>
      ))}
      </div>
      {openMk && <PastClose mk={openMk} onClose={() => setOpenMk(null)} />}
    </>
  );
}

function PastClose({ mk, onClose }: { mk: string; onClose: () => void }) {
  const q = useQuery({ queryKey: ['plan', mk], queryFn: () => plansApi.get(mk) });
  if (!q.data) return null;
  return <CloseMonthSheet open onClose={onClose} plan={q.data} />;
}
