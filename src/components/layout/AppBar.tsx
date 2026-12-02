import { useEffect, useState } from 'react';
import { Shield } from '../ui';
import { useUIStore } from '../../store';
import { short } from '../../lib/format';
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

  const approvedES = plan?.approved_es_paise ?? null;
  const pendingCount = plan?.pending_changes?.length ?? 0;
  const totalBudget = plan?.total_budget_paise ?? 0;
  const totalSpent = plan?.total_spent_paise ?? 0;
  const isShort = totalSpent > totalBudget;
  const hasPlan = !!plan;

  // Lock button styles
  const lockStyle: React.CSSProperties = {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    minWidth: 42,
    height: 42,
    justifyContent: 'center',
    border: 0,
    borderRadius: 14,
    background: unlocked ? '#F4B740' : 'rgba(255,255,255,.12)',
    color: unlocked ? '#18232B' : '#fff',
    padding: '0 9px',
    fontSize: 12,
    fontWeight: 700,
    cursor: 'pointer',
  };

  const bellStyle: React.CSSProperties = {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    minWidth: 42,
    height: 42,
    justifyContent: 'center',
    border: 0,
    borderRadius: 14,
    background: 'rgba(255,255,255,.12)',
    color: '#fff',
    padding: '0 9px',
    cursor: 'pointer',
  };

  return (
    <header
      style={{
        background: 'linear-gradient(150deg,#08765D,#086B55 55%,#064F40)',
        color: '#fff',
        padding: '10px 16px 14px',
        borderRadius: '0 0 24px 24px',
        flexShrink: 0,
        position: 'relative',
        zIndex: 20,
      }}
    >
      {/* App bar row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: hasPlan ? 10 : 0 }}>
        <Shield size={30} />
        <h1 style={{ flex: 1, fontSize: 19, fontWeight: 700, letterSpacing: '-0.01em', margin: 0, color: '#fff' }}>
          Hisabdoot
        </h1>

        {/* Lock button */}
        <button
          style={lockStyle}
          onClick={() => {
            if (unlocked) { setUnlocked(false); setAppLocked(true); }
            else { setUnlocked(true); setAppLocked(false); }
          }}
          aria-label={unlocked ? 'Lock hidden entries' : 'Show hidden entries'}
        >
          {unlocked ? (
            <>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <rect x="2" y="6" width="10" height="7" rx="1.5" fill="currentColor" />
                <path d="M4.5 6V4.5a2.5 2.5 0 0 1 5 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none" />
              </svg>
              <span style={{ fontVariantNumeric: 'tabular-nums' }}>{Math.max(0, countdown)}s</span>
            </>
          ) : (
            <>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <rect x="2" y="6" width="10" height="7" rx="1.5" fill="currentColor" />
                <path d="M4.5 6V4.5a2.5 2.5 0 0 1 5 0V6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none" />
              </svg>
            </>
          )}
        </button>

        {/* Bell button */}
        <button
          style={bellStyle}
          onClick={onBellClick}
          aria-label={`Alerts${unreadAlerts > 0 ? `, ${unreadAlerts} new` : ''}`}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <path d="M9 2a5.5 5.5 0 0 1 5.5 5.5v2.75l1.25 2H2.25l1.25-2V7.5A5.5 5.5 0 0 1 9 2Z" fill="white" />
            <path d="M7 14.5a2 2 0 0 0 4 0" stroke="white" strokeWidth="1.5" strokeLinecap="round" fill="none" />
          </svg>
          {unreadAlerts > 0 && (
            <em style={{
              position: 'absolute', top: -3, right: -3,
              minWidth: 18, height: 18, borderRadius: 9,
              background: '#E45D50', color: '#18232B',
              font: '700 11px/18px Inter,sans-serif',
              fontStyle: 'normal', padding: '0 4px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              {unreadAlerts > 9 ? '9+' : unreadAlerts}
            </em>
          )}
        </button>
      </div>

      {/* Estimated saving banner */}
      {hasPlan && (
        <button
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            gap: 10, width: '100%', textAlign: 'left',
            border: 0, borderRadius: 18,
            background: 'var(--esbg)', color: 'var(--ink)',
            padding: '10px 14px', cursor: 'pointer',
          }}
          onClick={() => {}}
        >
          <span style={{ display: 'flex', flexDirection: 'column' }}>
            <small style={{ fontSize: 12, fontWeight: 600, color: 'var(--mute)' }}>
              Estimated saving{isShort ? ' · Shortfall' : ''}
            </small>
            {approvedES !== null ? (
              <strong style={{
                display: 'block', fontSize: 30, fontWeight: 800,
                letterSpacing: '-0.025em', color: isShort ? 'var(--neg)' : 'var(--brandink)',
                fontVariantNumeric: 'tabular-nums', lineHeight: 1.15,
              }}>
                {short(approvedES)}
              </strong>
            ) : (
              <strong style={{
                display: 'block', fontSize: 20, fontWeight: 800,
                letterSpacing: '-0.025em', color: 'var(--brandink)', lineHeight: 1.15,
              }}>
                Not set up yet
              </strong>
            )}
          </span>

          {pendingCount > 0 ? (
            <span style={{
              flexShrink: 0, borderRadius: 12, padding: '6px 11px',
              textAlign: 'right', fontWeight: 700, fontSize: 13,
              background: '#F4B740', color: '#18232B',
              display: 'flex', flexDirection: 'column',
            }}>
              <small style={{ color: 'inherit', fontWeight: 600 }}>{pendingCount} pending</small>
              <b>±₹0</b>
            </span>
          ) : (
            <span style={{
              flexShrink: 0, borderRadius: 12, padding: '6px 11px',
              textAlign: 'right', fontWeight: 700, fontSize: 13,
              background: '#B9F0D8', color: '#18232B',
            }}>
              Up to date
            </span>
          )}
        </button>
      )}
    </header>
  );
}
