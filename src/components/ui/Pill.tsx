import type { PlanItemStatus } from '../../types';

interface PillProps {
  status: PlanItemStatus;
}

const LABEL: Record<PlanItemStatus, string> = {
  Safe: 'Safe',
  'Overspend Risk': 'Overspend Risk',
  Watch: 'Watch',
  Critical: 'Critical',
  Exceeded: '! Exceeded',
  Completed: '✓ Completed',
};

export default function Pill({ status }: PillProps) {
  return (
    <span className={'pill s-' + status.replaceAll(' ', '-')}>{LABEL[status] ?? status}</span>
  );
}
