/**
 * LineChart — SVG line chart component.
 * viewBox="0 0 320 152"
 */

import { fmt, short } from '../../lib/format';
import { tapProps } from './tap';

interface LineRow {
  k: string;
  v: number[];
}

interface LineChartProps {
  rows: LineRow[];
  seriesNames?: string[];
  seriesColors?: string[];
  hideAmounts?: boolean;
  label?: string;
  /** HIS-93: tap a point to see its entries. */
  onSelect?: (index: number) => void;
}

const DEFAULT_COLORS = ['#086B55', '#F4B740', '#E45D50'];

export default function LineChart({
  rows,
  seriesNames = [],
  seriesColors = DEFAULT_COLORS,
  hideAmounts = false,
  label,
  onSelect,
}: LineChartProps) {
  const W = 320;
  const H = 152;
  const PAD_L = 12;
  const PAD_R = 8;
  const PAD_T = 12;
  const PAD_B = 28;

  const chartW = W - PAD_L - PAD_R;
  const chartH = H - PAD_T - PAD_B;

  if (rows.length === 0) {
    return (
      <div style={{ width: '100%' }}>
        {label && <p className="muted" style={{ fontSize: 12, fontWeight: 500, marginBottom: 4, padding: '0 4px' }}>{label}</p>}
        <p className="muted" style={{ fontSize: 12, padding: '0 4px' }}>No data</p>
      </div>
    );
  }

  const seriesCount = rows[0]?.v?.length ?? 1;
  const allVals = rows.flatMap((r) => r.v);
  const maxVal = Math.max(...allVals, 1);
  const minVal = Math.min(...allVals.filter((v) => v >= 0), 0);
  const range = maxVal - minVal || 1;

  function xOf(i: number) {
    return PAD_L + (i / Math.max(rows.length - 1, 1)) * chartW;
  }

  function yOf(val: number) {
    return PAD_T + chartH - ((val - minVal) / range) * chartH;
  }

  function buildPath(si: number): string {
    return rows
      .map((row, ri) => {
        const x = xOf(ri);
        const y = yOf(row.v[si] ?? 0);
        return ri === 0 ? `M ${x} ${y}` : `L ${x} ${y}`;
      })
      .join(' ');
  }

  function buildArea(si: number): string {
    const pts = rows.map((row, ri) => ({
      x: xOf(ri),
      y: yOf(row.v[si] ?? 0),
    }));
    const baseline = PAD_T + chartH;
    return [
      `M ${pts[0].x} ${baseline}`,
      ...pts.map((p) => `L ${p.x} ${p.y}`),
      `L ${pts[pts.length - 1].x} ${baseline}`,
      'Z',
    ].join(' ');
  }

  // Grid lines
  const gridLines = [0.25, 0.5, 0.75, 1].map((f) => ({
    y: PAD_T + chartH * (1 - f),
    val: minVal + range * f,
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
              <span style={{ display: 'inline-block', width: 10, height: 8, borderRadius: 2, flexShrink: 0, background: seriesColors[i] ?? DEFAULT_COLORS[i] }} />
              <span className="muted" style={{ fontSize: 11 }}>{name}</span>
            </div>
          ))}
        </div>
      )}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        style={{ display: 'block', maxHeight: H }}
        aria-label={label ?? 'Line chart'}
      >
        <defs>
          {Array.from({ length: seriesCount }, (_, si) => (
            <linearGradient key={si} id={`lg-${si}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={seriesColors[si] ?? DEFAULT_COLORS[si]} stopOpacity="0.18" />
              <stop offset="100%" stopColor={seriesColors[si] ?? DEFAULT_COLORS[si]} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>

        {/* Grid */}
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
            <text x={PAD_L + 1} y={gl.y - 2} fontSize="8" fill="var(--mute)" opacity="0.7">
              {hideAmounts ? '' : short(gl.val)}
            </text>
          </g>
        ))}

        {/* Area fills */}
        {Array.from({ length: seriesCount }, (_, si) => (
          <path
            key={si}
            d={buildArea(si)}
            fill={`url(#lg-${si})`}
          />
        ))}

        {/* Lines */}
        {Array.from({ length: seriesCount }, (_, si) => (
          <path
            key={si}
            d={buildPath(si)}
            stroke={seriesColors[si] ?? DEFAULT_COLORS[si]}
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {/* Dots at data points */}
        {rows.map((row, ri) =>
          row.v.map((val, si) => (
            <circle
              key={`${ri}-${si}`}
              cx={xOf(ri)}
              cy={yOf(val)}
              r="2.5"
              fill={seriesColors[si] ?? DEFAULT_COLORS[si]}
            >
              <title>{`${row.k}${seriesNames[si] ? ` · ${seriesNames[si]}` : ''}: ${hideAmounts ? '•••' : fmt(val)}`}</title>
            </circle>
          ))
        )}

        {/* HIS-93: a wide tap target per point */}
        {onSelect && rows.map((row, ri) => (
          <rect key={`hit-${ri}`} x={xOf(ri) - chartW / Math.max(rows.length, 1) / 2} y={PAD_T}
            width={chartW / Math.max(rows.length, 1)} height={chartH} fill="transparent"
            {...tapProps(onSelect, ri, row.k)} />
        ))}

        {/* X-axis labels */}
        {rows.map((row, ri) => {
          // Only show every nth label to avoid overlap
          const step = Math.ceil(rows.length / 6);
          if (ri % step !== 0 && ri !== rows.length - 1) return null;
          return (
            <text
              key={ri}
              x={xOf(ri)}
              y={H - 6}
              textAnchor="middle"
              fontSize="9"
              fill="var(--mute)"
            >
              {row.k.length > 5 ? row.k.slice(0, 5) : row.k}
            </text>
          );
        })}

        {/* Baseline */}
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
