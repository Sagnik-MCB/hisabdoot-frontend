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
      <div className="pb-6">
        {/* Avatar + info */}
        <div className="flex flex-col items-center pt-4 pb-5">
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center mb-3"
            style={{ background: contact.avatar_color || 'var(--tint)' }}
          >
            <span className="text-[28px] font-bold text-white">
              {contact.name.charAt(0).toUpperCase()}
            </span>
          </div>
          <p className="text-[18px] font-bold text-[var(--ink)]">{contact.name}</p>
          {contact.phone && (
            <p className="text-[14px] text-[var(--mute)] mt-0.5">{contact.phone}</p>
          )}
        </div>

        {/* Action buttons */}
        <div className="px-4 flex gap-2 mb-4">
          <Button variant="wa" onClick={handleShareReport} className="flex-1">
            Share report
          </Button>
          <Button variant="ghost" onClick={() => { onClose(); onEdit(contact); }} className="flex-1">
            Edit
          </Button>
          <Button
            variant="danger"
            onClick={handleDelete}
            disabled={deleting}
          >
            {deleting ? '…' : 'Delete'}
          </Button>
        </div>

        {/* Share history */}
        {contact.history && contact.history.length > 0 && (
          <div>
            <p className="px-4 py-2 text-[11px] font-semibold text-[var(--mute)] uppercase tracking-wide">
              Share history
            </p>
            <div className="bg-[var(--card)] border-y border-[var(--line)] divide-y divide-[var(--line)]">
              {contact.history.map((h) => (
                <div key={h.id} className="px-4 py-3 flex items-center justify-between">
                  <div>
                    <p className="text-[13px] text-[var(--ink)]">
                      Report shared
                    </p>
                    <p className="text-[11px] text-[var(--mute)]">{dFull(h.date)}</p>
                  </div>
                  <span
                    className={`text-[12px] font-medium px-2 py-0.5 rounded-full ${
                      h.direction === 'lent'
                        ? 'bg-[var(--tint)] text-[var(--pos)]'
                        : 'bg-red-50 text-[var(--neg)]'
                    }`}
                  >
                    {h.direction}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {(!contact.history || contact.history.length === 0) && (
          <div className="px-4 py-6 text-center text-[13px] text-[var(--mute)]">
            No share history yet.
          </div>
        )}
      </div>
    </Sheet>
  );
}
