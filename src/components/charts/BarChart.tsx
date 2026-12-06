/**
 * BarChart — grouped or single-series bar chart SVG component.
 * viewBox="0 0 320 152"
 */

import { fmt, short } from '../../lib/format';
import { tapProps } from './tap';

interface BarRow {
  k: string;
  v: number[];
}

interface BarChartProps {
  rows: BarRow[];
  seriesNames?: string[];
  seriesColors?: string[];
  hideAmounts?: boolean;
  label?: string;
  /** HIS-93: tap a bar group to see its entries. */
  onSelect?: (index: number) => void;
}

const DEFAULT_COLORS = ['#086B55', '#F4B740', '#E45D50', '#B9F0D8'];

export default function BarChart({
  rows,
  seriesNames = [],
  seriesColors = DEFAULT_COLORS,
  hideAmounts = false,
  label,
  onSelect,
}: BarChartProps) {
  const W = 320;
  const H = 152;
  const PAD_L = 8;
  const PAD_R = 8;
  const PAD_T = 12;
  const PAD_B = 28; // space for x-axis labels

  const chartW = W - PAD_L - PAD_R;
  const chartH = H - PAD_T - PAD_B;

  const seriesCount = rows[0]?.v?.length ?? 1;
  const allVals = rows.flatMap((r) => r.v);
  const maxVal = Math.max(...allVals, 1);

  const groupW = chartW / Math.max(rows.length, 1);
  const barGap = 2;
  const barW = Math.max(4, (groupW - barGap * (seriesCount + 1)) / seriesCount);

  // y-axis grid lines (3 lines)
  const gridLines = [0.25, 0.5, 0.75, 1].map((f) => ({
    y: PAD_T + chartH * (1 - f),
    val: maxVal * f,
  }));

  return (
    <div style={{ width: '100%' }}>
      {label && (
        <p className="muted" style={{ fontSize: 12, fontWeight: 500, marginBottom: 4, padding: '0 4px' }}>{label}</p>
      )}
      {seriesNames.length > 1 && (
        <div style={{ display: 'flex', gap: 12, padding: '0 4px', marginBottom: 4, flexWrap: 'wrap' }}>
          {seriesNames.map((name, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, flexShrink: 0, background: seriesColors[i] ?? DEFAULT_COLORS[i] }} />
              <span className="muted" style={{ fontSize: 11 }}>{name}</span>
            </div>
          ))}
        </div>
      )}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        style={{ display: 'block', maxHeight: H }}
        aria-label={label ?? 'Bar chart'}
      >
        {/* Grid lines */}
        {gridLines.map((gl, i) => (
          <g key={i}>
            <line
              x1={PAD_L}
              y1={gl.y}
              x2={W - PAD_R}
              y2={gl.y}
              stroke="var(--line)"
              strokeWidth="0.5"
              strokeDasharray="3,3"
            />
            <text
              x={PAD_L + 2}
              y={gl.y - 2}
              fontSize="8"
              fill="var(--mute)"
              opacity="0.7"
            >
              {hideAmounts ? '' : short(gl.val)}
            </text>
          </g>
        ))}

        {/* Bars */}
        {rows.map((row, gi) => {
          const gx = PAD_L + gi * groupW;
          return (
            <g key={gi} {...tapProps(onSelect, gi, row.k)}>
              {onSelect && <rect x={gx} y={PAD_T} width={groupW} height={chartH} fill="transparent" />}
              {row.v.map((val, si) => {
                // A zero day stays empty; tiny non-zero values stay visible.
                const barH = val > 0 ? Math.max(2, (val / maxVal) * chartH) : 0;
                const bx = gx + barGap + si * (barW + barGap);
                const by = PAD_T + chartH - barH;
                const color = seriesColors[si] ?? DEFAULT_COLORS[si];
                return (
                  <rect
                    key={si}
                    x={bx}
                    y={by}
                    width={barW}
                    height={barH}
                    rx="2"
                    fill={color}
                    opacity={si === 0 ? 1 : 0.65}
                  >
                    <title>{`${row.k}${seriesNames[si] ? ` · ${seriesNames[si]}` : ''}: ${hideAmounts ? '•••' : fmt(val)}`}</title>
                  </rect>
                );
              })}
              {/* X-axis label */}
              <text
                x={gx + groupW / 2}
                y={H - 6}
                textAnchor="middle"
                fontSize="9"
                fill="var(--mute)"
              >
                {row.k.length > 6 ? row.k.slice(0, 6) : row.k}
              </text>
            </g>
          );
        })}

        {/* X axis baseline */}
        <line
          x1={PAD_L}
          y1={PAD_T + chartH}
          x2={W - PAD_R}
          y2={PAD_T + chartH}
          stroke="var(--line)"
          strokeWidth="1"
        />
      </svg>
    </div>
  );
}
