import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { plans, transactions } from '../../lib/api';
import { short, today, mkOf, daysIn } from '../../lib/format';
import { useUIStore } from '../../store';
import ItemCard from '../../components/entries/ItemCard';
import TransactionRow from '../../components/entries/TransactionRow';
import type { MonthlyPlan, Transaction } from '../../types';

// ─── Banner components ────────────────────────────────────────────────────

function WarningBanner({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-4 mb-3 bg-[var(--amtint)] border border-[var(--amber)] rounded-xl px-4 py-3 flex gap-3">
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" className="flex-shrink-0 mt-0.5">
        <path d="M9 1L17 16H1L9 1Z" fill="var(--amber)" />
        <path d="M9 7v4M9 13h.01" stroke="var(--ink)" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <div className="text-[13px] text-[var(--ink)] leading-snug">{children}</div>
    </div>
  );
}

function InfoBanner({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-4 mb-3 bg-[var(--tint)] border border-[var(--brand)] rounded-xl px-4 py-3 flex gap-3">
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" className="flex-shrink-0 mt-0.5">
        <circle cx="9" cy="9" r="8" fill="var(--brand)" />
        <path d="M9 8v5M9 6h.01" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <div className="text-[13px] text-[var(--ink)] leading-snug">{children}</div>
    </div>
  );
}

// ─── Stat card ───────────────────────────────────────────────────────────

interface StatCardProps {
  label: string;
  value: string;
  sub?: string;
  positive?: boolean;
  negative?: boolean;
}

function StatCard({ label, value, sub, positive, negative }: StatCardProps) {
  return (
    <div className="flex-1 bg-[var(--card)] rounded-2xl px-4 py-3.5 card-shadow border border-[var(--line)]">
      <p className="text-[11px] font-medium text-[var(--mute)] uppercase tracking-wide mb-1">{label}</p>
      <p
        className={clsx(
          'text-[20px] font-bold num leading-tight',
          positive && 'text-[var(--pos)]',
          negative && 'text-[var(--neg)]',
          !positive && !negative && 'text-[var(--ink)]',
        )}
      >
        {value}
      </p>
      {sub && <p className="text-[11px] text-[var(--mute)] mt-0.5">{sub}</p>}
    </div>
  );
}

// ─── Quick action button ─────────────────────────────────────────────────

interface QuickActionProps {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  accent?: string;
}

function QuickAction({ label, icon, onClick, accent }: QuickActionProps) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-1.5 flex-1 active:scale-95 transition-transform"
    >
      <div
        className="w-12 h-12 rounded-2xl flex items-center justify-center"
        style={{ background: accent ?? 'var(--tint)' }}
      >
        {icon}
      </div>
      <span className="text-[12px] font-medium text-[var(--mute)]">{label}</span>
    </button>
  );
}

// ─── Section heading ─────────────────────────────────────────────────────

interface SectionHeadingProps {
  title: string;
  action?: { label: string; onClick: () => void };
}

