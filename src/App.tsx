import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useUIStore } from './store';
import { plans } from './lib/api';
import { today, mkOf } from './lib/format';
import AppBar from './components/layout/AppBar';
import BottomNav from './components/layout/BottomNav';
import { Sheet, Toast } from './components/ui';
import Home from './pages/Home';
import Entries from './pages/Entries';
import PlanScreen from './pages/Plan';
import { SavingApprovalsScreen } from './pages/Plan/ApprovalsView';
import Reports from './pages/Reports';
import More from './pages/More';
import AddTransactionSheet from './pages/Entries/AddTransactionSheet';
import AuthModal from './pages/Auth/AuthModal';
import LockScreen from './pages/LockScreen';
import Onboarding from './pages/Onboarding';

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

// ─── Query client ──────────────────────────────────────────────────────────

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      refetchOnWindowFocus: true,
    },
  },
});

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
    const data = sheet.data as { defaultType?: 'expense' | 'income' | 'transfer' } | undefined;
    return (
      <AddTransactionSheet
        open
        onClose={closeSheet}
        defaultType={data?.defaultType ?? 'expense'}
      />
    );
  }

  if (sheet.type === 'edit-transaction') {
    const data = sheet.data as { txId: string } | undefined;
    return (
      <AddTransactionSheet
        open
        onClose={closeSheet}
        txId={data?.txId}
      />
    );
  }

  if (sheet.type === 'auth') {
    return (
      <AuthModal
        open
        onClose={closeSheet}
        reason={(sheet.data as { reason?: string })?.reason}
      />
    );
  }

  if (sheet.type === 'whatsapp') {
    return (
      <WhatsAppSheet
        open
        onClose={closeSheet}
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
  const alertCount = plan?.alerts?.length ?? 0;

  // If app is locked, show lock screen
  if (appLocked) {
    return <LockScreen />;
  }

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
        <AppBar plan={plan} unreadAlerts={alertCount} onBellClick={handleBellClick} />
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

// ─── Onboarding wrapper ────────────────────────────────────────────────

function AppWithOnboarding() {
  // For the prototype, show onboarding if ?onboard=1 param is in URL
  const showOnboarding = new URLSearchParams(window.location.search).get('onboard') === '1';

  if (showOnboarding) {
    return (
      <Onboarding
        onComplete={() => {
          const url = new URL(window.location.href);
          url.searchParams.delete('onboard');
          window.history.replaceState({}, '', url.toString());
          window.location.reload();
        }}
      />
    );
  }

  return <AppShell />;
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
      <AppWithOnboarding />
    </QueryClientProvider>
  );
}
