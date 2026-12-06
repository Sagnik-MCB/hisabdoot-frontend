import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Sheet from '../../components/ui/Sheet';
import { useUIStore } from '../../store';
import { contacts } from '../../lib/api';
import { periodDates, periodLabel, reportFileName, type PeriodState } from '../../lib/reportPeriod';
import { today } from '../../lib/format';
import { DEFAULT_REPORT, shareReport } from '../../lib/shareReport';
import type { ReportHtmlOptions } from '../../lib/api';
import { entryErrorMessage } from '../../lib/entryErrors';
import type { Contact } from '../../types';

interface WhatsAppSheetProps {
  open: boolean;
  onClose: () => void;
  /** Defaults to this month (the global WhatsApp sheet). */
  period?: PeriodState;
  options?: ReportHtmlOptions;
}

/** Share the report file with a saved contact through the phone's share sheet (pick WhatsApp there). */
const thisMonth = (): PeriodState => { const d = today(); return { kind: 'month', date: d, ...periodDates('month', d) }; };

export default function WhatsAppSheet({ open, onClose, period: given, options = DEFAULT_REPORT }: WhatsAppSheetProps) {
  const [fallback] = useState(thisMonth);
  const period = given ?? fallback;
  const { showToast, setTab, setSub } = useUIStore();
  const [selected, setSelected] = useState<Contact | null>(null);
  const [sending, setSending] = useState(false);
  const { data: savedContacts = [] } = useQuery<Contact[]>({ queryKey: ['contacts'], queryFn: () => contacts.list(), enabled: open });

  const label = periodLabel(period);
  const pages = options.pages.length;

  async function send(c: Contact | null) {
    setSending(true);
    try {
      const caption = `HisabDoot report · ${label}` + (c ? ` for ${c.name}` : '');
      const r = await shareReport(period, options, caption);
      if (r === 'cancelled') return;
      if (c) await contacts.recordShare(c.id, { period: label, pages }).catch(() => undefined);
      onClose();
      showToast(r === 'downloaded' ? 'Report downloaded.' : 'Report ready to send.');
    } catch (e) {
      showToast(entryErrorMessage(e, 'Could not make the report.'));
    } finally { setSending(false); }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Share on WhatsApp">
      <div className="card">
        <div className="row" style={{ pointerEvents: 'none' }}>
          <span className="av" style={{ background: '#25D366', color: '#fff', fontSize: 18 }}>📄</span>
          <span className="mid">
            <b>{reportFileName(label)}</b>
            <small>{pages} page{pages !== 1 ? 's' : ''} · opens in any browser, offline</small>
          </span>
        </div>
      </div>

      {savedContacts.length > 0 ? (
        <>
          <div className="sh"><span className="muted">Saved contacts</span></div>
          <div className="list">
            {savedContacts.map((c) => (
              <button key={c.id} className={'row' + (selected?.id === c.id ? ' on' : '')}
                onClick={() => setSelected(selected?.id === c.id ? null : c)}>
                <span className="av">{c.name.charAt(0).toUpperCase()}</span>
                <span className="mid"><b>{c.name}</b><small>{c.phone || '—'}</small></span>
                {selected?.id === c.id && <span style={{ color: 'var(--brand)', fontWeight: 700 }}>✓</span>}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="none">
          <p>No saved contacts yet.</p>
          <button className="btn sm ghost" onClick={() => { onClose(); setTab('more'); setSub('contacts'); }}>Add a contact</button>
        </div>
      )}

      <p className="muted">Choose WhatsApp in the share sheet, then the person.</p>
      <div className="sfoot">
        <button className="btn wa wide" disabled={!selected || sending} onClick={() => void send(selected)}>
          {sending ? 'Making the report…' : `Send to ${selected ? selected.name : '…'}`}
        </button>
        <button className="btn ghost wide" disabled={sending} onClick={() => void send(null)}>Share to another app</button>
      </div>
    </Sheet>
  );
}
