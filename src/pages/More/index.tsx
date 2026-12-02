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
    <div className="flex-1 overflow-y-auto overscroll-contain" style={{ padding: '14px 16px 28px' }}>
      <div className="ph" style={{ marginBottom: 12 }}>
        <h2>More</h2>
      </div>

      <div className="list">
        {MENU_ITEMS.map((item) => {
          const badge = item.id === 'alerts' ? pendingChanges : item.badge;
          return (
            <button
              key={item.id}
              onClick={() => setSub(item.id)}
              className="row"
            >
              <span className="av">{item.icon}</span>
              <span className="mid">
                <b>{item.title}</b>
                <small>{item.subtitle}</small>
              </span>
              {badge !== undefined && badge > 0 && (
                <span style={{
                  minWidth: 20, height: 20, background: 'var(--coral)', color: '#fff',
                  fontSize: 11, fontWeight: 700, borderRadius: 10,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  padding: '0 4px', marginRight: 4,
                }}>
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
              <span className="chev">›</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
