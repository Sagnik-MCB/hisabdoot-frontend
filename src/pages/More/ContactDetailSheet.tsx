import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import Sheet from '../../components/ui/Sheet';
import Button from '../../components/ui/Button';
import { contacts } from '../../lib/api';
import { useUIStore } from '../../store';
import { dFull } from '../../lib/format';
import type { Contact } from '../../types';

interface ContactDetailSheetProps {
  open: boolean;
  onClose: () => void;
  contact: Contact;
  onEdit: (c: Contact) => void;
}

export default function ContactDetailSheet({
  open,
  onClose,
  contact,
  onEdit,
}: ContactDetailSheetProps) {
  const qc = useQueryClient();
  const { showToast } = useUIStore();
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    if (!confirm(`Delete contact "${contact.name}"?`)) return;
    setDeleting(true);
    try {
      await contacts.delete(contact.id);
      qc.invalidateQueries({ queryKey: ['contacts'] });
      showToast(`"${contact.name}" deleted.`);
      onClose();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Failed to delete.');
    } finally {
      setDeleting(false);
    }
  }

  function handleShareReport() {
    useUIStore.getState().setSheet({ type: 'whatsapp', data: { contactName: contact.name } });
    onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title={contact.name}>
      <div className="mid" style={{ textAlign: 'center', padding: '12px 0' }}>
        <span className="av" style={{ display: 'inline-flex', width: 56, height: 56, fontSize: 24, marginBottom: 6 }}>{contact.name.charAt(0)}</span>
        {contact.phone && <p className="muted">{contact.phone}</p>}
      </div>
      <div className="acts">
        <button className="btn sm wa" onClick={handleShareReport}>Share report</button>
        <button className="btn sm ghost" onClick={() => { onClose(); onEdit(contact); }}>Edit</button>
        <button className="btn sm danger ghost" onClick={handleDelete} disabled={deleting}>{deleting ? '…' : 'Delete'}</button>
      </div>
      <h3 style={{ padding: '12px 16px 4px', margin: 0 }}>Share history</h3>
      {(!contact.history || contact.history.length === 0) ? (
        <p className="none" style={{ margin: '0 16px' }}>No share history yet.</p>
      ) : (
        <div className="list">
          {contact.history.map((h) => (
            <div className="row" key={h.id} style={{ pointerEvents: 'none' }}>
              <span className="mid">
                <b>Report shared</b>
                <small>{dFull(h.date)}</small>
              </span>
              <span className="chev" style={{ fontSize: 12 }}>{h.direction}</span>
            </div>
          ))}
        </div>
      )}
      <div style={{ height: 24 }} />
    </Sheet>
  );
}
