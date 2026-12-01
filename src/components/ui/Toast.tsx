import { useEffect, useRef } from 'react';
import { useUIStore } from '../../store';

export default function Toast() {
  const toast = useUIStore((s) => s.toast);
  const setToast = useUIStore((s) => s.setToast);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!toast) return;

    // Clear any existing timer
    if (timerRef.current) clearTimeout(timerRef.current);

    const duration = toast.undoFn ? 7000 : 4500;
    timerRef.current = setTimeout(() => {
      setToast(null);
    }, duration);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [toast, setToast]);

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[80px] left-1/2 -translate-x-1/2 z-50 w-[calc(100%-32px)] max-w-[400px] pointer-events-auto"
    >
      <div className="flex items-center justify-between gap-3 bg-[#1C2B34] text-white rounded-xl px-4 py-3 shadow-lg">
        <span className="text-[14px] leading-snug flex-1">{toast.msg}</span>
        {toast.undoFn && (
          <button
            onClick={() => {
              toast.undoFn?.();
              setToast(null);
            }}
            className="text-[var(--mint)] text-[13px] font-semibold flex-shrink-0 hover:text-white transition-colors"
          >
            Undo
          </button>
        )}
        <button
          onClick={() => setToast(null)}
          className="text-white/50 hover:text-white transition-colors flex-shrink-0"
          aria-label="Dismiss"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path
              d="M12 4L4 12M4 4l8 8"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
