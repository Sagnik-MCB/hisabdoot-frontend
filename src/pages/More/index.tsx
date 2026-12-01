import { useQuery } from '@tanstack/react-query';
import { useUIStore } from '../../store';
import { plans } from '../../lib/api';
import { today, mkOf } from '../../lib/format';
import type { MonthlyPlan } from '../../types';

interface MenuItem {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  badge?: number;
}

const MENU_ITEMS: MenuItem[] = [
  { id: 'accounts', icon: '🏦', title: 'Accounts', subtitle: 'Cash, bank, UPI, card, wallet' },
  { id: 'categories', icon: '🏷️', title: 'Categories', subtitle: 'Names, icons, subcategories' },
  { id: 'recurring', icon: '🔁', title: 'Recurring entries', subtitle: 'Salary, rent, subscriptions' },
  { id: 'contacts', icon: '👥', title: 'Contacts', subtitle: 'Who you share reports with' },
  { id: 'reminders', icon: '⏰', title: 'Day-end alarms', subtitle: '10 or more ringing reminders' },
  { id: 'pending-days', icon: '📅', title: 'Pending days', subtitle: 'Days waiting for confirmation' },
  { id: 'alerts', icon: '✅', title: 'Saving approvals', subtitle: 'Changes waiting for you' },
  { id: 'security', icon: '🔒', title: 'Security and privacy', subtitle: 'Lock, hidden entries, recovery key' },
  { id: 'backup', icon: '☁️', title: 'Backup and restore', subtitle: 'Encrypted backup' },
  { id: 'appearance', icon: '🌓', title: 'Appearance', subtitle: 'Light or dark' },
  { id: 'about', icon: 'ℹ️', title: 'About', subtitle: 'Offline, no ads, no sign-up' },
];

export default function More() {
  const { setSub } = useUIStore();
  const mk = mkOf(today());

  const { data: plan } = useQuery<MonthlyPlan | null>({
    queryKey: ['plan', mk],
    queryFn: async () => {
      try {
        return await plans.get(mk);
      } catch {
        return null;
      }
    },
  });

  const pendingChanges = plan?.pending_changes?.length ?? 0;

  return (
    <div className="flex-1 overflow-y-auto overscroll-contain pb-6">
      <div className="px-4 pt-4 pb-2">
        <h1 className="text-[22px] font-bold text-[var(--ink)]">More</h1>
      </div>

      <div className="bg-[var(--card)] border-y border-[var(--line)] divide-y divide-[var(--line)]">
        {MENU_ITEMS.map((item) => {
          const badge = item.id === 'alerts' ? pendingChanges : item.badge;
          return (
            <button
              key={item.id}
              onClick={() => setSub(item.id)}
              className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-[var(--page)] active:bg-[var(--page)] transition-colors text-left"
            >
              <span className="text-[22px] flex-shrink-0 w-8 text-center leading-none">
                {item.icon}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-[15px] font-medium text-[var(--ink)]">{item.title}</p>
                <p className="text-[12px] text-[var(--mute)]">{item.subtitle}</p>
              </div>
              {badge !== undefined && badge > 0 && (
                <span className="min-w-[20px] h-5 bg-[var(--coral)] text-white text-[11px] font-bold rounded-full flex items-center justify-center px-1 mr-1">
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="flex-shrink-0 text-[var(--mute)]">
                <path
                  d="M6 4l4 4-4 4"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          );
        })}
      </div>
    </div>
  );
}
