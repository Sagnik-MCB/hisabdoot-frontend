import { useUIStore } from '../../store';
import { resolveUnlock } from '../../store/security';
import { auth } from '../../lib/api';
import Shield from '../../components/ui/Shield';
import UnlockPanel from '../../components/security/UnlockPanel';

/**
 * Whole-app lock (HD-08/09). The unlock UI is rendered inline (not as a global
 * sheet), so it is always reachable — including "Forgot password?".
 */
export default function LockScreen() {
  const setAppLocked = useUIStore((s) => s.setAppLocked);

  function unlocked() {
    // Opening the app does not show hidden entries; the lock button in the top bar does.
    useUIStore.getState().setUnlocked(false);
    setAppLocked(false);
    resolveUnlock();
  }

  return (
    <div className="lockscreen" style={{ flex: 1, minHeight: '100%', overflowY: 'auto' }}>
      <Shield size={96} />
      <h2 style={{ margin: '8px 0 0' }}>Hisabdoot is locked</h2>
      <p className="muted" style={{ margin: 0 }}>Know your money. Stay in control.</p>
      <div className="card" style={{ width: '100%', maxWidth: 380, textAlign: 'center', marginTop: 12 }}>
        <UnlockPanel title="Unlock" onSuccess={unlocked} autoBio />
      </div>
      <button type="button" className="link" style={{ marginTop: 12 }}
        onClick={() => { if (window.confirm('Log out of Hisabdoot on this phone?')) void auth.logout(); }}>
        Log out
      </button>
    </div>
  );
}
