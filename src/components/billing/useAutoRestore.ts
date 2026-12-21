import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { App as CapApp } from '@capacitor/app';
import { billingApi, type BillingStatus } from '../../lib/api';
import { autoRestoreDue, billingAvailable, playRestore, restorable } from '../../lib/billing';

const KEY = 'hd_auto_restore_at';

function lastAt(userId: string): number | null {
  try {
    const v = Number(localStorage.getItem(`${KEY}:${userId}`));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch { return null; }
}
function markNow(userId: string) {
  try { localStorage.setItem(`${KEY}:${userId}`, String(Date.now())); } catch { /* private mode */ }
}

/**
 * 20 Dec 2026: on app start and each return to the app, asks Google Play for this Google
 * account's active Hisabdoot purchases and sends them to /billing/verify, so a renewal or a
 * purchase whose first verify failed opens the app by itself (rate limited: autoRestoreDue).
 * Silent: any error leaves things as they were; the Plans screen still has Restore purchase.
 * Purchase tokens go only to our server, never to the logs.
 */
export function useAutoRestore(userId: string, status: BillingStatus | undefined) {
  const qc = useQueryClient();
  const st = useRef(status);
  useEffect(() => { st.current = status; }, [status]);
  const ready = !!status && !!userId && billingAvailable();

  useEffect(() => {
    if (!ready) return;
    let busy = false;
    const run = async () => {
      if (busy || !autoRestoreDue(st.current, lastAt(userId))) return;
      busy = true;
      try {
        const list = restorable(await playRestore());
        // 21 Dec 2026: the gap starts only when Play has a purchase to send, so "nothing on Play"
        // (a free-month user) never delays the next check. Verify failures still count: no retry storm.
        if (list.length === 0) return;
        markNow(userId);
        let best: BillingStatus | null = null;
        for (const p of list) {
          try {
            const r = await billingApi.verify(p.productId!, p.purchaseToken);
            if (!best || r.state === 'active') best = r;
          } catch { /* another account's purchase, Google down, …: try the next */ }
        }
        if (best) {
          const was = st.current?.state;
          qc.setQueryData(['billing'], best);
          if (best.state === 'active' && was !== 'active') void qc.invalidateQueries();
        }
      } catch {
        /* Play not available (debug APK, no Play account): nothing to do */
      } finally {
        busy = false;
      }
    };
    void run();
    const h = CapApp.addListener('appStateChange', ({ isActive }) => { if (isActive) void run(); });
    return () => { void h.then((x) => x.remove()); };
  }, [ready, userId, qc]);
}
