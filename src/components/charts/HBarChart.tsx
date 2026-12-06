/**
 * HBarChart — horizontal bar chart SVG component.
 * Supports optional marker line (e.g. budget vs actual).
 * viewBox="0 0 320 152"
 */

import { fmt } from '../../lib/format';
import { tapProps } from './tap';

interface HBarRow {
  k: string;
  v: number[];
  m?: number;  // marker value (e.g. budget)
  c?: string;  // override color
}

interface HBarChartProps {
  rows: HBarRow[];
  hideAmounts?: boolean;
  label?: string;
  seriesColors?: string[];
  /** HIS-93: tap a row to see its entries. */
  onSelect?: (index: number) => void;
}

const DEFAULT_COLORS = ['#086B55', '#B9F0D8', '#F4B740', '#E45D50'];

export default function HBarChart({
  rows,
  hideAmounts = false,
  label,
  seriesColors = DEFAULT_COLORS,
  onSelect,
}: HBarChartProps) {
  const W = 320;
  const H = Math.max(100, rows.length * 26 + 16);

  const PAD_L = 72; // label area
  const PAD_R = 66; // value area (full Indian-format amount)
  const PAD_T = 8;
  const barH = 14;
  const rowH = 26;

  const seriesCount = rows[0]?.v?.length ?? 1;
  const allVals = rows.flatMap((r) => [...r.v, r.m ?? 0]);
  const maxVal = Math.max(...allVals, 1);
  const chartW = W - PAD_L - PAD_R;

  function barWidth(val: number) {
    return Math.max(2, (val / maxVal) * chartW);
  }

  const amount = (v: number) => (hideAmounts ? '•••' : fmt(v));

  return (
    <div style={{ width: '100%' }}>
      {label && (
        <p className="muted" style={{ fontSize: 12, fontWeight: 500, marginBottom: 4, padding: '0 4px' }}>{label}</p>
      )}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        style={{ display: 'block' }}
        aria-label={label ?? 'Horizontal bar chart'}
      >
        {rows.map((row, ri) => {
          const y = PAD_T + ri * rowH;
          const midY = y + rowH / 2;
          const barY = midY - barH / 2;

          return (
            <g key={ri} {...tapProps(onSelect, ri, row.k)}>
              {onSelect && <rect x={0} y={y} width={W} height={rowH} fill="transparent" />}
              {/* Row label */}
              <text
                x={PAD_L - 4}
                y={midY + 4}
                textAnchor="end"
                fontSize="10"
                fill="var(--ink)"
              >
                {row.k.length > 10 ? row.k.slice(0, 10) + '…' : row.k}
              </text>

              {/* Bars (stacked or grouped) */}
              {row.v.map((val, si) => {
                const color = row.c ?? seriesColors[si] ?? DEFAULT_COLORS[si];
                const bw = barWidth(val);
                // Stagger bars vertically for multi-series
                const bOffset = seriesCount > 1 ? si * (barH / seriesCount + 1) - barH / 2 : 0;
                const bH = seriesCount > 1 ? barH / seriesCount : barH;
                return (
                  <rect
                    key={si}
                    x={PAD_L}
                    y={barY + bOffset}
                    width={bw}
                    height={bH}
                    rx="3"
                    fill={color}
                    opacity={si === 0 ? 1 : 0.6}
                  />
                );
              })}

              {/* Background track */}
              <rect
                x={PAD_L}
                y={barY}
                width={chartW}
                height={barH}
                rx="3"
                fill="var(--line)"
                opacity="0.3"
              />

              {/* Re-draw bars on top of track */}
              {row.v.map((val, si) => {
                const color = row.c ?? seriesColors[si] ?? DEFAULT_COLORS[si];
                const bw = barWidth(val);
                const bOffset = seriesCount > 1 ? si * (barH / seriesCount + 1) - barH / 2 : 0;
                const bH = seriesCount > 1 ? barH / seriesCount : barH;
                return (
                  <rect
                    key={si}
                    x={PAD_L}
                    y={barY + bOffset}
                    width={bw}
                    height={bH}
                    rx="3"
                    fill={color}
                    opacity={si === 0 ? 1 : 0.65}
                  >
                    <title>{`${row.k}: ${amount(val)}${row.m !== undefined ? ` of ${amount(row.m)}` : ''}`}</title>
                  </rect>
                );
              })}

              {/* Marker line (budget) */}
              {row.m !== undefined && row.m > 0 && (
                <line
                  x1={PAD_L + barWidth(row.m)}
                  y1={barY - 2}
                  x2={PAD_L + barWidth(row.m)}
                  y2={barY + barH + 2}
                  stroke="#E45D50"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              )}

              {/* Value label */}
              <text
                x={W - PAD_R + 4}
                y={midY + 4}
                fontSize="10"
                fill="var(--ink)"
              >
                {amount(row.v[0] ?? 0)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
