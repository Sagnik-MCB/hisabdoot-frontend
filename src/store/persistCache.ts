import { Preferences } from '@capacitor/preferences';
import type { QueryClient, QueryKey } from '@tanstack/react-query';
import { mkOf, today } from '../lib/format';

/**
 * HIS-97 (NF-02): the app opens on the figures it showed last time, then refreshes them.
 * Only what the first screen needs is kept: settings, this month's plan and today's entries,
 * as the locked app shows them (hidden items and entries are never in these responses).
 * Kept per user, dropped on logout, and ignored when older than a week.
 */
const KEY = 'hd.qcache.v1';
const MAX_AGE_MS = 7 * 24 * 3600_000;

export function persistedKeys(): QueryKey[] {
  const td = today();
  // ['billing']: the plan last seen keeps the app open offline for up to a week (13 Dec 2026)
  return [['settings'], ['plan', mkOf(td)], ['transactions', 'today', td], ['billing']];
}

const same = (a: QueryKey, b: QueryKey) => JSON.stringify(a) === JSON.stringify(b);

interface Saved { user: string; at: number; entries: { key: QueryKey; data: unknown; updatedAt: number }[] }

export async function restoreQueryCache(qc: QueryClient, userId: string): Promise<void> {
  try {
    const { value } = await Preferences.get({ key: KEY });
    if (!value) return;
    const saved = JSON.parse(value) as Saved;
    if (saved.user !== userId || Date.now() - saved.at > MAX_AGE_MS) return;
    const want = persistedKeys();
    for (const e of saved.entries) {
      // the saved time keeps them stale, so each one is fetched again at once
      if (want.some((k) => same(k, e.key)) && qc.getQueryData(e.key) === undefined) {
        qc.setQueryData(e.key, e.data, { updatedAt: e.updatedAt });
      }
    }
  } catch { /* a broken cache only costs the fast start */ }
}

/** Saves the first-screen queries whenever they change (debounced). Returns the unsubscribe. */
export function persistQueryCache(qc: QueryClient, userId: string): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const save = () => {
    timer = null;
    const entries = persistedKeys().flatMap((key) => {
      const st = qc.getQueryState(key);
      return st && st.status === 'success' && st.data !== undefined ? [{ key, data: st.data, updatedAt: st.dataUpdatedAt }] : [];
    });
    void Preferences.set({ key: KEY, value: JSON.stringify({ user: userId, at: Date.now(), entries } satisfies Saved) }).catch(() => undefined);
  };
  const unsub = qc.getQueryCache().subscribe((ev) => {
    if (ev.type !== 'updated') return;
    if (!persistedKeys().some((k) => same(k, ev.query.queryKey))) return;
    if (!timer) timer = setTimeout(save, 1000);
  });
  return () => { unsub(); if (timer) clearTimeout(timer); };
}

export function clearPersistedCache(): Promise<void> {
  return Preferences.remove({ key: KEY }).catch(() => undefined);
}
