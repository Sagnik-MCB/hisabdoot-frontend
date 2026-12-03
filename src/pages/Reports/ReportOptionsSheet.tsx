import { useState } from 'react';
import Sheet from '../../components/ui/Sheet';
import WhatsAppSheet from './WhatsAppSheet';
import { useQueryClient } from '@tanstack/react-query';
import { useUIStore } from '../../store';
import { requestUnlock } from '../../store/security';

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
  const { showToast } = useUIStore();
  const qc = useQueryClient();
  const incHidden = useUIStore((s) => s.reportIncHidden && s.unlocked);
  const setReportIncHidden = useUIStore((s) => s.setReportIncHidden);
  const [confirmHidden, setConfirmHidden] = useState(false);
  const [hiddenBusy, setHiddenBusy] = useState(false);

  // HD-07: including hidden entries needs a confirmation and an unlock every time it is turned on.
  function toggleHidden(on: boolean) {
    if (on) { setConfirmHidden(true); return; }
    setReportIncHidden(false);
    void qc.invalidateQueries({ queryKey: ['reports'] });
  }

  async function includeHidden() {
    setHiddenBusy(true);
    try {
      await requestUnlock({ reason: 'Unlock to include hidden entries in this report.' });
      setReportIncHidden(true);
      setConfirmHidden(false);
      await qc.invalidateQueries({ queryKey: ['reports'] });
    } catch {
      showToast('Hidden entries were not included.');
    } finally { setHiddenBusy(false); }
  }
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

  // Only what is actually known about the file: its size is not known until
  // the report is generated, so no (made-up) size is shown.
  const fileInfo = {
    name: `HisabDoot_${periodLabel.replace(/\s+/g, '_')}.pdf`,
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
            <input type="checkbox" checked={incHidden} onChange={(e) => toggleHidden(e.target.checked)} disabled={hiddenBusy} />
            <span>Include hidden entries</span>
          </label>
          {confirmHidden && (
            <div className="banner warn" role="alertdialog" aria-label="Include hidden entries?">
              <span>Hidden entries (amounts and notes) will appear in this report and in anything you share from it. You will need to unlock.</span>
              <button className="btn sm ghost" onClick={() => setConfirmHidden(false)}>Cancel</button>
              <button className="btn sm" onClick={includeHidden}>Unlock and include</button>
            </div>
          )}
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
              <p className="muted">{pageCount} page{pageCount !== 1 ? 's' : ''}</p>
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
