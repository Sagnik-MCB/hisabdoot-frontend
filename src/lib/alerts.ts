import { fmt } from './format';
import type { Alert, AlertLevel, NewAlert, PlanItem } from '../types';

/** HIS-38 (ES-03): plain-language text for an item alert. */
export function alertMessage(level: AlertLevel, name: string, amtPaise = 0): string {
  const who = name || 'An item';
  switch (level) {
    case 'Watch': return `${who} has used 75% of its estimate.`;
    case 'Critical': return `${who} has used 90% of its estimate.`;
    case 'Exceeded':
      return amtPaise < 0
        ? `${who} went over its estimate. Pending saving change ${fmt(amtPaise, true)}.`
        : `${who} went over its estimate.`;
    case 'Overspend Risk': return `${who} may go over its estimate by month end.`;
  }
}

export const alertTitle = (a: Pick<Alert, 'level'>): string => a.level;

/** Toast text after a save: "Entry saved · Food: Critical (90% used)". */
export function withAlerts(msg: string, fresh: NewAlert[] | undefined, items: Pick<PlanItem, 'id' | 'name'>[]): string {
  if (!fresh?.length) return msg;
  const short: Record<AlertLevel, string> = {
    'Overspend Risk': 'may go over', Watch: '75% used', Critical: '90% used', Exceeded: 'over estimate',
  };
  const parts = fresh.map((a) => `${items.find((i) => i.id === a.item_id)?.name ?? 'Item'}: ${a.level} (${short[a.level]})`);
  return `${msg} · ${parts.join(' · ')}`;
}
