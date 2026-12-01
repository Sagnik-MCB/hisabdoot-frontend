import { useEffect, useState } from 'react';
import { Shield } from '../ui';
import { useUIStore } from '../../store';
import { fmt, short } from '../../lib/format';
import type { MonthlyPlan } from '../../types';

interface AppBarProps {
  plan?: MonthlyPlan | null;
  unreadAlerts?: number;
  onBellClick?: () => void;
}

const LOCK_TIMEOUT_MINUTES = 5;

export default function AppBar({ plan, unreadAlerts = 0, onBellClick }: AppBarProps) {
  const { unlocked, setUnlocked, setAppLocked } = useUIStore();
  const [countdown, setCountdown] = useState(LOCK_TIMEOUT_MINUTES * 60);
  const [tickStart, setTickStart] = useState<number | null>(null);

  // Start countdown when unlocked
  useEffect(() => {
    if (unlocked) {
      setCountdown(LOCK_TIMEOUT_MINUTES * 60);
      setTickStart(Date.now());
    } else {
      setTickStart(null);
    }
  }, [unlocked]);

  useEffect(() => {
    if (!unlocked || tickStart === null) return;

    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - tickStart) / 1000);
      const remaining = LOCK_TIMEOUT_MINUTES * 60 - elapsed;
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

  const formatCountdown = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  // Plan summary stats
  const approvedES = plan?.approved_es_paise ?? null;
  const pendingCount = plan?.pending_changes?.length ?? 0;
  const totalBudget = plan?.total_budget_paise ?? 0;
  const totalSpent = plan?.total_spent_paise ?? 0;
  const shortfall = totalSpent > totalBudget ? totalSpent - totalBudget : 0;
  const hasPlan = !!plan;

  return (
    <header className="flex-shrink-0 relative z-20">
      {/* Main bar */}
      <div
        style={{
          background: 'linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%)',
        }}
        className="px-4 pt-4 pb-3"
      >
        <div className="flex items-center justify-between">
          {/* Logo + wordmark */}
          <div className="flex items-center gap-2.5">
            <Shield size={36} />
            <span className="text-white font-bold text-[18px] tracking-tight leading-none">
              Hisabdoot
            </span>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            {/* Lock button */}
            <button
              onClick={() => {
                if (unlocked) {
                  setUnlocked(false);
                  setAppLocked(true);
                } else {
                  setUnlocked(true);
                  setAppLocked(false);
                }
              }}
              className="relative flex items-center gap-1.5 bg-white/15 hover:bg-white/25 active:bg-white/10 transition-colors rounded-full px-3 py-1.5"
              aria-label={unlocked ? 'Lock app' : 'Unlock app'}
            >
              {unlocked ? (
                <>
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <rect x="2" y="6" width="10" height="7" rx="1.5" fill="white" />
                    <path
                      d="M4.5 6V4.5a2.5 2.5 0 0 1 5 0"
                      stroke="white"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      fill="none"
                    />
                  </svg>
                  <span className="text-white text-[12px] font-semibold tabular-nums">
                    {formatCountdown(countdown)}
                  </span>
                </>
              ) : (
                <>
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <rect x="2" y="6" width="10" height="7" rx="1.5" fill="white" />
                    <path
                      d="M4.5 6V4.5a2.5 2.5 0 0 1 5 0V6"
                      stroke="white"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      fill="none"
                    />
                  </svg>
                  <span className="text-white text-[12px] font-semibold">Locked</span>
                </>
              )}
            </button>

            {/* Bell */}
            <button
              onClick={onBellClick}
              className="relative w-9 h-9 flex items-center justify-center bg-white/15 hover:bg-white/25 active:bg-white/10 transition-colors rounded-full"
              aria-label={`Alerts${unreadAlerts > 0 ? `, ${unreadAlerts} unread` : ''}`}
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <path
                  d="M9 2a5.5 5.5 0 0 1 5.5 5.5v2.75l1.25 2H2.25l1.25-2V7.5A5.5 5.5 0 0 1 9 2Z"
                  fill="white"
                />
                <path
                  d="M7 14.5a2 2 0 0 0 4 0"
                  stroke="white"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>
              {unreadAlerts > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 bg-[var(--coral)] text-white text-[10px] font-bold rounded-full flex items-center justify-center px-0.5">
                  {unreadAlerts > 9 ? '9+' : unreadAlerts}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Estimated saving banner */}
        {hasPlan && (
          <div className="mt-3 bg-white/12 rounded-xl px-3 py-2 flex items-center justify-between gap-3">
            <div className="flex flex-col">
              <span className="text-white/70 text-[11px] font-medium uppercase tracking-wide">
                Est. Saving
              </span>
              {approvedES !== null ? (
                <span className="text-white font-bold text-[16px] num">
                  {short(approvedES)}
                </span>
              ) : (
                <span className="text-white/60 text-[14px]">Not approved</span>
              )}
            </div>

            <div className="flex items-center gap-3">
              {pendingCount > 0 && (
                <div className="flex flex-col items-end">
                  <span className="text-[var(--amber)] text-[12px] font-semibold">
                    {pendingCount} pending
                  </span>
                  <span className="text-white/60 text-[11px]">changes</span>
                </div>
              )}
              {shortfall > 0 && (
                <div className="flex flex-col items-end">
                  <span className="text-[#FFB3AE] text-[12px] font-semibold">
                    {fmt(shortfall)} over
                  </span>
                  <span className="text-white/60 text-[11px]">budget</span>
                </div>
              )}
              {pendingCount === 0 && shortfall === 0 && approvedES !== null && (
                <span className="text-[var(--mint)] text-[12px] font-medium">On track</span>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
