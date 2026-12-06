import { fmt, mLabel } from '../../lib/format';

/**
 * HIS-108 (RP-07): a month grid with each day's spending, darker for more. Weeks start on
 * Sunday (HIS-62). Tapping a day with spending opens its entries (HIS-93).
 */
export default function CalendarGrid({ mk, days, onDay }: {
  mk: string;
  days: Record<string, number>;
  onDay?: (date: string) => void;
}) {
  const y = Number(mk.slice(0, 4));
  const m = Number(mk.slice(5, 7));
  const n = new Date(y, m, 0).getDate();
  const pad = new Date(y, m - 1, 1).getDay();
  const vals = Object.entries(days).filter(([d]) => d.startsWith(mk)).map(([, v]) => v);
  const top = Math.max(0, ...vals);
  const cells: (string | null)[] = [...Array(pad).fill(null)];
  for (let d = 1; d <= n; d++) cells.push(`${mk}-${String(d).padStart(2, '0')}`);
  while (cells.length % 7) cells.push(null);
  const level = (v: number) => (!v || !top ? 0 : Math.min(4, 1 + Math.floor((v * 4) / (top + 1))));
  const BG = ['transparent', 'var(--tint)', '#A8E0CA', '#5FBF9B', '#086B55'];

  return (
    <div>
      <p className="muted" style={{ margin: '0 0 6px', fontSize: 12 }}>{mLabel(mk)}</p>
      <div role="grid" aria-label={`Spending per day, ${mLabel(mk)}`}
        style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 3, textAlign: 'center' }}>
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((w, i) => (
          <span key={`h${i}`} className="muted" style={{ fontSize: 10, fontWeight: 700 }}>{w}</span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={i} />;
          const v = days[d] ?? 0;
          const lv = level(v);
          const label = `${Number(d.slice(8))} ${mLabel(mk)}: ${v ? fmt(v) : 'no spending'}`;
          return (
            <button key={d} type="button" title={label} aria-label={label} disabled={!v || !onDay}
              onClick={() => onDay?.(d)}
              style={{
                minHeight: 34, border: 0, borderRadius: 8, fontSize: 12, fontWeight: 650, fontFamily: 'inherit',
                background: BG[lv], color: lv >= 3 ? '#fff' : 'var(--ink)', cursor: v && onDay ? 'pointer' : 'default',
                padding: 0,
              }}>
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}
