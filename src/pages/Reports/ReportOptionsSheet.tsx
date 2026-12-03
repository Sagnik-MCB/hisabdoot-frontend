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
        <p className="muted">Period: {periodLabel}</p>
        <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
          <legend style={{ fontSize: 12, fontWeight: 600, color: 'var(--mute)', padding: '0 0 4px' }}>Pages to include</legend>
          <div className="grid2">
            {PAGES.map((p) => (
              <label className="chk" key={p.id}>
                <input type="checkbox" checked={selectedPages.has(p.id)} onChange={() => togglePage(p.id)} />
                <span>{p.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
          <legend style={{ fontSize: 12, fontWeight: 600, color: 'var(--mute)', padding: '0 0 4px' }}>Options</legend>
          <label className="chk"><input type="checkbox" checked={leaveAmounts} onChange={(e) => setLeaveAmounts(e.target.checked)} /><span>Leave amounts out</span></label>
          <label className="chk"><input type="checkbox" checked={leaveNotes} onChange={(e) => setLeaveNotes(e.target.checked)} /><span>Leave notes out</span></label>
          <label className="chk">
            <input type="checkbox" disabled={!unlocked} />
            <span>Include hidden entries{!unlocked ? ' (unlock first)' : ''}</span>
          </label>
        </fieldset>
        {hasPages && (
          <>
            <p className="muted">Preview</p>
            <div style={{ width: '100%', height: 160, background: 'var(--page)', border: '1px solid var(--line)', borderRadius: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                <rect x="6" y="4" width="20" height="24" rx="3" stroke="var(--brand)" strokeWidth="1.8" />
                <line x1="10" y1="10" x2="22" y2="10" stroke="var(--brand)" strokeWidth="1.5" strokeLinecap="round" />
                <line x1="10" y1="14" x2="22" y2="14" stroke="var(--mute)" strokeWidth="1.5" strokeLinecap="round" />
                <line x1="10" y1="18" x2="18" y2="18" stroke="var(--mute)" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <p className="muted">{pageCount} page{pageCount !== 1 ? 's' : ''} · {fileSizeKB} KB</p>
            </div>
            <div className="acts">
              <button className="btn sm ghost" onClick={handleCopy}>Copy link</button>
              <button className="btn sm" onClick={handleSave}>Save PDF</button>
            </div>
          </>
        )}
        <div className="sfoot">
          <button className="btn wa wide" disabled={!hasPages} onClick={() => setWaOpen(true)}>Share on WhatsApp</button>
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
