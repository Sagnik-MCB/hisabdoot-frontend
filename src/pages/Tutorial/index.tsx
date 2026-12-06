import { useEffect, useRef, useState } from 'react';
import { SLIDES } from './slides';

interface Props {
  /** First run: the tour must be gone through once (no Skip, no close). */
  required?: boolean;
  start?: number;
  onDone: () => void;
}

/** Sprint 9: full-screen visual tutorial. Swipe or use Back / Next. */
export default function Tutorial({ required = false, start = 0, onDone }: Props) {
  const [i, setI] = useState(() => Math.min(Math.max(0, start), SLIDES.length - 1));
  const touchX = useRef<number | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const last = i === SLIDES.length - 1;
  const s = SLIDES[i];

  useEffect(() => { titleRef.current?.focus(); }, [i]);

  const next = () => (last ? onDone() : setI(i + 1));
  const back = () => setI(Math.max(0, i - 1));

  return (
    <div className="tut" role="dialog" aria-modal="true" aria-label="Tutorial"
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (dx < -50) next(); else if (dx > 50) back();
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') next();
        else if (e.key === 'ArrowLeft') back();
        else if (e.key === 'Escape' && !required) onDone();
      }}>
      <div className="tut-top">
        <span className="muted">{i + 1} of {SLIDES.length}</span>
        {!required && <button type="button" className="link" onClick={onDone}>Close</button>}
      </div>

      <div className="tut-body">
        {s.visual}
        <h2 ref={titleRef} tabIndex={-1}>{s.title}</h2>
        {s.body.map((p) => <p key={p}>{p}</p>)}
      </div>

      <div className="tut-dots" role="tablist" aria-label="Tutorial pages">
        {SLIDES.map((sl, k) => (
          <button key={sl.id} type="button" role="tab" aria-selected={k === i} aria-label={`Page ${k + 1}: ${sl.title}`}
            className={k === i ? 'on' : ''} onClick={() => setI(k)} />
        ))}
      </div>

      <div className="tut-nav">
        <button type="button" className="btn ghost" onClick={back} disabled={i === 0}>Back</button>
        <button type="button" className="btn grow" onClick={next}>
          {last ? (required ? 'Start using Hisabdoot' : 'Done') : 'Next'}
        </button>
      </div>
    </div>
  );
}
