import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useUIStore } from './store';
import { useAuthStore } from './store/auth';
import { queryClient } from './store/queryClient';
import { isUnlocked, useSecurityStore, requestUnlock } from './store/security';
import { autoBackup } from './lib/drive';
import { plans, settings, auth, type SettingsWithSecurity } from './lib/api';
import { today, mkOf } from './lib/format';
import AppBar from './components/layout/AppBar';
import BottomNav from './components/layout/BottomNav';
import { Sheet, Toast, Shield } from './components/ui';
import Home from './pages/Home';
import Entries from './pages/Entries';
import PlanScreen from './pages/Plan';
import { SavingApprovalsScreen } from './pages/Plan/ApprovalsView';
import Reports from './pages/Reports';
import More from './pages/More';
import AddTransactionSheet from './pages/Entries/AddTransactionSheet';
import AuthModal from './pages/Auth/AuthModal';
import LoginScreen from './pages/Auth/LoginScreen';
import RegisterScreen from './pages/Auth/RegisterScreen';
import LockScreen from './pages/LockScreen';
import Onboarding from './pages/Onboarding';
import { useAutoLock } from './components/security/useAutoLock';
import { useReminderSync } from './components/reminders/useReminderSync';

// More sub-screens
import AccountsScreen from './pages/More/AccountsScreen';
import CategoriesScreen from './pages/More/CategoriesScreen';
import RecurringScreen from './pages/More/RecurringScreen';
import ContactsScreen from './pages/More/ContactsScreen';
import RemindersScreen from './pages/More/RemindersScreen';
import SecurityScreen from './pages/More/SecurityScreen';
import BackupScreen from './pages/More/BackupScreen';
import AppearanceScreen from './pages/More/AppearanceScreen';
import AboutScreen from './pages/More/AboutScreen';
import PendingDaysScreen from './pages/More/PendingDaysScreen';
import AlertsScreen from './pages/More/AlertsScreen';
import WhatsAppSheet from './pages/Reports/WhatsAppSheet';

import type { MonthlyPlan } from './types';

// ─── Sub-screen router ────────────────────────────────────────────────────

function SubScreen({ sub }: { sub: string }) {
  switch (sub) {
    case 'saving-approvals': return <SavingApprovalsScreen />;
    case 'accounts': return <AccountsScreen />;
    case 'categories': return <CategoriesScreen />;
    case 'recurring': return <RecurringScreen />;
    case 'contacts': return <ContactsScreen />;
    case 'reminders': return <RemindersScreen />;
    case 'security': return <SecurityScreen />;
    case 'backup': return <BackupScreen />;
    case 'appearance': return <AppearanceScreen />;
    case 'about': return <AboutScreen />;
    case 'pending-days': return <PendingDaysScreen />;
    case 'alerts': return <AlertsScreen />;
    default: return <More />;
  }
}

// ─── Global sheet renderer ─────────────────────────────────────────────

function GlobalSheet() {
  const { sheet, closeSheet } = useUIStore();

  if (!sheet) return null;

  if (sheet.type === 'add-transaction') {
    const data = sheet.data as { defaultType?: 'expense' | 'income' | 'transfer'; defaultDate?: string } | undefined;
    return (
      <AddTransactionSheet
        open
        onClose={closeSheet}
        defaultType={data?.defaultType ?? 'expense'}
        defaultDate={data?.defaultDate}
      />
    );
  }

  if (sheet.type === 'edit-transaction') {
    const data = sheet.data as { txId: string } | undefined;
    return (
      <AddTransactionSheet
        key={data?.txId}
        open
        onClose={closeSheet}
        txId={data?.txId}
      />
    );
  }

  if (sheet.type === 'whatsapp') {
    const data = sheet.data as { contactId?: string } | undefined;
    return (
      <WhatsAppSheet
        open
        onClose={closeSheet}
        contactId={data?.contactId}
      />
    );
  }

  // Fallback
  return (
    <Sheet open={!!sheet} onClose={closeSheet} title="Details">
      <div style={{ padding: '24px 16px' }}>
        <p className="muted" style={{ textAlign: 'center' }}>{sheet.type}</p>
      </div>
    </Sheet>
  );
}

// ─── Dev debug hook — expose store for Playwright capture ─────────────────
if (typeof window !== 'undefined' && import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).__uiStore = () => useUIStore.getState();
}

// ─── App shell ────────────────────────────────────────────────────────────

