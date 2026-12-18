import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useUIStore } from '../../store';
import { plans, auth } from '../../lib/api';
import { useAuthStore } from '../../store/auth';
import { Sheet } from '../../components/ui';
import { today, mkOf } from '../../lib/format';
import type { MonthlyPlan } from '../../types';
import { openExternal } from '../../lib/shareNative';
import { PRIVACY_URL, DELETE_ACCOUNT_URL } from '../../lib/links';

interface MenuItem {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  badge?: number;
  /** Opens this page in the phone's browser instead of a screen. */
  url?: string;
}

const MENU_ITEMS: MenuItem[] = [
  { id: 'accounts', icon: '🏦', title: 'Accounts', subtitle: 'Cash, bank, UPI, card, wallet' },
  { id: 'categories', icon: '🏷️', title: 'Categories', subtitle: 'Names, icons, subcategories' },
  { id: 'contacts', icon: '👥', title: 'Contacts', subtitle: 'Who you share reports with' },
  { id: 'reminders', icon: '⏰', title: 'Day-end alarms', subtitle: '10 or more ringing reminders' },
  { id: 'pending-days', icon: '📅', title: 'Pending days', subtitle: 'Days waiting for confirmation' },
  { id: 'alerts', icon: '✅', title: 'Alerts', subtitle: 'Saving changes and other alerts' },
  { id: 'security', icon: '🔒', title: 'Security and privacy', subtitle: 'Lock, hidden entries, recovery key' },
  { id: 'backup', icon: '☁️', title: 'Backup and restore', subtitle: 'Encrypted backup file' },
  { id: 'appearance', icon: '🌓', title: 'Appearance', subtitle: 'Light or dark' },
  { id: 'help', icon: '❓', title: 'Help and FAQ', subtitle: 'How to use the app, how figures are worked out' },
  { id: 'tutorial', icon: '▶️', title: 'Tutorial', subtitle: 'A short visual tour' },
  { id: 'subscription', icon: '⭐', title: 'Subscription', subtitle: 'Free month and plans' },
  { id: 'about', icon: 'ℹ️', title: 'About', subtitle: 'No ads, no tracking' },
  { id: 'privacy', icon: '📄', title: 'Privacy policy', subtitle: 'What we store and why', url: PRIVACY_URL },
];

export default function More() {
  const { setSub, openTutorial } = useUIStore();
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

  const pendingChanges = plan?.pending_count ?? 0;
  const email = useAuthStore((s) => s.user?.email);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function logout() {
    setLoggingOut(true);
    try { await auth.logout(); } finally { setLoggingOut(false); }
  }

  return (
    <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
      <div className="ph">
        <h2>More</h2>
      </div>

      <div className="list">
        {MENU_ITEMS.map((item) => {
          const badge = item.id === 'alerts' ? pendingChanges : item.badge;
          return (
            <button
              key={item.id}
              onClick={() => (item.url ? void openExternal(item.url) : item.id === 'tutorial' ? openTutorial(0) : setSub(item.id))}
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

      <div className="list" style={{ marginTop: 12 }}>
        <button className="row" onClick={() => setConfirmLogout(true)}>
          <span className="av">🚪</span>
          <span className="mid">
            <b className="neg">Log out</b>
            <small>{email ? `Signed in as ${email}` : 'Sign out of this phone'}</small>
          </span>
          <span className="chev">›</span>
        </button>
        <button className="row" onClick={() => void openExternal(DELETE_ACCOUNT_URL)}>
          <span className="av">🗑️</span>
          <span className="mid">
            <b className="neg">Delete account</b>
            <small>How to delete your account and data</small>
          </span>
          <span className="chev">›</span>
        </button>
      </div>

      <Sheet open={confirmLogout} onClose={() => !loggingOut && setConfirmLogout(false)} title="Log out?">
        <p className="muted">You will need your email and password to log in again. Your data stays safe on the server.</p>
        <div className="acts">
          <button className="btn ghost grow" onClick={() => setConfirmLogout(false)} disabled={loggingOut}>Cancel</button>
          <button className="btn grow danger" style={{ background: 'var(--neg)', borderColor: 'var(--neg)', color: '#fff' }} onClick={logout} disabled={loggingOut}>
            {loggingOut ? 'Logging out…' : 'Log out'}
          </button>
        </div>
      </Sheet>
    </div>
  );
}
