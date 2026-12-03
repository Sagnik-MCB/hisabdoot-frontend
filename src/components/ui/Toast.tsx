import { useEffect, useRef } from 'react';
import { useUIStore } from '../../store';

export default function Toast() {
  const toast = useUIStore((s) => s.toast);
  const setToast = useUIStore((s) => s.setToast);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!toast) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    const duration = toast.undoFn ? 7000 : 4500;
    timerRef.current = setTimeout(() => { setToast(null); }, duration);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [toast, setToast]);

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed', bottom: 80, left: '50%', transform: 'translateX(-50%)',
        zIndex: 50, width: 'calc(100% - 32px)', maxWidth: 400, pointerEvents: 'auto',
      }}
    >
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
        background: '#1C2B34', color: '#fff', borderRadius: 16, padding: '12px 16px',
        boxShadow: '0 4px 16px rgba(0,0,0,.3)',
      }}>
        <span style={{ fontSize: 14, lineHeight: 1.4, flex: 1 }}>{toast.msg}</span>
        {toast.undoFn && (
          <button
            onClick={() => { toast.undoFn?.(); setToast(null); }}
            style={{ color: 'var(--brand)', fontSize: 13, fontWeight: 700, background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0 }}
          >
            Undo
          </button>
        )}
        <button
          onClick={() => setToast(null)}
          style={{ color: 'rgba(255,255,255,.5)', background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0, display: 'flex', alignItems: 'center' }}
          aria-label="Dismiss"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M12 4L4 12M4 4l8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}
