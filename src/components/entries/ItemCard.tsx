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
  const { left, right } = bottomLine(item);

  return (
    <button
      onClick={() => setSheet({ type: 'item-detail', data: { itemId: item.id } })}
      className="item"
    >
      <span className="top">
        <b>
          {item.category_icon && <span style={{ marginRight: 4 }}>{item.category_icon}</span>}
          {item.name}
        </b>
        <Pill status={item.status} />
      </span>

      <span className="bar">
        <i
          className={progressColor(item.status)}
          style={{ width: `${pct}%` }}
        />
      </span>

      <span className="bot">
        <span>{left}</span>
        <span>{right}</span>
      </span>
    </button>
  );
}
