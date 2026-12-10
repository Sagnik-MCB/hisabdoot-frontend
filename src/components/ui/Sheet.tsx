import { useEffect, useRef, type ReactNode } from 'react';
import clsx from 'clsx';
import { useBackClose } from '../../lib/back';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  title?: ReactNode;
  noPad?: boolean;
}

export default function Sheet({ open, onClose, children, title, noPad }: SheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);

  // Lock body scroll when open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  // Android back / side swipe closes the top sheet
  useBackClose(open, onClose);

  // Close on Escape key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, onClose]);

  return (
    <>
      {/* Scrim */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={clsx(
          'fixed inset-0 z-40 bg-black/40 transition-opacity duration-300',
          open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none',
        )}
      />

      {/* Sheet panel */}
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        style={{
          position: 'fixed', bottom: 0, left: '50%', transform: open ? 'translateX(-50%)' : 'translateX(-50%) translateY(100%)',
          width: '100%', maxWidth: 430,
          background: 'var(--bg)',
          borderRadius: '24px 24px 0 0',
          boxShadow: '0 -4px 32px rgba(0,0,0,0.18)',
          transition: 'transform 0.22s ease-out',
          maxHeight: '92dvh',
          display: 'flex', flexDirection: 'column',
          zIndex: 50,
        }}
      >
        {/* Drag handle */}
        <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 12, paddingBottom: 4, flexShrink: 0 }}>
          <div style={{ width: 40, height: 4, borderRadius: 2, background: 'var(--line)' }} />
        </div>

        {/* Title / shead */}
        {title && (
          <div
            className="shead"
            style={{ padding: '12px 16px 8px', flexShrink: 0 }}
          >
            <h2>{title}</h2>
            <button
              onClick={onClose}
              className="ico"
              aria-label="Close"
              style={{ fontSize: 22, fontWeight: 700, color: 'var(--mute)' }}
            >
              ✕
            </button>
          </div>
        )}

        {/* Content */}
        <div className="sheet" style={{ overflowY: 'auto', flex: 1, overscrollBehavior: 'contain', padding: noPad ? '0 0 18px' : '0 16px 18px' }}>
          {children}
        </div>
      </div>
    </>
  );
}
