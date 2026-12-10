import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import Sheet from '../../components/ui/Sheet';
import { contacts } from '../../lib/api';
import { useUIStore } from '../../store';
import { dFull } from '../../lib/format';
import { phoneLabel } from '../../lib/phone';
import { entryErrorMessage } from '../../lib/entryErrors';
import type { Contact } from '../../types';

interface ContactDetailSheetProps {
  open: boolean;
  onClose: () => void;
  contact: Contact;
  onEdit: (c: Contact) => void;
}

/** HIS-74 / HIS-77: one contact, its share history, edit and delete. */
export default function ContactDetailSheet({ open, onClose, contact, onEdit }: ContactDetailSheetProps) {
  const qc = useQueryClient();
  const { showToast, setSheet } = useUIStore();
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    // Decision 06 Dec 2026: the share history goes with the contact.
    if (!confirm(`Delete "${contact.name}"? Its share history will be deleted too.`)) return;
    setDeleting(true);
    try {
      await contacts.delete(contact.id);
      void qc.invalidateQueries({ queryKey: ['contacts'] });
      showToast(`"${contact.name}" deleted.`);
      onClose();
    } catch (e: unknown) {
      showToast(entryErrorMessage(e, 'Could not delete the contact.'));
    } finally {
      setDeleting(false);
    }
  }

  function handleShareReport() {
    setSheet({ type: 'whatsapp', data: { contactId: contact.id } });
    onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title={contact.name}>
      <div className="mid" style={{ textAlign: 'center', padding: '12px 0' }}>
        <span className="av" style={{ display: 'inline-grid', placeItems: 'center', width: 56, height: 56, fontSize: 24, marginBottom: 6 }}>{contact.name.charAt(0)}</span>
        <p className="muted">{phoneLabel(contact.phone)}</p>
      </div>
      <div className="acts">
        <button className="btn sm wa" onClick={handleShareReport}>Share report</button>
        <button className="btn sm ghost" onClick={() => { onClose(); onEdit(contact); }}>Edit</button>
        <button className="btn sm danger ghost" onClick={handleDelete} disabled={deleting}>{deleting ? '…' : 'Delete'}</button>
      </div>
      <h3 style={{ padding: '12px 16px 4px', margin: 0 }}>Share history</h3>
      {contact.history.length === 0 ? (
        <p className="none" style={{ margin: '0 16px' }}>No report shared yet.</p>
      ) : (
        <div className="list">
          {contact.history.map((h) => (
            <div className="row" key={h.id} style={{ pointerEvents: 'none' }}>
              <span className="mid">
                <b>{h.period}</b>
                <small>{dFull(h.date)} · {h.pages} page{h.pages !== 1 ? 's' : ''}</small>
              </span>
              {/* CT-06: WhatsApp does not report delivery */}
              <span className="chip">Share started</span>
            </div>
          ))}
        </div>
      )}
      <p className="muted" style={{ padding: '8px 16px' }}>"Share started" means WhatsApp was opened with the report. WhatsApp does not tell the app if it was sent.</p>
      <div style={{ height: 24 }} />
    </Sheet>
  );
}
