import { useEffect, useState } from 'react';
import { Shield } from '../ui';
import { useUIStore } from '../../store';
import { fmt, short, mLabel, today, mkOf } from '../../lib/format';
import type { MonthlyPlan } from '../../types';

interface AppBarProps {
  plan?: MonthlyPlan | null;
  unreadAlerts?: number;
  onBellClick?: () => void;
}

const LOCK_TIMEOUT_SECS = 5 * 60;

export default function AppBar({ plan, unreadAlerts = 0, onBellClick }: AppBarProps) {
  const { unlocked, setUnlocked, setAppLocked } = useUIStore();
  const [countdown, setCountdown] = useState(LOCK_TIMEOUT_SECS);
  const [tickStart, setTickStart] = useState<number | null>(null);

  useEffect(() => {
    if (unlocked) {
      setCountdown(LOCK_TIMEOUT_SECS);
      setTickStart(Date.now());
    } else {
      setTickStart(null);
    }
  }, [unlocked]);

  useEffect(() => {
    if (!unlocked || tickStart === null) return;
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - tickStart) / 1000);
      const remaining = LOCK_TIMEOUT_SECS - elapsed;
      if (remaining <= 0) {
        setUnlocked(false);
        setAppLocked(true);
        clearInterval(interval);
      } else {
        setCountdown(remaining);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [unlocked, tickStart, setUnlocked, setAppLocked]);

  const mk = mkOf(today());
  const approvedESVal = plan ? (plan.approved_es_paise ?? plan.estimated_saving_paise) : null;
  const pendingCount = plan?.pending_changes?.length ?? 0;
  const pendingDelta = plan?.pending_changes.reduce((sum, c) => sum + Number(c.new_value ?? 0), 0) ?? 0;
  const openApprovals = () => useUIStore.getState().setSub('saving-approvals');
  const isShort = approvedESVal !== null && approvedESVal < 0;
  const hasPlan = !!plan;

  return (
    <header className="hdr" style={{ position: 'relative', zIndex: 20 }}>
      <div className="appbar">
        <Shield size={30} />
        <h1>Hisabdoot</h1>

        <button
          className={'hbtn' + (unlocked ? ' on' : '')}
          onClick={() => {
            if (unlocked) { setUnlocked(false); setAppLocked(true); }
            else { setUnlocked(true); setAppLocked(false); }
          }}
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

      {hasPlan && (
        <button className={'es' + (isShort ? ' short' : '')} onClick={openApprovals} aria-label="Open saving approvals">
          <span>
            <small>Estimated saving{isShort ? ' · Shortfall' : ''} · {mLabel(mk)}</small>
            {approvedESVal !== null ? (
              <strong id="esval">{short(approvedESVal)}</strong>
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
    </header>
  );
}
