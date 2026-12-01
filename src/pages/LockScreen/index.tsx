import { useUIStore } from '../../store';
import Shield from '../../components/ui/Shield';

export default function LockScreen() {
  const { setUnlocked, setAppLocked, setSheet } = useUIStore();

  function handleUnlock() {
    // Open auth modal to handle unlock
    setSheet({ type: 'auth', data: { reason: 'unlock' } });
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-8 py-12"
      style={{ background: 'linear-gradient(160deg, var(--brand) 0%, #054D3C 100%)' }}
    >
      <Shield size={80} />
      <h1 className="text-[28px] font-bold text-white mt-6 mb-2">Hisabdoot is locked</h1>
      <p className="text-white/60 text-[14px] text-center mb-12">
        Enter your password or pattern to unlock
      </p>

      <button
        onClick={handleUnlock}
        className="w-full max-w-[280px] bg-white/20 hover:bg-white/30 active:bg-white/15 text-white text-[16px] font-semibold rounded-2xl py-4 transition-colors"
      >
        Unlock
      </button>

      <button
        onClick={() => {
          // Shortcut unlock for prototype
          setUnlocked(true);
          setAppLocked(false);
        }}
        className="mt-4 text-white/50 text-[13px] hover:text-white/70 transition-colors"
      >
        Quick unlock (prototype)
      </button>
    </div>
  );
}
