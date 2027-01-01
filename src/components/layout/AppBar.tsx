import { useEffect, useState } from 'react';
import { Shield } from '../ui';
import { useUIStore, hiddenOnScreen } from '../../store';
import { fmt, mLabel, today, mkOf } from '../../lib/format';
import OfflineBanner from './OfflineBanner';
import { slideFor } from '../../pages/Tutorial/slideFor';
import { useSecurityStore, hideHidden, showHidden, IDLE_LOCK_MS } from '../../store/security';
import type { MonthlyPlan } from '../../types';
import { useQuery } from '@tanstack/react-query';
import { billingApi, type BillingStatus } from '../../lib/api';
import { trialDaysLeft } from '../../lib/billing';

interface AppBarProps {
  plan?: MonthlyPlan | null;
  /** Loaded and this month has no plan yet (not while loading). */
  planMissing?: boolean;
  unreadAlerts?: number;
  onBellClick?: () => void;
}

export default function AppBar({ plan, planMissing = false, unreadAlerts = 0, onBellClick }: AppBarProps) {
  const unlocked = useUIStore(hiddenOnScreen);   // something hidden is on screen (13 Dec 2026)
  const lastActivity = useSecurityStore((s) => s.lastActivity);
  const [now, setNow] = useState(() => Date.now());
  const [helpOpen, setHelpOpen] = useState(false);

  // Sprint 9: help on every screen. The tutorial opens on the part about this screen.
  function openTutorialHere() {
    const st = useUIStore.getState();
    setHelpOpen(false);
    st.openTutorial(slideFor(st.tab, st.sub));
  }
  function openHelp() {
    setHelpOpen(false);
    const st = useUIStore.getState();
    if (st.tab !== 'more') st.setTab('more');
    st.setSub('help');
  }

  // Countdown to the 1-minute idle auto-lock (the lock itself is done by useAutoLock).
  useEffect(() => {
    if (!unlocked) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [unlocked]);
  const countdown = Math.ceil((IDLE_LOCK_MS - (now - lastActivity)) / 1000);

  function toggleLock() {
    // Only shows / hides hidden entries; it never locks the whole app.
    if (unlocked) hideHidden();
    else showHidden().catch(() => {});
  }

  const mk = mkOf(today());
  const approvedESVal = plan ? (plan.approved_es_paise ?? plan.estimated_saving_paise) : null;
  // HIS-32/43: approved + pending = formula ES; nothing hidden is in any of them (decision 06 Dec 2026)
  const pendingCount = plan?.pending_count ?? 0;
  const pendingDelta = plan?.pending_delta_paise ?? 0;
  const openApprovals = () => useUIStore.getState().setSub('saving-approvals');
  const isShort = approvedESVal !== null && approvedESVal < 0;
  const hasPlan = !!plan;
  // 13 Dec 2026: the free month's days left; the chip opens the Plans screen
  const { data: billing } = useQuery<BillingStatus>({ queryKey: ['billing'], queryFn: () => billingApi.status(), staleTime: 3600_000 });
  const freeDays = billing?.enforced ? trialDaysLeft(billing) : null;

  return (
    <header className="hdr" style={{ position: 'relative', zIndex: 20 }}>
      <div className="appbar">
        <Shield size={30} />
        <h1>Hisabdoot</h1>

        <button
          className={'hbtn' + (unlocked ? ' on' : '')}
          onClick={toggleLock}
          aria-label={unlocked ? 'Lock hidden entries' : 'Show hidden entries'}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {unlocked ? (
              <path d="M5 11V8a7 7 0 0 1 13.5-2M5 11h14v10H5z"/>
            ) : (
              <>
                <rect x="5" y="11" width="14" height="10" rx="2"/>
                <path d="M8 11V8a4 4 0 0 1 8 0v3"/>
              </>
            )}
          </svg>
          {unlocked && <span style={{ fontVariantNumeric: 'tabular-nums', fontSize: 12, fontWeight: 700 }}>{Math.max(0, countdown)}s</span>}
        </button>

        <button className="hbtn" onClick={() => setHelpOpen((o) => !o)} aria-label="Help and tutorial"
          aria-haspopup="menu" aria-expanded={helpOpen}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9"/>
            <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6"/>
            <path d="M12 17.5h.01"/>
          </svg>
        </button>

        <button
          className="hbtn"
          onClick={onBellClick}
          aria-label={`Alerts${unreadAlerts > 0 ? `, ${unreadAlerts} new` : ''}`}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/>
            <path d="M10 21h4"/>
          </svg>
          {unreadAlerts > 0 && <em>{unreadAlerts > 9 ? '9+' : unreadAlerts}</em>}
        </button>
      </div>

      {helpOpen && (
        <>
          <button type="button" className="helpscrim" aria-label="Close menu" onClick={() => setHelpOpen(false)} />
          <div className="helpmenu" role="menu">
            <button type="button" role="menuitem" onClick={openTutorialHere}>▶ Tutorial</button>
            <button type="button" role="menuitem" onClick={openHelp}>❓ Help and FAQ</button>
          </div>
        </>
      )}

      {freeDays !== null && (
        // 2 Jan 2027: the chip has the card's background, so its text now has the card's ink
        // colour; it had no colour of its own and showed white on white in light mode
        <button className="chip" style={{ margin: '0 16px 4px', alignSelf: 'flex-end', minHeight: 24, padding: '2px 9px', fontSize: 11, color: 'var(--ink)' }}
          onClick={() => { const st = useUIStore.getState(); st.setTab('more'); st.setSub('subscription'); }}
          aria-label={`Free plan, ${freeDays} days left. See plans`}>
          ⭐ Free plan: {freeDays} day{freeDays === 1 ? '' : 's'} left
        </button>
      )}

      {!hasPlan && planMissing && (
        <button className="es" onClick={() => useUIStore.getState().setTab('plan')}
          aria-label={`Set up the ${mLabel(mk)} plan`}>
          <span>
            <small>Estimated saving · {mLabel(mk)}</small>
            <strong className="nyet">Set up {mLabel(mk)} plan</strong>
          </span>
          <span className="chipb pend">Needed to add entries</span>
        </button>
      )}
      {hasPlan && (
        <button className={'es' + (isShort ? ' short' : '')} onClick={openApprovals} aria-label="Open saving approvals">
          <span>
            <small>Estimated saving{isShort ? ' · Shortfall' : ''} · {mLabel(mk)}</small>
            {approvedESVal !== null ? (
              <strong id="esval">{fmt(approvedESVal)}</strong>
            ) : (
              <strong className="nyet">Not set up yet</strong>
            )}
          </span>
          {pendingCount > 0 ? (
            <span className="chipb pend">
              <small>{pendingCount} pending</small>
              <b>{fmt(pendingDelta, true)}</b>
            </span>
          ) : (
            <span className="chipb ok">Up to date</span>
          )}
        </button>
      )}
      <OfflineBanner />
    </header>
  );
}
