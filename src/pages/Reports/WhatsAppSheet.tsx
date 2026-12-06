import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Sheet from '../../components/ui/Sheet';
import { useUIStore } from '../../store';
import { contacts, type ReportHtmlOptions } from '../../lib/api';
import { periodDates, periodLabel, reportFileName, type PeriodState } from '../../lib/reportPeriod';
import { DEFAULT_REPORT, shareReport } from '../../lib/shareReport';
import { contactPickerAvailable, pickContact, type PickedContact } from '../../lib/shareNative';
import { normalizePhone, phoneLabel } from '../../lib/phone';
import { today } from '../../lib/format';
import { entryErrorMessage } from '../../lib/entryErrors';
import type { Contact } from '../../types';

interface WhatsAppSheetProps {
  open: boolean;
  onClose: () => void;
  /** Defaults to this month (the global WhatsApp sheet). */
  period?: PeriodState;
  options?: ReportHtmlOptions;
  /** Preselect a saved contact (from the contact's own sheet). */
  contactId?: string;
}

/** Who the report goes to: a saved contact, or a picked / typed one that is saved on send (HIS-76). */
type Target = { kind: 'saved'; contact: Contact } | { kind: 'new'; name: string; phone: string };

const thisMonth = (): PeriodState => { const d = today(); return { kind: 'month', date: d, ...periodDates('month', d) }; };

/**
 * SH-01 / AT-09: one Send builds the report file and opens that person's WhatsApp chat with it
 * attached; the user taps Send in WhatsApp. The share is recorded as "started" (CT-06).
 */
export default function WhatsAppSheet({ open, onClose, period: given, options = DEFAULT_REPORT, contactId }: WhatsAppSheetProps) {
  const { showToast } = useUIStore();
  const qc = useQueryClient();
  const [fallback] = useState(thisMonth);
  const period = given ?? fallback;
  const [target, setTarget] = useState<Target | null>(null);
  const [search, setSearch] = useState('');
  const [typing, setTyping] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [sending, setSending] = useState(false);

  const { data: saved = [] } = useQuery<Contact[]>({ queryKey: ['contacts', search], queryFn: () => contacts.list(search), enabled: open });
  const pre = contactId && !target ? saved.find((c) => c.id === contactId) : undefined;
  const chosen: Target | null = target ?? (pre ? { kind: 'saved', contact: pre } : null);

  const label = periodLabel(period);
  const pages = options.pages.length;
  const typedPhone = normalizePhone(newPhone);

  async function fromPhone() {
    const r: PickedContact = await pickContact().catch(() => ({ cancelled: true }));
    if (r.cancelled || !r.phone) return;
    const phone = normalizePhone(r.phone);
    const known = phone ? saved.find((c) => c.phone === phone) : undefined;
    if (known) { setTarget({ kind: 'saved', contact: known }); return; }
    setTyping(true); setNewName(r.name ?? ''); setNewPhone(r.phone);   // check the number first
    if (!phone) showToast('That number is not a WhatsApp number. Check it below.');
  }

  function useTyped() {
    if (!newName.trim() || !typedPhone) return;
    const known = saved.find((c) => c.phone === typedPhone);
    setTarget(known ? { kind: 'saved', contact: known } : { kind: 'new', name: newName.trim(), phone: typedPhone });
    setTyping(false);
  }

  async function send(t: Target | null) {
    setSending(true);
    try {
      const name = t ? (t.kind === 'saved' ? t.contact.name : t.name) : '';
      const phone = t ? (t.kind === 'saved' ? t.contact.phone : t.phone) : undefined;
      const r = await shareReport(period, options, {
        caption: `HisabDoot report · ${label}` + (name ? ` for ${name}` : ''),
        whatsapp: !!t, phone,
      });
      if (r === 'cancelled') return;
      if (t) {
        await contacts.shareTo(t.kind === 'saved' ? { contact_id: t.contact.id } : { name: t.name, phone: t.phone }, { period: label, pages });
        void qc.invalidateQueries({ queryKey: ['contacts'] });
      }
      onClose();
      showToast(r === 'downloaded' ? 'Report downloaded.'
        : t ? `Share started with ${name}. Tap Send in WhatsApp.` : 'Report ready to send.');
    } catch (e) {
      showToast(entryErrorMessage(e, 'Could not make the report.'));
    } finally { setSending(false); }
  }

  const isOn = (c: Contact) => chosen?.kind === 'saved' && chosen.contact.id === c.id;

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

      <div className="acts">
        {contactPickerAvailable() && <button className="btn sm ghost" onClick={() => void fromPhone()}>Pick from phone</button>}
        <button className="btn sm ghost" onClick={() => setTyping((v) => !v)}>New number</button>
      </div>

      {typing && (
        <div className="card">
          <label className="f">Name<input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Name" /></label>
          <label className="f">WhatsApp number
            <input type="tel" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="98765 43210" />
          </label>
          {newPhone && !typedPhone && <p className="err">Enter 10 digits for India, or + and the country code.</p>}
          {typedPhone && <p className="muted">Saved as {phoneLabel(typedPhone)}</p>}
          <button className="btn sm" disabled={!newName.trim() || !typedPhone} onClick={useTyped}>Use this contact</button>
        </div>
      )}

      {chosen?.kind === 'new' && (
        <div className="card">
          <div className="row on" style={{ pointerEvents: 'none' }}>
            <span className="av">{chosen.name.charAt(0).toUpperCase()}</span>
            <span className="mid"><b>{chosen.name}</b><small>{phoneLabel(chosen.phone)} · will be saved to Contacts</small></span>
            <span style={{ color: 'var(--brand)', fontWeight: 700 }}>✓</span>
          </div>
        </div>
      )}

      <div className="sh"><span className="muted">Saved contacts</span></div>
      <input className="search" type="search" placeholder="Search name or number" value={search}
        aria-label="Search contacts" onChange={(e) => setSearch(e.target.value)} />
      {saved.length > 0 ? (
        <div className="list">
          {saved.map((c) => (
            <button key={c.id} className={'row' + (isOn(c) ? ' on' : '')}
              onClick={() => setTarget(isOn(c) ? null : { kind: 'saved', contact: c })}>
              <span className="av">{c.name.charAt(0).toUpperCase()}</span>
              <span className="mid"><b>{c.name}</b><small>{phoneLabel(c.phone)}</small></span>
              {isOn(c) && <span style={{ color: 'var(--brand)', fontWeight: 700 }}>✓</span>}
            </button>
          ))}
        </div>
      ) : (
        <p className="none">{search ? 'No contact found.' : 'No saved contacts yet. Pick one from the phone or type a number.'}</p>
      )}

      <p className="muted">WhatsApp opens the chat with the report attached. Tap Send there.</p>
      <div className="sfoot">
        <button className="btn wa wide" disabled={!chosen || sending} onClick={() => void send(chosen)}>
          {sending ? 'Making the report…' : `Send to ${chosen ? (chosen.kind === 'saved' ? chosen.contact.name : chosen.name) : '…'}`}
        </button>
        <button className="btn ghost wide" disabled={sending} onClick={() => void send(null)}>Share to another app</button>
      </div>
    </Sheet>
  );
}
