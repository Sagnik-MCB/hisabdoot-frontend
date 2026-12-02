import clsx from 'clsx';
import { Pill } from '../ui';
import { fmt, short } from '../../lib/format';
import { useUIStore } from '../../store';
import type { PlanItem } from '../../types';

interface ItemCardProps {
  item: PlanItem;
}

function progressColor(status: PlanItem['status']): string {
  switch (status) {
    case 'Safe': return 'progress-fill-safe';
    case 'Watch': return 'progress-fill-watch';
    case 'Critical': return 'progress-fill-critical';
    case 'Exceeded': return 'progress-fill-exceeded';
    case 'Completed': return 'bg-[#6F93DB]';
    default: return 'progress-fill-safe';
  }
}

function progressPct(item: PlanItem): number {
  if (item.budget_paise === 0) return 0;
  const pct = (item.spent_paise / item.budget_paise) * 100;
  return Math.min(pct, 100);
}

function bottomLine(item: PlanItem): { left: string; right: string; rightNeg: boolean } {
  const over = item.spent_paise > item.budget_paise;

  if (item.kind === 'daily') {
    return {
      left: item.today_can_paise >= 0
        ? `Today you can spend ${fmt(item.today_can_paise)}`
        : `Today you are ${fmt(-item.today_can_paise)} over`,
      right: over
        ? `${short(item.spent_paise - item.budget_paise)} over`
        : `${short(item.can_paise)} left`,
      rightNeg: over,
    };
  }

  if (item.kind === 'reserve') {
    return {
      left: `Reserved ${fmt(item.reserved_paise)}`,
      right: over
        ? `${short(item.spent_paise - item.budget_paise)} over`
        : `${short(item.can_paise)} left`,
      rightNeg: over,
    };
  }

  // fixed
  return {
    left: `Can spend ${fmt(item.can_paise)}`,
    right: over
      ? `${short(item.spent_paise - item.budget_paise)} over`
      : `${short(item.can_paise)} left`,
    rightNeg: over,
  };
}

export default function ItemCard({ item }: ItemCardProps) {
  const { setSheet } = useUIStore();
  const pct = progressPct(item);
  const { left, right, rightNeg } = bottomLine(item);

  return (
    <button
      onClick={() => setSheet({ type: 'item-detail', data: { itemId: item.id } })}
      className="w-full text-left bg-[var(--card)] rounded-2xl px-4 py-3.5 card-shadow border border-[var(--line)] active:scale-[0.99] transition-transform"
    >
      {/* Top row: name + pill */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          {item.category_icon && (
            <span className="text-[18px] leading-none flex-shrink-0">{item.category_icon}</span>
          )}
          <span className="text-[15px] font-semibold text-[var(--ink)] truncate">{item.name}</span>
        </div>
        <Pill status={item.status} />
      </div>

      {/* Progress bar */}
      <div className="progress-track h-2 mb-2.5">
        <div
          className={clsx('progress-fill', progressColor(item.status))}
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Bottom row */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] text-[var(--mute)] leading-snug">{left}</span>
        <span
          className={clsx(
            'text-[13px] font-semibold num flex-shrink-0',
            rightNeg ? 'text-[var(--neg)]' : 'text-[var(--pos)]',
          )}
        >
          {right}
        </span>
      </div>
    </button>
  );
}
