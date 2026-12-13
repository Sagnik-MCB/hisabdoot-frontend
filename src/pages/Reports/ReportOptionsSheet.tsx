import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import Sheet from '../../components/ui/Sheet';
import WhatsAppSheet from './WhatsAppSheet';
import { useUIStore, hiddenOnScreen } from '../../store';
import { requestUnlock, pickHidden } from '../../store/security';
import { reports, type ReportHtmlOptions } from '../../lib/api';
import { periodLabel, reportFileName, type PeriodState } from '../../lib/reportPeriod';
import { shareReport, sizeLabel } from '../../lib/shareReport';
import { entryErrorMessage } from '../../lib/entryErrors';

interface ReportOptionsSheetProps {
  open: boolean;
  onClose: () => void;
  period: PeriodState;
}

/** EX-01: the six pages of the HTML report, in file order. */
const PAGES = ['Summary', 'Income', 'Expenses', 'Trends', 'Budgets & savings', 'Transactions'];

export default function ReportOptionsSheet({ open, onClose, period }: ReportOptionsSheetProps) {
  const { showToast } = useUIStore();
  const qc = useQueryClient();
  const incHidden = useUIStore((s) => s.reportIncHidden && hiddenOnScreen(s));
  const setReportIncHidden = useUIStore((s) => s.setReportIncHidden);
  const [confirmHidden, setConfirmHidden] = useState(false);
  const [busy, setBusy] = useState<'' | 'hidden' | 'preview' | 'share'>('');
  // HIS-95: the choices are kept for the Reports screen, so its WhatsApp button sends the same file
  const options: ReportHtmlOptions = useUIStore((s) => s.reportOptions);
  const setOptions = useUIStore((s) => s.setReportOptions);
  const filters = useUIStore((s) => s.reportFilters);
  const pages = new Set(options.pages);
  const leaveAmounts = options.hide_amounts;
  const leaveNotes = options.hide_notes;
  const setLeaveAmounts = (v: boolean) => setOptions({ ...options, hide_amounts: v });
  const setLeaveNotes = (v: boolean) => setOptions({ ...options, hide_notes: v });
  const [preview, setPreview] = useState<{ html: string; filename: string } | null>(null);
  const [full, setFull] = useState(false);
  const [waOpen, setWaOpen] = useState(false);

  const label = periodLabel(period);
  const key = JSON.stringify([period, options, incHidden, filters]);
  useEffect(() => { setPreview(null); }, [key]);           // options changed: the preview is stale

  // HD-07 (decision 06 Dec 2026): including hidden data needs a confirmation and the password or
  // biometric every time it is turned on, even when the app is already unlocked.
  function toggleHidden(on: boolean) {
    if (on) { setConfirmHidden(true); return; }
    setReportIncHidden(false);
    void qc.invalidateQueries({ queryKey: ['reports'] });
  }

  async function includeHidden() {
    setBusy('hidden');
    try {
      await requestUnlock({ force: true, needDek: true, reason: 'Enter your app password or use your fingerprint to include hidden entries in this report.' });
      // 13 Dec 2026: the report includes only the hidden things the user picks
      if (!(await pickHidden())) throw new Error('nothing picked');
      setReportIncHidden(true);
      setConfirmHidden(false);
      await qc.invalidateQueries({ queryKey: ['reports'] });
    } catch {
      showToast('Hidden entries were not included.');
    } finally { setBusy(''); }
  }

  function togglePage(i: number) {
    const next = new Set(pages);
    if (next.has(i)) next.delete(i); else next.add(i);
    setOptions({ ...options, pages: [...next].sort((a, b) => a - b) });
  }

  async function showPreview() {
    setBusy('preview');
    try { setPreview(await reports.getHtml(period, options)); }
    catch (e) { showToast(entryErrorMessage(e, 'Could not make the report.')); }
    finally { setBusy(''); }
  }

  async function share() {
    setBusy('share');
    try {
      const r = await shareReport(period, options, { caption: `HisabDoot report · ${label}` });
      if (r === 'downloaded') showToast('Report downloaded.');
    } catch (e) { showToast(entryErrorMessage(e, 'Could not make the report.')); }
    finally { setBusy(''); }
  }

  const hasPages = pages.size > 0;
  const size = preview ? sizeLabel(new TextEncoder().encode(preview.html).length) : null;

  return (
    <>
      <Sheet open={open} onClose={onClose} title="Report options">
        <p className="muted">Period: {label}</p>
        {(filters.cat || filters.acc || filters.tag) && (
          <p className="muted">The report filter on the Reports screen applies to this file too.</p>
        )}
        <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
          <legend style={{ fontSize: 12, fontWeight: 600, color: 'var(--mute)', padding: '0 0 4px' }}>Pages to include</legend>
          <div className="grid2">
            {PAGES.map((name, i) => (
              <label className="chk" key={name}>
                <input type="checkbox" checked={pages.has(i)} onChange={() => togglePage(i)} />
                <span>{name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
          <legend style={{ fontSize: 12, fontWeight: 600, color: 'var(--mute)', padding: '0 0 4px' }}>Options</legend>
          <label className="chk"><input type="checkbox" checked={leaveAmounts} onChange={(e) => setLeaveAmounts(e.target.checked)} /><span>Leave amounts out</span></label>
          <label className="chk"><input type="checkbox" checked={leaveNotes} onChange={(e) => setLeaveNotes(e.target.checked)} /><span>Leave notes out</span></label>
          <label className="chk">
            <input type="checkbox" checked={incHidden} onChange={(e) => toggleHidden(e.target.checked)} disabled={busy === 'hidden'} />
            <span>Include hidden entries</span>
          </label>
          {confirmHidden && (
            <div className="banner warn" role="alertdialog" aria-label="Include hidden entries?">
              <span>Hidden entries, their amounts, names and notes will appear in this report and in any file you share from it. Your app password or fingerprint is needed.</span>
              <button className="btn sm ghost" onClick={() => setConfirmHidden(false)}>Cancel</button>
              <button className="btn sm" disabled={busy === 'hidden'} onClick={() => void includeHidden()}>Confirm and include</button>
            </div>
          )}
          <p className="muted">Left-out data is not in the file at all, not just covered.</p>
        </fieldset>

        {hasPages && (
          <>
            <div className="sh">
              <span className="muted">{preview ? `${preview.filename} · ${size}` : reportFileName(label)}</span>
              <button className="btn sm ghost" disabled={busy === 'preview'} onClick={() => void showPreview()}>
                {busy === 'preview' ? 'Making…' : preview ? 'Refresh preview' : 'Preview'}
              </button>
            </div>
            {preview && (
              <>
                {/* Scripts are blocked here (sandbox): the report must work without them (AT-08). */}
                <iframe title="Report preview" sandbox="" srcDoc={preview.html}
                  style={{ width: '100%', height: '65vh', minHeight: 420, border: '1px solid var(--line)', borderRadius: 16, background: '#fff' }} />
                <button className="btn sm ghost" onClick={() => setFull(true)}>Full screen preview</button>
              </>
            )}
            <div className="acts">
              <button className="btn sm" disabled={busy === 'share'} onClick={() => void share()}>
                {busy === 'share' ? 'Making…' : 'Save or share file'}
              </button>
            </div>
          </>
        )}
        <div className="sfoot">
          <button className="btn wa wide" disabled={!hasPages} onClick={() => setWaOpen(true)}>Share on WhatsApp</button>
        </div>
      </Sheet>

      <WhatsAppSheet open={waOpen} onClose={() => setWaOpen(false)} period={period} options={options} />

      {full && preview && (
        // HIS-95: the file as it will look, over the whole screen
        <div role="dialog" aria-label="Report preview" style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'var(--page)', display: 'flex', flexDirection: 'column' }}>
          <div className="sh" style={{ padding: '10px 12px' }}>
            <span className="muted">{preview.filename} · {size}</span>
            <button className="btn sm" onClick={() => setFull(false)}>Close</button>
          </div>
          <iframe title="Report preview, full screen" sandbox="" srcDoc={preview.html} style={{ flex: 1, width: '100%', border: 0, background: '#fff' }} />
        </div>
      )}
    </>
  );
}
