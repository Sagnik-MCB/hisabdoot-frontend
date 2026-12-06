import type { TabName } from '../../store';

/** Slide ids in order (kept apart from the slide pictures so the ? button stays light). */
export const SLIDE_IDS = ['welcome', 'plan', 'kinds', 'entry', 'limit', 'status', 'saving', 'days', 'hidden', 'reports', 'help'] as const;

const at = (id: string) => Math.max(0, SLIDE_IDS.indexOf(id as typeof SLIDE_IDS[number]));

/** Replaying from a screen opens the part that explains it. */
export function slideFor(tab: TabName, sub: string | null): number {
  const bySub: Record<string, string> = {
    'saving-approvals': 'saving', alerts: 'status', 'pending-days': 'days', reminders: 'days',
    security: 'hidden', backup: 'help', recurring: 'entry', accounts: 'plan', categories: 'entry',
  };
  if (sub && bySub[sub]) return at(bySub[sub]);
  const byTab: Record<TabName, string> = { home: 'welcome', plan: 'plan', entries: 'entry', reports: 'reports', more: 'welcome' };
  return at(byTab[tab]);
}
