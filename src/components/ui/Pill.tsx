import clsx from 'clsx';
import type { PlanItemStatus } from '../../types';

interface PillProps {
  status: PlanItemStatus;
  className?: string;
}

const CONFIG: Record<PlanItemStatus, { label: string; classes: string }> = {
  Safe: {
    label: 'Safe',
    classes: 'bg-[#B9F0D8] text-[#18232B]',
  },
  Watch: {
    label: 'Watch',
    classes: 'bg-[#F4B740] text-[#18232B]',
  },
  Critical: {
    label: 'Critical',
    classes: 'bg-[#E45D50] text-[#18232B]',
  },
  Exceeded: {
    label: '! Exceeded',
    classes: 'bg-[#E45D50] text-[#18232B]',
  },
  Completed: {
    label: '✓ Completed',
    classes: 'bg-[#DCE8FF] text-[#18232B]',
  },
};

export default function Pill({ status, className }: PillProps) {
  const { label, classes } = CONFIG[status] ?? CONFIG.Safe;
  return (
    <span
      className={clsx(
        'inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold tracking-wide',
        classes,
        className,
      )}
    >
      {label}
    </span>
  );
}
