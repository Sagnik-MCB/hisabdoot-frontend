import clsx from 'clsx';
import type { PlanItemStatus } from '../../types';

interface PillProps {
  status: PlanItemStatus;
  className?: string;
}

const CONFIG: Record<PlanItemStatus, { label: string; classes: string }> = {
  Safe: {
    label: 'Safe',
    classes: 'bg-[var(--mint)] text-[var(--pos)]',
  },
  Watch: {
    label: 'Watch',
    classes: 'bg-[var(--amtint)] text-[#8A5F00]',
  },
  Critical: {
    label: 'Critical',
    classes: 'bg-[#FDECEA] text-[var(--neg)]',
  },
  Exceeded: {
    label: 'Exceeded',
    classes: 'bg-[#FDECEA] text-[var(--neg)]',
  },
  Completed: {
    label: 'Done',
    classes: 'bg-[#E8F0FE] text-[#1A56DB]',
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
