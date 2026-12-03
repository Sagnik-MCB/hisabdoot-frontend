import { useEffect, useState } from 'react';
import { onlineManager, useQueryClient } from '@tanstack/react-query';
import { isNetworkError } from '../../lib/api';

type NetState = 'ok' | 'offline' | 'unreachable';

/**
 * HIS-14: HisabDoot is online-only. Shows a banner when the device is offline
 * (online/offline events) or when requests fail because the server can't be
 * reached (network errors seen by React Query). Clears on the next success.
 * Must be rendered inside the QueryClientProvider (e.g. from AppBar).
 */
export default function OfflineBanner() {
  const qc = useQueryClient();
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const [unreachable, setUnreachable] = useState(false);

  useEffect(() => {
    const up = () => { setOnline(true); setUnreachable(false); };
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);

  useEffect(() => {
    const seen = (status: string | undefined, error: unknown) => {
      if (status === 'error' && isNetworkError(error)) setUnreachable(true);
      else if (status === 'success') setUnreachable(false);
    };
    const unQ = qc.getQueryCache().subscribe((e) => {
      if (e.type === 'updated') seen(e.query.state.status, e.query.state.error);
    });
    const unM = qc.getMutationCache().subscribe((e) => {
      if (e.type === 'updated' && e.mutation) seen(e.mutation.state.status, e.mutation.state.error);
    });
    return () => { unQ(); unM(); };
  }, [qc]);

  const state: NetState = !online ? 'offline' : unreachable ? 'unreachable' : 'ok';
  if (state === 'ok') return null;

  const retry = () => {
    setUnreachable(false);
    onlineManager.setOnline(navigator.onLine);
    void qc.refetchQueries({ type: 'active' });
    void qc.resumePausedMutations();
  };

  return (
    <div
      className="banner warn"
      role="status"
      aria-live="polite"
      style={{ margin: 0, borderRadius: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}
    >
      <span>
        {state === 'offline'
          ? "You're offline. HisabDoot needs internet; changes will be sent when you reconnect."
          : "Can't reach the HisabDoot server. Check your connection."}
      </span>
      {state === 'unreachable' && (
        <button type="button" className="btn sm" onClick={retry}>Retry</button>
      )}
    </div>
  );
}
