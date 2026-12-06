import type { KeyboardEvent } from 'react';

/**
 * HIS-93 (RP-05): makes one part of a chart tappable. Returns no props when the chart has no
 * `onSelect`, so charts without a drill-down stay plain pictures.
 */
export function tapProps(onSelect: ((i: number) => void) | undefined, i: number, label: string) {
  if (!onSelect) return {};
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': `${label}: show entries`,
    style: { cursor: 'pointer' },
    onClick: () => onSelect(i),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(i); }
    },
  };
}
