import { useEffect, useRef, useState, type RefObject } from 'react';
import { useQuery } from '@tanstack/react-query';
import { transactions, type EntryPreview } from '../../lib/api';
import { fmt } from '../../lib/format';
import { shrinkPhoto } from '../../lib/photo';
import type { Transaction } from '../../types';
import { allowAway } from '../../store/security';

// ─── HIS-79: bill photo ──────────────────────────────────────────────────────

export interface PhotoState {
  /** A new photo picked in this sheet (JPEG data URL, already shrunk), not yet uploaded. */
  added: string | null;
  /** The saved photo is to be removed. */
  removed: boolean;
}
export const NO_PHOTO_CHANGE: PhotoState = { added: null, removed: false };

export function PhotoField({ txId, hasSaved, hidden, state, onChange }: {
  txId?: string;
  hasSaved: boolean;
  hidden: boolean;
  state: PhotoState;
  onChange: (s: PhotoState) => void;
}) {
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [view, setView] = useState<string | null>(null);
  const has = !!state.added || (hasSaved && !state.removed);

  async function pick(file: File | undefined) {
    if (!file) return;
    setErr(''); setBusy(true);
    try { onChange({ added: await shrinkPhoto(file), removed: false }); }
    catch { setErr('This picture could not be used. Try another one.'); }
    finally { setBusy(false); for (const r of [camera, gallery]) if (r.current) r.current.value = ''; }
  }

  // Opening the camera or the gallery leaves the app for a moment: that must not lock it.
  function open(r: RefObject<HTMLInputElement | null>) { allowAway(); r.current?.click(); }

  async function show() {
    if (state.added) { setView(state.added); return; }
    if (!txId) return;
    setErr(''); setBusy(true);
    try {
      const url = await transactions.getPhoto(txId);
      if (url) setView(url); else setErr('No photo found.');
    } catch {
      setErr(hidden ? 'The photo of a hidden entry needs your app password.' : 'Could not load the photo.');
    } finally { setBusy(false); }
  }

  return (
    <div className="f">
      <span>Bill photo</span>
      {/* Phone check 11 Dec 2026: with capture="environment" Android's WebView opens only the camera
          (Capacitor's file chooser), so the gallery gets its own input without capture. */}
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden aria-label="Take a bill photo"
        onChange={(e) => void pick(e.target.files?.[0])} />
      <input ref={gallery} type="file" accept="image/*" hidden aria-label="Choose a bill photo from the gallery"
        onChange={(e) => void pick(e.target.files?.[0])} />
      <div className="acts">
        {has ? (
          <>
            <button type="button" className="btn sm ghost" disabled={busy} onClick={() => void show()}>📎 View photo</button>
            <button type="button" className="btn sm ghost" disabled={busy} onClick={() => open(camera)}>📷 Replace</button>
            <button type="button" className="btn sm ghost" disabled={busy} onClick={() => open(gallery)}>🖼 Replace</button>
            <button type="button" className="btn sm ghost" disabled={busy}
              onClick={() => onChange({ added: null, removed: hasSaved })}>Remove</button>
          </>
        ) : (
          busy ? <button type="button" className="btn sm ghost" disabled>Preparing…</button> : (
            <>
              <button type="button" className="btn sm ghost" onClick={() => open(camera)}>📷 Camera</button>
              <button type="button" className="btn sm ghost" onClick={() => open(gallery)}>🖼 Gallery</button>
            </>
          )
        )}
      </div>
      {state.added && <small className="muted">New photo, saved with the entry{hidden ? ' (encrypted)' : ''}.</small>}
      {state.removed && !state.added && <small className="muted">The photo will be removed when you save.</small>}
      {err && <small className="err">{err}</small>}
      {view && (
        <div role="dialog" aria-label="Bill photo" onClick={() => setView(null)}
          style={{ position: 'fixed', inset: 0, zIndex: 90, background: 'rgba(0,0,0,.88)', display: 'flex',
            flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
          <img src={view} alt="Bill photo" style={{ maxWidth: '100%', maxHeight: '85vh', borderRadius: 8 }} />
          <button type="button" className="btn sm" style={{ marginTop: 12 }} onClick={() => setView(null)}>Close</button>
        </div>
      )}
    </div>
  );
}

/**
 * Saves the photo change of an entry. The order keeps HD-11: a photo is encrypted before its
 * entry is hidden, and after unhiding it is stored plain again.
 */
export async function applyPhoto(tx: Pick<Transaction, 'id' | 'is_hidden'>, s: PhotoState, hiddenBefore: boolean, hadPhoto: boolean,
  when: 'before' | 'after'): Promise<void> {
  const hide = tx.is_hidden && !hiddenBefore;
  const unhide = !tx.is_hidden && hiddenBefore;
  if (when === 'before') {
    // before the entry is hidden, its photo must already be encrypted
    if (!hide) return;
    if (s.removed && !s.added) { await transactions.deletePhoto(tx.id); return; }
    if (s.added) { await transactions.putPhoto(tx.id, s.added, true); return; }
    if (hadPhoto) {
      const url = await transactions.getPhoto(tx.id);
      if (url) await transactions.putPhoto(tx.id, url, true);
    }
    return;
  }
  if (hide) return;   // done before
  if (s.removed && !s.added) { if (hadPhoto) await transactions.deletePhoto(tx.id); return; }
  if (s.added) { await transactions.putPhoto(tx.id, s.added, tx.is_hidden); return; }
  if (unhide && hadPhoto) {
    const url = await transactions.getPhoto(tx.id).catch(() => null);
    if (url) await transactions.putPhoto(tx.id, url, false);
  }
}

// ─── HIS-79: tags as chips ───────────────────────────────────────────────────

export function TagChips({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const known = useQuery<string[]>({ queryKey: ['tags'], queryFn: () => transactions.tags(), staleTime: 60_000 });
  const lower = new Set(tags.map((t) => t.toLowerCase()));
  const suggest = (known.data ?? []).filter((t) => !lower.has(t.toLowerCase())).slice(0, 8);
  if (!tags.length && !suggest.length) return null;
  return (
    <div className="chips" role="group" aria-label="Tags">
      {tags.map((t) => (
        <button key={t} type="button" className="chip on" aria-label={`Remove tag ${t}`}
          onClick={() => onChange(tags.filter((x) => x !== t))}>#{t} ✕</button>
      ))}
      {suggest.map((t) => (
        <button key={t} type="button" className="chip" aria-label={`Add tag ${t}`}
          onClick={() => onChange([...tags, t])}>+ {t}</button>
      ))}
    </div>
  );
}

// ─── HIS-86 (ES-07): the effect before saving, from the server ───────────────

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

const signed = (n: number) => (n === 0 ? fmt(0) : fmt(n, true));

export function useEntryPreview(body: Partial<Transaction> | null, replaceId?: string) {
  const key = useDebounced(body ? JSON.stringify(body) : '', 300);
  return useQuery<EntryPreview>({
    queryKey: ['entry-preview', key, replaceId ?? ''],
    queryFn: () => transactions.preview(JSON.parse(key) as Partial<Transaction>, replaceId),
    enabled: !!key,
    staleTime: 10_000,
    retry: false,
  });
}

/** The server's numbers once they arrive; `fallback` (the quick local estimate) until then. */
export function ServerPreview({ data, fallback }: { data: EntryPreview | undefined; fallback: React.ReactNode }) {
  if (!data) return <>{fallback}</>;
  const es = data.after.formula_es - data.before.formula_es;
  const fc = data.after.forecast_es - data.before.forecast_es;
  return (
    <div className="note" aria-live="polite" style={{ background: 'var(--page)', borderRadius: 12, padding: '10px 12px' }}>
      {data.items.map((it) => (
        <div key={it.id}>
          <b>{it.name}</b>: {fmt(Math.max(0, it.after.remaining))} left after this
          {it.after.remaining < 0 && <> (over by <b style={{ color: 'var(--neg)' }}>{fmt(-it.after.remaining)}</b>)</>}
          {it.before.limit > 0 && <>; today {it.after.today_left >= 0 ? `${fmt(it.after.today_left)} left` : `${fmt(-it.after.today_left)} over`}</>}
          {it.after.status !== it.before.status && <> · now <b>{it.after.status}</b></>}
        </div>
      ))}
      <div>
        Estimated saving <b style={{ color: es < 0 ? 'var(--neg)' : es > 0 ? 'var(--pos)' : undefined }}>{signed(es)}</b>
        {es !== 0 && ', to approve'}
        {' · '}Forecast saving <b style={{ color: fc < 0 ? 'var(--neg)' : fc > 0 ? 'var(--pos)' : undefined }}>{signed(fc)}</b>
      </div>
      <small className="muted">Nothing changes until you save.</small>
    </div>
  );
}
