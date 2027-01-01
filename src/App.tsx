import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { applyTheme, savedTheme } from './lib/theme';
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { useUIStore } from './store';
import { useAuthStore } from './store/auth';
import { queryClient } from './store/queryClient';
import { isUnlocked, useSecurityStore, requestUnlock } from './store/security';
import { autoBackup } from './lib/drive';
import { plans, settings, auth, billingApi, type SettingsWithSecurity, type BillingStatus } from './lib/api';
import { access } from './lib/billing';
import { today, mkOf } from './lib/format';
import AppBar from './components/layout/AppBar';
import BottomNav from './components/layout/BottomNav';
import DoneForDayBar from './components/layout/DoneForDayBar';
import { Sheet, Toast, Shield } from './components/ui';
import Home from './pages/Home';
const Entries = lazy(() => import('./pages/Entries'));
const PlanScreen = lazy(() => import('./pages/Plan'));
const SavingApprovalsScreen = lazy(() => import('./pages/Plan/ApprovalsView').then((m) => ({ default: m.SavingApprovalsScreen })));
const Reports = lazy(() => import('./pages/Reports'));
import More from './pages/More';
import AddTransactionSheet from './pages/Entries/AddTransactionSheet';
import AuthModal from './pages/Auth/AuthModal';
import RevealPickerSheet from './components/security/RevealPickerSheet';
import LoginScreen from './pages/Auth/LoginScreen';
const RegisterScreen = lazy(() => import('./pages/Auth/RegisterScreen'));
const ForgotPasswordScreen = lazy(() => import('./pages/Auth/ForgotPasswordScreen'));
import LockScreen from './pages/LockScreen';
const Onboarding = lazy(() => import('./pages/Onboarding'));
import { useAutoLock } from './components/security/useAutoLock';
import { useReminderSync } from './components/reminders/useReminderSync';
import { useAutoRestore } from './components/billing/useAutoRestore';
import { useAndroidBack } from './lib/back';
import { persistQueryCache, restoreQueryCache } from './store/persistCache';
import { Preferences } from '@capacitor/preferences';

// HIS-97 (NF-02): Home and the entry sheet are in the first download; the other screens load
// when first opened, so the app starts on a smaller bundle.

// More sub-screens
const AccountsScreen = lazy(() => import('./pages/More/AccountsScreen'));
const CategoriesScreen = lazy(() => import('./pages/More/CategoriesScreen'));
const ContactsScreen = lazy(() => import('./pages/More/ContactsScreen'));
const RemindersScreen = lazy(() => import('./pages/More/RemindersScreen'));
const SecurityScreen = lazy(() => import('./pages/More/SecurityScreen'));
const BackupScreen = lazy(() => import('./pages/More/BackupScreen'));
const AppearanceScreen = lazy(() => import('./pages/More/AppearanceScreen'));
const AboutScreen = lazy(() => import('./pages/More/AboutScreen'));
const PendingDaysScreen = lazy(() => import('./pages/More/PendingDaysScreen'));
const AlertsScreen = lazy(() => import('./pages/More/AlertsScreen'));
const HelpScreen = lazy(() => import('./pages/Help'));
const SubscriptionScreen = lazy(() => import('./pages/Subscription'));
const ItemDetailSheet = lazy(() => import('./pages/Plan/ItemDetailSheet'));
const Tutorial = lazy(() => import('./pages/Tutorial'));
const WhatsAppSheet = lazy(() => import('./pages/Reports/WhatsAppSheet'));

import type { MonthlyPlan } from './types';

// ─── Sub-screen router ────────────────────────────────────────────────────

function SubScreen({ sub }: { sub: string }) {
  switch (sub) {
    case 'saving-approvals': return <SavingApprovalsScreen />;
    case 'accounts': return <AccountsScreen />;
    case 'categories': return <CategoriesScreen />;
    case 'contacts': return <ContactsScreen />;
    case 'reminders': return <RemindersScreen />;
    case 'security': return <SecurityScreen />;
    case 'backup': return <BackupScreen />;
    case 'appearance': return <AppearanceScreen />;
    case 'about': return <AboutScreen />;
    case 'pending-days': return <PendingDaysScreen />;
    case 'alerts': return <AlertsScreen />;
    case 'help': return <HelpScreen />;
    case 'subscription': return <SubscriptionScreen mode="screen" />;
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

  // Home → tap an estimate item: the same item sheet as on Plan
  if (sheet.type === 'item-detail') {
    const data = sheet.data as { itemId?: string } | undefined;
    return <ItemDetailFromHome itemId={data?.itemId} onClose={closeSheet} />;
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

function ItemDetailFromHome({ itemId, onClose }: { itemId?: string; onClose: () => void }) {
  const mk = mkOf(today());
  const { data: plan } = useQuery<MonthlyPlan | null>({
    queryKey: ['plan', mk],
    queryFn: async () => { try { return await plans.get(mk); } catch { return null; } },
  });
  const item = plan?.items.find((i) => i.id === itemId);
  useEffect(() => { if (plan && !item) onClose(); }, [plan, item, onClose]);
  if (!plan || !item) return null;
  return <ItemDetailSheet open onClose={onClose} item={item} plan={plan} />;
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
  useAndroidBack();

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
          <Suspense fallback={<Loading />}>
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
          </Suspense>
        </main>
        {/* 27 Dec 2026: sticky, outside the scrolling area, so no screen is covered */}
        <DoneForDayBar />
        <BottomNav />
      </div>

      <Suspense fallback={null}><GlobalSheet /></Suspense>
      <TutorialReplay />
      <Toast />
    </>
  );
}

/** Sprint 9: the tutorial opened again from ? or More. */
function TutorialReplay() {
  const at = useUIStore((s) => s.tutorialAt);
  const close = useUIStore((s) => s.closeTutorial);
  if (at === null) return null;
  return <Suspense fallback={null}><Tutorial start={at} onDone={close} /></Suspense>;
}

/** Sprint 9: every user goes through the tutorial once, on this phone, before using the app. */
const tutorialKey = (userId: string) => `hd.tutorial.seen.${userId}`;
function useFirstTutorial(): [boolean | null, () => void] {
  const userId = useAuthStore((s) => s.user?.id ?? '');
  const [seen, setSeen] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    void Preferences.get({ key: tutorialKey(userId) })
      .then(({ value }) => { if (live) setSeen(value === '1'); })
      .catch(() => { if (live) setSeen(true); });
    return () => { live = false; };
  }, [userId]);
  const done = () => {
    setSeen(true);
    void Preferences.set({ key: tutorialKey(userId), value: '1' }).catch(() => undefined);
  };
  return [seen, done];
}

