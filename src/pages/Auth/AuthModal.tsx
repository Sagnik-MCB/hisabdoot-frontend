import { useEffect } from 'react';
import { useSecurityStore, resolveUnlock, cancelUnlock } from '../../store/security';
import { useUIStore } from '../../store';
import UnlockPanel from '../../components/security/UnlockPanel';
import { useBackClose } from '../../lib/back';

/**
 * Unlock dialog, shown whenever something calls requestUnlock() (hidden entries,
 * lock settings, backups, a 403 unlock_required from the server). While the whole
 * app is locked, the LockScreen renders the same panel inline instead.
 */
export default function AuthModal() {
  const req = useSecurityStore((s) => s.request);
  const appLocked = useUIStore((s) => s.appLocked);

  useBackClose(!!req && !appLocked, cancelUnlock);

  useEffect(() => {
    if (!req || appLocked) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') cancelUnlock(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [req, appLocked]);

  if (!req || appLocked) return null;

  return (
    <>
      <div className="scrim dim" style={{ position: 'fixed', zIndex: 60 }} onClick={cancelUnlock} aria-hidden="true" />
      <div className="modal" role="dialog" aria-modal="true" aria-label="Unlock Hisabdoot"
        style={{ position: 'fixed', zIndex: 61, maxWidth: 400, margin: '0 auto' }}>
        <UnlockPanel key={req.id} reason={req.reason} needDek={req.needDek} onSuccess={resolveUnlock} onCancel={cancelUnlock} />
      </div>
    </>
  );
}