function AppShell() {
  const { tab, sub, appLocked, setSub, setTab } = useUIStore();
  const mk = mkOf(today());

  // HIS-42: daily encrypted Google Drive backup once the data key is unlocked
  const dek = useSecurityStore((s) => s.dek);
  useEffect(() => { if (dek && !appLocked) void autoBackup(dek); }, [dek, appLocked]);

  // Sprint 6: keep the phone's day-end reminders in step with the server
  useReminderSync(!appLocked);

  const planQuery = useQuery<MonthlyPlan | null>({
    queryKey: ['plan', mk],
    queryFn: async () => {
      try {
        return await plans.get(mk);
      } catch {
        return null;
      }
    },
    enabled: !appLocked,
  });

  const plan = planQuery.data ?? null;
  const alertCount = plan?.alerts?.filter((a) => !a.read).length ?? 0;   // HIS-38: unread only

  // Show sub-screen (from More tab only for now)
  const isSubScreen = sub !== null;

  function handleBellClick() {
    if (tab === 'more') {
      setSub('alerts');
    } else {
      setTab('more');
      setSub('alerts');
    }
  }

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <AppBar plan={plan} planMissing={planQuery.isSuccess && planQuery.data === null} unreadAlerts={alertCount} onBellClick={handleBellClick} />
        <HiddenNotesBanner />
        <main style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          {/* Sub-screens overlay the main tab content */}
          {isSubScreen ? (
            <SubScreen sub={sub} />
          ) : (
            <>
              {tab === 'home' && <Home />}
              {tab === 'entries' && <Entries />}
              {tab === 'plan' && <PlanScreen />}
              {tab === 'reports' && <Reports />}
              {tab === 'more' && <More />}
            </>
          )}
        </main>
        <BottomNav />
      </div>

      <GlobalSheet />
      <Toast />
    </>
  );
}

// ─── Gate: login → onboarding → app lock → app ────────────────────────────

function Splash({ text }: { text?: string }) {
  return (
    <div className="lockscreen" style={{ flex: 1, minHeight: '100%' }}>
      <Shield size={96} />
      {text && <p className="muted">{text}</p>}
    </div>
  );
}

function AuthScreens() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  return mode === 'login'
    ? <LoginScreen onRegister={() => setMode('register')} />
    : <RegisterScreen onLogin={() => setMode('login')} />;
}

function SignedIn() {
  const appLocked = useUIStore((s) => s.appLocked);
  const setAppLocked = useUIStore((s) => s.setAppLocked);
  const { data: s, error, isLoading, refetch } = useQuery<SettingsWithSecurity>({
    queryKey: ['settings'],
    queryFn: () => settings.get(),
  });
  const [onboarding, setOnboarding] = useState<null | 'new' | 'resume'>(null);
  const lockApplied = useRef(false);

  // Onboarding starts automatically and stays mounted until it completes
  // (settings.onboarded flips to true half-way, after the app password is saved).
  const needOnboarding = !s ? null : s.onboarded === false ? 'new' : s.has_recovery === false ? 'resume' : null;
  if (needOnboarding && !onboarding) setOnboarding(needOnboarding);

  // App lock on at launch → start locked.
  useEffect(() => {
    if (!s || lockApplied.current) return;
    lockApplied.current = true;
    if (s.onboarded && s.app_lock && !isUnlocked()) setAppLocked(true);
  }, [s, setAppLocked]);

  useAutoLock(!!s?.app_lock && !onboarding);

  if (isLoading) return <Splash />;
  if (error || !s) {
    return (
      <div className="lockscreen" style={{ flex: 1, minHeight: '100%' }}>
        <Shield size={80} />
        <h2>Could not load your data</h2>
        <p className="muted">{(error as { status?: number })?.status === 0 ? 'You are offline. Connect to the internet and try again.' : 'Please try again.'}</p>
        <button className="btn wide" onClick={() => refetch()}>Try again</button>
        <button className="link" onClick={() => void auth.logout()}>Log out</button>
      </div>
    );
  }

  if (onboarding) {
    return (
      <>
        <Onboarding resume={onboarding === 'resume'} onComplete={() => { setOnboarding(null); void refetch(); }} />
        <Toast />
      </>
    );
  }

  return (
    <>
      {appLocked ? <LockScreen /> : <AppShell />}
      <AuthModal />
      {appLocked && <Toast />}
    </>
  );
}

function Gate() {
  const hydrated = useAuthStore((s) => s.hydrated);
  const loggedIn = useAuthStore((s) => !!s.refreshToken);
  useEffect(() => { void useAuthStore.getState().hydrate(); }, []);
  if (!hydrated) return <Splash />;
  return loggedIn ? <SignedIn /> : <AuthScreens />;
}

// ─── Root ─────────────────────────────────────────────────────────────────

export default function App() {
  // Apply theme from system preference on mount
  useEffect(() => {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light');

    // Listen for changes
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => {
      // Only update if theme is 'system'
      document.documentElement.setAttribute('data-theme', e.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <Gate />
    </QueryClientProvider>
  );
}

/** After a pattern unlock, encrypted notes show "Hidden": offer the password (HIS-18). */
function HiddenNotesBanner() {
  const show = useSecurityStore((s) => s.lockedSeen && !!s.unlockToken && !s.dek);
  if (!show) return null;
  return (
    <div className="banner" role="status" style={{ margin: '8px 16px 0' }}>
      <span>Some hidden notes are encrypted.</span>
      <button className="btn sm ghost" onClick={() => requestUnlock({ needDek: true, reason: 'Enter your app password to show hidden notes.' }).catch(() => {})}>
        Enter password to show hidden notes
      </button>
    </div>
  );
}
