import type { TabName } from '../../store';

/** Slide ids in order (kept apart from the slide pictures so the ? button stays light). */
export const SLIDE_IDS = ['welcome', 'accounts', 'plan', 'kinds', 'home', 'entry', 'entries', 'limit', 'status', 'saving', 'close', 'days', 'hidden', 'security', 'reports', 'share', 'categories', 'backup', 'plans', 'help'] as const;

const at = (id: string) => Math.max(0, SLIDE_IDS.indexOf(id as typeof SLIDE_IDS[number]));

/** Replaying from a screen opens the part that explains it. */
export function slideFor(tab: TabName, sub: string | null): number {
  const bySub: Record<string, string> = {
    'saving-approvals': 'saving', alerts: 'status', 'pending-days': 'days', reminders: 'days',
    security: 'security', backup: 'backup', appearance: 'backup', accounts: 'accounts',
    categories: 'categories', contacts: 'share', help: 'help', about: 'welcome', subscription: 'plans',
  };
  if (sub && bySub[sub]) return at(bySub[sub]);
  const byTab: Record<TabName, string> = { home: 'home', plan: 'plan', entries: 'entries', reports: 'reports', more: 'accounts' };
  return at(byTab[tab]);
}
