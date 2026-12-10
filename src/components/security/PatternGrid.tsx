import { useRef, useState } from 'react';

/**
 * 3×3 pattern lock (dots 1–9). Draw with touch or mouse (drag across dots),
 * or tap dots one by one. Dots are unique; minimum 4. Shown as dots joined by lines,
 * like a phone pattern lock; no numbers (phone testing 10 Dec 2026).
 *
 * mode="enter": calls onComplete(dots) when the user lifts the finger / presses Check.
 * mode="set":   draw → Continue → draw again to confirm → onComplete(dots).
 * To clear it from outside (e.g. after a wrong pattern) change its React `key`.
 */
interface PatternGridProps {
  mode: 'enter' | 'set';
  onComplete: (dots: number[]) => void;
  onCancel?: () => void;
  disabled?: boolean;
  busy?: boolean;
  submitLabel?: string;
  min?: number;
}

const DOTS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
// Must match .pattern in index.css: 3 columns of 64px cells, 14px gap, 4px padding.
const CELL = 64, GAP = 14, PAD = 4;
const SIZE = PAD * 2 + CELL * 3 + GAP * 2;
const centre = (d: number) => ({
  x: PAD + CELL / 2 + ((d - 1) % 3) * (CELL + GAP),
  y: PAD + CELL / 2 + Math.floor((d - 1) / 3) * (CELL + GAP),
});

export default function PatternGrid({ mode, onComplete, onCancel, disabled, busy, submitLabel, min = 4 }: PatternGridProps) {
  const [path, setPath] = useState<number[]>([]);
  const [first, setFirst] = useState<number[] | null>(null);
  const [err, setErr] = useState('');
  const drawing = useRef(false);
  const moved = useRef(false);
  const pathRef = useRef<number[]>([]);
  const boxRef = useRef<HTMLDivElement>(null);
  // Where the finger is while drawing, for the line from the last dot.
  const [finger, setFinger] = useState<{ x: number; y: number } | null>(null);

  function track(e: React.PointerEvent) {
    const r = boxRef.current?.getBoundingClientRect();
    if (r) setFinger({ x: e.clientX - r.left, y: e.clientY - r.top });
  }


  function add(d: number) {
    if (pathRef.current.includes(d)) return;
    pathRef.current = [...pathRef.current, d];
    setPath(pathRef.current);
    setErr('');
  }

  function clear() { pathRef.current = []; setPath([]); setErr(''); }

  function dotAt(x: number, y: number): number | null {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const v = el?.closest<HTMLElement>('[data-dot]')?.dataset.dot;
    return v ? Number(v) : null;
  }

  function submit(dots = pathRef.current) {
    if (dots.length < min) { setErr(`Use at least ${min} dots.`); return; }
    if (mode === 'enter') { onComplete(dots); return; }
    if (!first) { setFirst(dots); clear(); return; }
    if (first.join('') !== dots.join('')) { setErr('Patterns do not match. Draw it again.'); setFirst(null); clear(); return; }
    onComplete(dots);
  }

  function onDown(e: React.PointerEvent<HTMLDivElement>) {
    if (disabled || busy) return;
    const d = dotAt(e.clientX, e.clientY);
    if (d === null) return;
    // Touch pointers are implicitly captured by the first element; release so we track the finger.
    (e.target as Element).releasePointerCapture?.(e.pointerId);
    drawing.current = true;
    moved.current = false;
    add(d);
    track(e);
  }

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!drawing.current) return;
    track(e);
    const d = dotAt(e.clientX, e.clientY);
    if (d !== null && !pathRef.current.includes(d)) { moved.current = true; add(d); }
  }

  function onUp() {
    if (!drawing.current) return;
    drawing.current = false;
    setFinger(null);
    // A drawn stroke (not single taps) submits on release.
    if (moved.current && pathRef.current.length >= min) submit();
  }

  const step = mode === 'set' ? (first ? 'Draw the same pattern again to confirm' : `Draw a pattern (at least ${min} dots)`) : 'Draw your pattern';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <p className="muted" style={{ textAlign: 'center', margin: 0 }}>{path.length ? `${path.length} dot${path.length === 1 ? '' : 's'}` : step}</p>
      <div
        ref={boxRef}
        className="pattern"
        role="group"
        aria-label="Pattern lock"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerLeave={onUp}
        style={{ userSelect: 'none', opacity: disabled ? 0.5 : 1 }}
      >
        <svg className="pattern-lines" width={SIZE} height={SIZE} aria-hidden="true">
          {path.length > 1 && (
            <polyline points={path.map((d) => { const c = centre(d); return `${c.x},${c.y}`; }).join(' ')} />
          )}
          {finger && path.length > 0 && path.length < 9 && (() => {
            const c = centre(path[path.length - 1]);
            return <line x1={c.x} y1={c.y} x2={finger.x} y2={finger.y} />;
          })()}
        </svg>
        {DOTS.map((d) => (
          <button
            type="button"
            key={d}
            data-dot={d}
            className={path.includes(d) ? 'on' : ''}
            aria-label={`Dot ${d}`}
            aria-pressed={path.includes(d)}
            disabled={disabled || busy}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); add(d); } }}
          >
            <span className="pdot" />
          </button>
        ))}
      </div>
      {err && <p className="err" role="alert" style={{ margin: 0 }}>{err}</p>}
      <div className="acts" style={{ justifyContent: 'center' }}>
        {onCancel && <button type="button" className="btn sm ghost" onClick={onCancel}>Cancel</button>}
        <button type="button" className="btn sm ghost" onClick={() => { clear(); if (mode === 'set') setFirst(null); }} disabled={busy || (!path.length && !first)}>Clear</button>
        <button type="button" className="btn sm" onClick={() => submit()} disabled={disabled || busy || path.length < min}>
          {busy ? 'Checking…' : submitLabel ?? (mode === 'enter' ? 'Check pattern' : first ? 'Confirm pattern' : 'Continue')}
        </button>
      </div>
    </div>
  );
}
