import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Sheet } from '../ui';
import { settings, categories } from '../../lib/api';
import { fmt, dLabel, mLabel } from '../../lib/format';
import { finishPick, usePickerStore } from '../../store/security';

/**
 * 13 Dec 2026: after the password the user picks which hidden things to show: hidden items
 * (their entries come with them) and hidden entries one by one, or all of them at once.
 */
export default function RevealPickerSheet() {
  const open = usePickerStore((s) => s.open);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  useEffect(() => { if (open) setPicked(new Set()); }, [open]);

  const idx = useQuery({
    queryKey: ['hidden-index'],
    queryFn: () => settings.hiddenIndex(),
    enabled: open,
    staleTime: 0,
    gcTime: 0,               // decrypted names never stay in the cache
  });
  const cats = useQuery({ queryKey: ['categories'], queryFn: () => categories.list(), enabled: open });
  const catName = (id: string | null) => cats.data?.find((c) => c.id === id)?.name ?? '';

  const toggle = (k: string) => setPicked((p) => {
    const n = new Set(p);
    if (n.has(k)) n.delete(k); else n.add(k);
    return n;
  });

  const items = idx.data?.items ?? [];
  const entries = idx.data?.entries ?? [];
  const none = idx.isSuccess && items.length === 0 && entries.length === 0;

  return (
    <Sheet open={open} onClose={() => finishPick(undefined)} title="Show hidden">
      {/* closed sheets stay in the page: decrypted names are drawn only while open */}
      {open && idx.isLoading && <p className="none">Loading…</p>}
      {open && idx.isError && <p className="err">Could not load hidden entries. Try again.</p>}
      {open && none && <p className="note">Nothing is hidden.</p>}
      {open && idx.isSuccess && !none && (
        <>
          <p className="note">Pick what to show. Everything else stays hidden.</p>
          {items.length > 0 && <div className="sh"><h3>Hidden items</h3></div>}
          <div className="list">
            {items.map((i) => (
              <label className="row" key={i.key} style={{ cursor: 'pointer' }}>
                <input type="checkbox" checked={picked.has(i.key)} onChange={() => toggle(i.key)}
                  aria-label={`Show ${i.name}`} />
                <span className="mid">
                  <b>{i.name}</b>
                  <small>{mLabel(i.month_key)} · estimate {fmt(i.budget_paise)} · {i.entries} entr{i.entries === 1 ? 'y' : 'ies'}</small>
                </span>
              </label>
            ))}
          </div>
          {entries.length > 0 && <div className="sh"><h3>Hidden entries</h3></div>}
          <div className="list">
            {entries.map((t) => (
              <label className="row" key={t.key} style={{ cursor: 'pointer' }}>
                <input type="checkbox" checked={picked.has(t.key)} onChange={() => toggle(t.key)}
                  aria-label={`Show entry of ${dLabel(t.date)} ${fmt(t.amount_paise)}`} />
                <span className="mid">
                  <b>{catName(t.category_id) || (t.type === 'income' ? 'Income' : 'Expense')}</b>
                  <small>{dLabel(t.date)}{t.note ? ` · ${t.note}` : ''}</small>
                </span>
                <span className={'amt ' + t.type}>{t.type === 'income' ? '+' : ''}{fmt(t.amount_paise)}</span>
              </label>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <button className="btn ghost" style={{ flex: 1 }} onClick={() => finishPick(null)}>Show all</button>
            <button className="btn" style={{ flex: 1 }} disabled={picked.size === 0}
              onClick={() => finishPick([...picked])}>
              Show selected{picked.size ? ` (${picked.size})` : ''}
            </button>
          </div>
          <p className="muted" style={{ marginTop: 8 }}>Hidden repeating entries show only with Show all.</p>
        </>
      )}
      <div style={{ height: 24 }} />
    </Sheet>
  );
}
