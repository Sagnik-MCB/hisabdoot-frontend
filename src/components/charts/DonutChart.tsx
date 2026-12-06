/**
 * DonutChart — SVG donut/pie chart with legend.
 * viewBox="0 0 320 152"
 */

import { fmt } from '../../lib/format';
import { tapProps } from './tap';

interface DonutRow {
  k: string;
  v: number[];
  c?: string;
}

interface DonutChartProps {
  rows: DonutRow[];
  hideAmounts?: boolean;
  label?: string;
  /** HIS-93: tap a slice (or its legend row) to see its entries. */
  onSelect?: (index: number) => void;
}

const COLORS = [
  '#086B55', '#F4B740', '#E45D50', '#B9F0D8',
  '#0EA37F', '#8B6914', '#A03028', '#5DB8A0',
  '#1D7A5C', '#D4A030', '#C04840', '#6EC8A8',
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function arcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const start = polarToCartesian(cx, cy, r, endDeg);
  const end = polarToCartesian(cx, cy, r, startDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${start.x} ${start.y}`,
    `A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y}`,
    `L ${cx} ${cy}`,
    'Z',
  ].join(' ');
}

export default function DonutChart({ rows, hideAmounts = false, label, onSelect }: DonutChartProps) {
  const W = 320;
  const H = 152;
  const cx = 76;
  const cy = H / 2;
  const outerR = 60;
  const innerR = 36;

  const total = rows.reduce((s, r) => s + (r.v[0] ?? 0), 0);
  if (total === 0) {
    return (
      <div style={{ width: '100%' }}>
        {label && <p className="muted" style={{ fontSize: 12, fontWeight: 500, marginBottom: 4, padding: '0 4px' }}>{label}</p>}
        <p className="muted" style={{ fontSize: 12, padding: '0 4px' }}>No data</p>
      </div>
    );
  }

  let cumulativeDeg = 0;
  const slices = rows.map((row, i) => {
    const pct = (row.v[0] ?? 0) / total;
    const startDeg = cumulativeDeg;
    const sweep = pct * 360;
    cumulativeDeg += sweep;
    return {
      row,
      startDeg,
      endDeg: cumulativeDeg,
      pct,
      color: row.c ?? COLORS[i % COLORS.length],
    };
  });

  const amount = (v: number) => (hideAmounts ? '•••' : fmt(v));
  const totalStr = amount(total);

  return (
    <div style={{ width: '100%' }}>
      {label && (
        <p className="muted" style={{ fontSize: 12, fontWeight: 500, marginBottom: 4, padding: '0 4px' }}>{label}</p>
      )}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        style={{ display: 'block', maxHeight: H }}
        aria-label={label ?? 'Donut chart'}
      >
        {/* Donut slices */}
        {slices.map((s, i) => (
          <path
            key={i}
            d={arcPath(cx, cy, outerR, s.startDeg, s.endDeg)}
            fill={s.color}
            {...tapProps(onSelect, i, s.row.k)}
          >
            <title>{`${s.row.k}: ${amount(s.row.v[0] ?? 0)} (${(s.pct * 100).toFixed(0)}%)`}</title>
          </path>
        ))}
        {/* Inner circle (hole) */}
        <circle cx={cx} cy={cy} r={innerR} fill="var(--card)" />
        {/* Center label */}
        <text x={cx} y={cy - 4} textAnchor="middle" fontSize="9" fill="var(--mute)">
          Total
        </text>
        <text x={cx} y={cy + 10} textAnchor="middle" fontSize={totalStr.length > 10 ? 8 : 10} fontWeight="600" fill="var(--ink)">
          {totalStr}
        </text>

        {/* Legend on the right */}
        {slices.slice(0, 7).map((s, i) => {
          const ly = 16 + i * 18;
          const lx = 150;
          const pctStr = `${(s.pct * 100).toFixed(0)}%`;
          return (
            <g key={i} {...tapProps(onSelect, i, s.row.k)}>
              {onSelect && <rect x={lx - 4} y={ly - 10} width={W - lx} height={18} fill="transparent" />}
              <rect x={lx} y={ly - 7} width={10} height={10} rx="2" fill={s.color} />
              <text x={lx + 14} y={ly + 1} fontSize="10" fill="var(--ink)">
                {s.row.k.length > 14 ? s.row.k.slice(0, 14) + '…' : s.row.k}
              </text>
              <text x={W - 8} y={ly + 1} fontSize="10" fill="var(--mute)" textAnchor="end">
                {hideAmounts ? pctStr : amount(s.row.v[0] ?? 0)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
