import { useUIStore } from '../../store';
import Shield from '../../components/ui/Shield';

export default function LockScreen() {
  const { setUnlocked, setAppLocked, setSheet } = useUIStore();

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 32px', background: 'linear-gradient(160deg, var(--brand) 0%, #054D3C 100%)' }}>
      <Shield size={80} />
      <h1 style={{ fontSize: 26, fontWeight: 800, color: '#fff', margin: '24px 0 8px', textAlign: 'center' }}>Hisabdoot is locked</h1>
      <p style={{ color: 'rgba(255,255,255,.6)', fontSize: 14, textAlign: 'center', marginBottom: 48 }}>
        Enter your password or pattern to unlock
      </p>
      <button
        onClick={() => setSheet({ type: 'auth', data: { reason: 'unlock' } })}
        style={{ width: '100%', maxWidth: 280, background: 'rgba(255,255,255,.2)', color: '#fff', border: 'none', borderRadius: 16, padding: '16px', fontSize: 16, fontWeight: 700, cursor: 'pointer' }}
      >
        Unlock
      </button>
      <button
        onClick={() => { setUnlocked(true); setAppLocked(false); }}
        style={{ marginTop: 16, background: 'none', border: 'none', color: 'rgba(255,255,255,.5)', fontSize: 13, cursor: 'pointer' }}
      >
        Quick unlock (prototype)
      </button>
    </div>
  );
}
