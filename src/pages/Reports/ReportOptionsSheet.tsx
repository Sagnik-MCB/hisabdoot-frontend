import { useState } from 'react';
import Sheet from '../../components/ui/Sheet';
import Button from '../../components/ui/Button';
import WhatsAppSheet from './WhatsAppSheet';
import { useUIStore } from '../../store';

interface ReportOptionsSheetProps {
  open: boolean;
  onClose: () => void;
  periodLabel: string;
}

const PAGES = [
  { id: 'summary', label: 'Summary' },
  { id: 'income', label: 'Income' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'trends', label: 'Trends' },
  { id: 'budgets', label: 'Budgets & savings' },
  { id: 'transactions', label: 'Transactions' },
];

function CheckRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-3 py-2.5 cursor-pointer">
      <div
        onClick={() => onChange(!checked)}
        className={`w-5 h-5 rounded flex items-center justify-center border-2 transition-colors flex-shrink-0 ${
          checked
            ? 'bg-[var(--brand)] border-[var(--brand)]'
            : 'border-[var(--line)] bg-[var(--card)]'
        }`}
      >
        {checked && (
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path
              d="M2 6l3 3 5-5"
              stroke="white"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>
      <span className="text-[14px] text-[var(--ink)]">{label}</span>
    </label>
  );
}

export default function ReportOptionsSheet({
  open,
  onClose,
  periodLabel,
}: ReportOptionsSheetProps) {
  const { unlocked, showToast } = useUIStore();
  const [selectedPages, setSelectedPages] = useState<Set<string>>(
    new Set(['summary', 'expenses', 'trends'])
  );
  const [leaveAmounts, setLeaveAmounts] = useState(false);
  const [leaveNotes, setLeaveNotes] = useState(false);
  const [waOpen, setWaOpen] = useState(false);

  function togglePage(id: string) {
    setSelectedPages((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const pageCount = selectedPages.size;
  const hasPages = pageCount > 0;

  // Fake file info
  const fileSizeKB = 48 + pageCount * 32;
  const fileInfo = {
    name: `HisabDoot_${periodLabel.replace(/\s+/g, '_')}.pdf`,
    size: `${fileSizeKB} KB`,
    pages: pageCount,
  };

  function handleCopy() {
    showToast('Report link copied (simulated).');
  }

  function handleSave() {
    showToast('Report saved to device (simulated).');
  }

  return (
    <>
      <Sheet open={open} onClose={onClose} title="Report options">
        <div className="pb-6">
          {/* Period */}
          <div className="px-4 pt-3 pb-2">
            <span className="text-[12px] text-[var(--mute)]">Period: </span>
            <span className="text-[12px] font-semibold text-[var(--ink)]">{periodLabel}</span>
          </div>

          {/* Page checkboxes */}
          <div className="px-4 pb-2">
            <p className="text-[11px] font-semibold text-[var(--mute)] uppercase tracking-wide mb-1">
              Pages to include
            </p>
            {PAGES.map((p) => (
              <CheckRow
                key={p.id}
                label={p.label}
                checked={selectedPages.has(p.id)}
                onChange={() => togglePage(p.id)}
              />
            ))}
          </div>

          <div className="h-px bg-[var(--line)] mx-4 my-2" />

          {/* Options */}
          <div className="px-4">
            <CheckRow
              label="Leave amounts out"
              checked={leaveAmounts}
              onChange={setLeaveAmounts}
            />
            <CheckRow
              label="Leave notes out"
              checked={leaveNotes}
              onChange={setLeaveNotes}
            />
          </div>

          {/* Hidden entries */}
          <div className="px-4 mt-2">
            <button
              className="w-full text-left flex items-center justify-between py-2.5 text-[14px] text-[var(--mute)]"
              onClick={() => {
                if (!unlocked) {
                  showToast('Unlock the app first to include hidden entries.');
                }
              }}
            >
              <span>Include hidden entries {!unlocked && '(unlock needed)'}</span>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <rect x="3" y="7" width="10" height="8" rx="2" stroke="currentColor" strokeWidth="1.5" />
                <path d="M5 7V5a3 3 0 0 1 6 0v2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          {/* Preview */}
          {hasPages && (
            <>
              <div className="h-px bg-[var(--line)] mx-4 my-3" />
              <div className="px-4">
                <p className="text-[11px] font-semibold text-[var(--mute)] uppercase tracking-wide mb-2">
                  Preview
                </p>
                {/* Fake iframe preview placeholder */}
                <div className="w-full h-40 bg-[var(--page)] border border-[var(--line)] rounded-xl flex flex-col items-center justify-center gap-2">
                  <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                    <rect x="6" y="4" width="20" height="24" rx="3" stroke="var(--brand)" strokeWidth="1.8" />
                    <line x1="10" y1="10" x2="22" y2="10" stroke="var(--brand)" strokeWidth="1.5" strokeLinecap="round" />
                    <line x1="10" y1="14" x2="22" y2="14" stroke="var(--mute)" strokeWidth="1.5" strokeLinecap="round" />
                    <line x1="10" y1="18" x2="18" y2="18" stroke="var(--mute)" strokeWidth="1.5" strokeLinecap="round" />
                    <line x1="10" y1="22" x2="20" y2="22" stroke="var(--mute)" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                  <p className="text-[12px] text-[var(--mute)]">
                    {pageCount} page{pageCount !== 1 ? 's' : ''} · {fileSizeKB} KB
                  </p>
                </div>
                <div className="flex gap-2 mt-3">
                  <Button variant="ghost" sm onClick={handleCopy} className="flex-1">
                    Copy link
                  </Button>
                  <Button variant="primary" sm onClick={handleSave} className="flex-1">
                    Save PDF
                  </Button>
                </div>
              </div>
            </>
          )}

          {/* WhatsApp share */}
          <div className="px-4 mt-4">
            <Button
              variant="wa"
              wide
              disabled={!hasPages}
              onClick={() => setWaOpen(true)}
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <path
                  d="M9 1C4.58 1 1 4.58 1 9c0 1.4.37 2.73 1.01 3.88L1 17l4.17-1.01A8 8 0 1 0 9 1Z"
                  fill="#25D366"
                />
                <path
                  d="M6.5 7.3c.17-.5.6-.8 1-.8.17 0 .42.08.5.25l1 2c.08.17 0 .42-.17.58l-.5.5c.42.84 1.08 1.5 1.92 1.92l.5-.5c.17-.17.42-.25.58-.17l2 1c.17.08.25.33.25.5 0 .42-.33.84-.83 1-2.17.75-6.09-3.17-5.25-5.33Z"
                  fill="white"
                />
              </svg>
              Share on WhatsApp
            </Button>
          </div>
        </div>
      </Sheet>

      <WhatsAppSheet
        open={waOpen}
        onClose={() => setWaOpen(false)}
        fileInfo={fileInfo}
      />
    </>
  );
}
