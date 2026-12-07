import { useMemo, useState } from 'react';
import { useUIStore } from '../../store';
import { searchFaq } from './faq';

/** Sprint 9: Help and FAQ: how to use the app and how every figure is worked out. */
export default function HelpScreen() {
  const { setSub, openTutorial } = useUIStore();
  const [q, setQ] = useState('');
  const sections = useMemo(() => searchFaq(q), [q]);
  const count = sections.reduce((n, s) => n + s.items.length, 0);

  return (
    <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
      <div className="shead">
        <button className="hbtn" onClick={() => setSub(null)} aria-label="Back">‹</button>
        <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Help and FAQ</h2>
      </div>

      <button type="button" className="card tut-cta" onClick={() => openTutorial(0)}>
        <span aria-hidden="true">▶</span>
        <span><b>Watch the tutorial</b><small>A short visual tour of the app</small></span>
      </button>

      <label className="fld" style={{ marginTop: 14 }}>
        <span>Search questions</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="e.g. today's limit, saving, photo" />
      </label>
      {q && <p className="muted" role="status" style={{ margin: '8px 0 0' }}>{count} answer{count !== 1 ? 's' : ''} found</p>}

      {sections.map((s) => (
        <section key={s.id} className="faq-sec" aria-labelledby={`faq-${s.id}`}>
          <h3 id={`faq-${s.id}`}><span aria-hidden="true">{s.icon}</span> {s.title}</h3>
          <div className="faq">
            {s.items.map((f) => (
              <details key={f.id} open={!!q && count <= 3}>
                <summary>{f.q}</summary>
                {f.a.map((p) => <p key={p}>{p}</p>)}
              </details>
            ))}
          </div>
        </section>
      ))}

      {count === 0 && (
        <div className="none" style={{ marginTop: 16 }}>
          <p>No answer matches "{q}". Try fewer words, or watch the tutorial.</p>
        </div>
      )}
    </div>
  );
}