function SectionHeading({ title, action }: SectionHeadingProps) {
  return (
    <div className="flex items-center justify-between px-4 mb-2">
      <h2 className="text-[14px] font-semibold text-[var(--ink)]">{title}</h2>
      {action && (
        <button
          onClick={action.onClick}
          className="text-[13px] font-medium text-[var(--brand)]"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}

// ─── Home screen ─────────────────────────────────────────────────────────

export default function Home() {
  const { setTab, setSheet } = useUIStore();
  const todayStr = today();
  const mk = mkOf(todayStr);

  const planQuery = useQuery<MonthlyPlan | null>({
    queryKey: ['plan', mk],
    queryFn: async () => {
      try {
        return await plans.get(mk);
      } catch {
        return null;
      }
    },
  });

  const txQuery = useQuery<Transaction[]>({
    queryKey: ['transactions', 'today', todayStr],
    queryFn: () =>
      transactions.list({ from: todayStr, to: todayStr, limit: 50 }),
  });

  const plan = planQuery.data ?? null;
  const todayTxs = txQuery.data ?? [];

  // Compute stats
  const dailyItems = plan?.items.filter((i) => i.kind === 'daily') ?? [];
  const safeToSpend = dailyItems.reduce((s, i) => s + Math.max(0, i.today_can_paise), 0);

  const forecastSaving = plan ? plan.estimated_saving_paise : 0;
  const forecastNeg = forecastSaving < 0;

  // Banners
  const days = plan ? daysIn(mk) : 30;
  const daysElapsed = plan?.days_elapsed ?? 0;
  const daysRemaining = plan?.days_remaining ?? 0;
  const isMonthEnd = daysRemaining <= 2 && daysElapsed > 0;
  const pendingCount = plan?.pending_changes?.length ?? 0;

  // Previous month not closed — check if previous plan is closed
  // We only have current plan in this query so we skip a full check here
  const noPlan = planQuery.isSuccess && !plan;

  return (
    <div className="flex-1 overflow-y-auto overscroll-contain pb-4">
      {/* Banners */}
      <div className="pt-3">
        {isMonthEnd && (
          <WarningBanner>
            Month-end approaching ({daysRemaining} day{daysRemaining !== 1 ? 's' : ''} left).
            Review your plan before closing.
          </WarningBanner>
        )}
        {pendingCount > 0 && (
          <WarningBanner>
            {pendingCount} pending plan change{pendingCount !== 1 ? 's' : ''} need your approval.{' '}
            <button
              onClick={() => setTab('plan')}
              className="font-semibold text-[var(--brand)] underline-offset-2 underline"
            >
              Review now
            </button>
          </WarningBanner>
        )}
        {plan?.is_closed === false && daysElapsed > days && (
          <InfoBanner>
            Last month's plan is not yet closed. Close it to finalize savings.
          </InfoBanner>
        )}
      </div>

      {/* No plan CTA */}
      {noPlan && (
        <div className="mx-4 mb-4 bg-[var(--card)] border border-[var(--line)] rounded-2xl px-5 py-6 flex flex-col items-center text-center card-shadow">
          <div className="w-14 h-14 rounded-full bg-[var(--tint)] flex items-center justify-center mb-3">
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
              <rect x="4" y="6" width="20" height="18" rx="3" stroke="var(--brand)" strokeWidth="2" />
              <line x1="9" y1="3" x2="9" y2="9" stroke="var(--brand)" strokeWidth="2" strokeLinecap="round" />
              <line x1="19" y1="3" x2="19" y2="9" stroke="var(--brand)" strokeWidth="2" strokeLinecap="round" />
              <line x1="9" y1="15" x2="19" y2="15" stroke="var(--brand)" strokeWidth="2" strokeLinecap="round" />
              <line x1="9" y1="20" x2="14" y2="20" stroke="var(--brand)" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
          <h3 className="text-[16px] font-bold text-[var(--ink)] mb-1">No plan this month</h3>
          <p className="text-[13px] text-[var(--mute)] mb-4 leading-snug">
            Create a monthly budget plan to track spending and hit your savings goals.
          </p>
          <button
            onClick={() => setTab('plan')}
            className="bg-[var(--brand)] text-white text-[14px] font-semibold rounded-xl px-6 py-2.5 active:scale-[0.98] transition-transform"
          >
            Create Plan
          </button>
        </div>
      )}

      {/* Stats */}
      {plan && (
        <div className="flex gap-3 px-4 mb-4">
          <StatCard
            label="Safe to spend today"
            value={short(safeToSpend)}
            sub={dailyItems.length > 0 ? `across ${dailyItems.length} items` : undefined}
            positive={safeToSpend > 0}
            negative={safeToSpend < 0}
          />
          <StatCard
            label="Forecast saving"
            value={short(Math.abs(forecastSaving))}
            sub={forecastNeg ? 'shortfall' : 'projected'}
            positive={!forecastNeg && forecastSaving > 0}
            negative={forecastNeg}
          />
        </div>
      )}

      {/* Quick actions */}
      <div className="bg-[var(--card)] border-y border-[var(--line)] px-4 py-4 mb-4">
        <div className="flex items-center justify-around">
          <QuickAction
            label="Add Expense"
            onClick={() => setSheet({ type: 'add-transaction', data: { defaultType: 'expense' } })}
            accent="var(--page)"
            icon={
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
                <circle cx="11" cy="11" r="9" stroke="var(--neg)" strokeWidth="1.8" />
                <line x1="11" y1="7" x2="11" y2="15" stroke="var(--neg)" strokeWidth="1.8" strokeLinecap="round" />
                <line x1="7" y1="11" x2="15" y2="11" stroke="var(--neg)" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            }
          />
          <QuickAction
            label="Add Income"
            onClick={() => setSheet({ type: 'add-transaction', data: { defaultType: 'income' } })}
            accent="var(--tint)"
            icon={
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
                <circle cx="11" cy="11" r="9" stroke="var(--pos)" strokeWidth="1.8" />
                <line x1="11" y1="15" x2="11" y2="7" stroke="var(--pos)" strokeWidth="1.8" strokeLinecap="round" />
                <line x1="7" y1="11" x2="15" y2="11" stroke="var(--pos)" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            }
          />
          <QuickAction
            label="Transfer"
            onClick={() => setSheet({ type: 'add-transaction', data: { defaultType: 'transfer' } })}
            accent="var(--page)"
            icon={
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
                <circle cx="11" cy="11" r="9" stroke="var(--mute)" strokeWidth="1.8" />
                <path d="M7 9h8M13 7l2 2-2 2M15 13H7M9 11l-2 2 2 2" stroke="var(--mute)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            }
          />
        </div>
      </div>

      {/* Estimate items */}
      {plan && plan.items.length > 0 && (
        <div className="mb-4">
          <SectionHeading
            title="Estimate Items"
            action={{ label: 'Manage', onClick: () => setTab('plan') }}
          />
          <div className="px-4 flex flex-col gap-3">
            {plan.items.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        </div>
      )}

      {/* Today's transactions */}
      <div className="mb-4">
        <SectionHeading title="Today" />
        {txQuery.isLoading && (
          <div className="px-4 py-6 flex justify-center">
            <div className="w-6 h-6 border-2 border-[var(--brand)] border-t-transparent rounded-full animate-spin" />
          </div>
        )}
        {txQuery.isSuccess && todayTxs.length === 0 && (
          <div className="mx-4 bg-[var(--card)] border border-[var(--line)] rounded-2xl px-4 py-6 flex flex-col items-center text-center">
            <p className="text-[13px] text-[var(--mute)]">No transactions today</p>
            <button
              onClick={() => setSheet({ type: 'add-transaction', data: { defaultType: 'expense' } })}
              className="mt-3 text-[13px] font-semibold text-[var(--brand)]"
            >
              + Add first entry
            </button>
          </div>
        )}
        {todayTxs.length > 0 && (
          <div className="bg-[var(--card)] border-y border-[var(--line)] divide-y divide-[var(--line)]">
            {todayTxs.map((tx) => (
              <TransactionRow key={tx.id} tx={tx} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
