import StatusInfo from './StatusInfo';
import { fmt } from '../../lib/format';
import { useUIStore } from '../../store';
import type { PlanItem } from '../../types';

interface ItemCardProps {
  item: PlanItem;
  onPress?: () => void;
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
      left: item.today_left_paise >= 0
        ? `Today you can spend ${fmt(item.today_can_paise)}`
        : `Today you are ${fmt(-item.today_left_paise)} over`,
      right: over
        ? `${fmt(item.spent_paise - item.budget_paise)} over`
        : `${fmt(item.budget_paise - item.spent_paise)} total left`,
      rightNeg: over,
    };
  }

  if (item.kind === 'reserve') {
    return {
      // HIS-33: nothing is left once the estimate is used up; the overspend shows on the right
      left: `Reserved ${fmt(Math.max(0, item.reserved_paise))}`,
      right: over
        ? `${fmt(item.spent_paise - item.budget_paise)} over`
        : `${fmt(item.budget_paise - item.spent_paise)} total left`,
      rightNeg: over,
    };
  }

  // fixed
  return {
    left: `Can spend ${fmt(item.can_paise)}`,
    right: over
      ? `${fmt(item.spent_paise - item.budget_paise)} over`
      : `${fmt(item.budget_paise - item.spent_paise)} total left`,
    rightNeg: over,
  };
}

export default function ItemCard({ item, onPress }: ItemCardProps) {
  const { setSheet } = useUIStore();
  const pct = progressPct(item);
  const { left, right, rightNeg } = bottomLine(item);

  return (
    <div className="item item-with-info">
      <button type="button" className="item-main" onClick={onPress ?? (() => setSheet({ type: 'item-detail', data: { itemId: item.id } }))}>
      <span className="top">
        <b>{item.name}</b>
        <span className="item-status-space" />
      </span>

      <span className="bar">
        <i className={'s-' + item.status.replaceAll(' ', '-')} style={{ width: `${pct}%` }} />
      </span>

      <span className="bot">
        <span>{left}</span>
        <span style={{ color: rightNeg ? 'var(--neg)' : undefined }}>{right}</span>
      </span>
      </button>
      <div className="item-status"><StatusInfo item={item} /></div>
    </div>
  );
}