function Loading() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: '32px 0' }}>
      <div style={{ width: 24, height: 24, border: '2px solid var(--brand)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
    </div>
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
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [email, setEmail] = useState('');   // carried from Log in to Forgot password
  if (mode === 'login') return <LoginScreen onRegister={() => setMode('register')} onForgot={(e) => { setEmail(e); setMode('forgot'); }} />;
  return (
    <Suspense fallback={<Splash />}>
      {mode === 'register'
        ? <RegisterScreen onLogin={() => setMode('login')} />
        : <ForgotPasswordScreen initialEmail={email} onLogin={() => setMode('login')} />}
    </Suspense>
  );
}

// 13 Dec 2026: during the free month the Plans screen opens once each time the app starts
let welcomeShown = false;

function SignedIn() {
  const appLocked = useUIStore((s) => s.appLocked);
  const billing = useQuery<BillingStatus>({
    queryKey: ['billing'], queryFn: () => billingApi.status(), refetchInterval: 3600_000, retry: 1,
  });
  // 20 Dec 2026: a Play renewal reaches the server without tapping Restore purchase
  const billingUser = useAuthStore((st) => st.user?.id ?? '');
  useAutoRestore(billingUser, billing.data);
  const [welcomeDone, setWelcomeDone] = useState(welcomeShown);
  const setAppLocked = useUIStore((s) => s.setAppLocked);
  const { data: s, error, isLoading, refetch } = useQuery<SettingsWithSecurity>({
    queryKey: ['settings'],
    queryFn: () => settings.get(),
  });
  const [onboarding, setOnboarding] = useState<null | 'new' | 'resume'>(null);
  const lockApplied = useRef(false);
  const [tutorialSeen, tutorialDone] = useFirstTutorial();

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

  // After the free month only the Plans screen is reachable, until a plan is bought.
  const gate = access(billing.data, Date.now(), billing.dataUpdatedAt || Date.now());
  const wasPaywall = useRef(false);
  useEffect(() => {
    // a plan just started: everything that failed with 402 behind the paywall loads again
    if (gate === 'open' && wasPaywall.current) void queryClient.resetQueries();
    wasPaywall.current = gate === 'paywall';
  }, [gate]);
  if (billing.isLoading && !billing.data) return <Splash />;
  if (gate === 'paywall') {
    return (
      <Suspense fallback={<Splash />}>
        <SubscriptionScreen mode="paywall" />
        <Toast />
      </Suspense>
    );
  }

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

  if (!appLocked && !welcomeDone && billing.data?.state === 'trial' && billing.data.enforced) {
    return (
      <Suspense fallback={<Splash />}>
        <SubscriptionScreen mode="welcome" onSkip={() => { welcomeShown = true; setWelcomeDone(true); }} />
      </Suspense>
    );
  }

  if (onboarding) {
    return (
      <>
        <Suspense fallback={<Splash />}>
          <Onboarding resume={onboarding === 'resume'} onComplete={() => { setOnboarding(null); void refetch(); }} />
        </Suspense>
        <Toast />
      </>
    );
  }

  if (!appLocked && tutorialSeen === null) return <Splash />;
  if (!appLocked && tutorialSeen === false) {
    return <Suspense fallback={<Splash />}><Tutorial required onDone={tutorialDone} /></Suspense>;
  }

  return (
    <>
      {appLocked ? <LockScreen /> : <AppShell />}
      <AuthModal />
      {!appLocked && <RevealPickerSheet />}
      {appLocked && <Toast />}
    </>
  );
}

function Gate() {
  const hydrated = useAuthStore((s) => s.hydrated);
  const loggedIn = useAuthStore((s) => !!s.refreshToken);
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const [cacheReady, setCacheReady] = useState(false);
  useEffect(() => { void useAuthStore.getState().hydrate(); }, []);
  // HIS-97: show last time's figures at once (they refresh straight after), and keep them current
  useEffect(() => {
    if (!hydrated) return;
    if (!userId) { setCacheReady(true); return; }
    let stop: (() => void) | null = null;
    void restoreQueryCache(queryClient, userId).finally(() => {
      stop = persistQueryCache(queryClient, userId);
      setCacheReady(true);
    });
    return () => { stop?.(); };
  }, [hydrated, userId]);
  if (!hydrated || !cacheReady) return <Splash />;
  return loggedIn ? <SignedIn /> : <AuthScreens />;
}

// ─── Root ─────────────────────────────────────────────────────────────────

export default function App() {
  // Apply the theme saved on this phone; "Follow phone" also follows later phone changes.
  useEffect(() => {
    applyTheme();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => { if (savedTheme() === 'system') applyTheme('system'); };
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
