import { useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { contacts } from '../../lib/api';
import { useUIStore } from '../../store';
import { dLabel } from '../../lib/format';
import type { Contact } from '../../types';
import ContactDetailSheet from './ContactDetailSheet';
import Sheet from '../../components/ui/Sheet';
import Button from '../../components/ui/Button';

// Simulated phone contacts
const PHONE_CONTACTS = [
  { name: 'Aarav Shah', phone: '+91 98765 43210' },
  { name: 'Priya Mehta', phone: '+91 87654 32109' },
  { name: 'Rohit Verma', phone: '+91 76543 21098' },
  { name: 'Deepika Nair', phone: '+91 65432 10987' },
];

function ContactFormSheet({
  open,
  onClose,
  contact,
}: {
  open: boolean;
  onClose: () => void;
  contact?: Contact;
}) {
  const qc = useQueryClient();
  const { showToast } = useUIStore();
  const [name, setName] = useState(contact?.name ?? '');
  const [phone, setPhone] = useState(contact?.phone ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSave() {
    setError('');
    if (!name.trim()) { setError('Name is required.'); return; }
    setSaving(true);
    try {
      if (contact) {
        await contacts.update(contact.id, { name: name.trim(), phone: phone || undefined });
        showToast('Contact updated.');
      } else {
        await contacts.create({ name: name.trim(), phone: phone || undefined });
        showToast('Contact added.');
      }
      qc.invalidateQueries({ queryKey: ['contacts'] });
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={contact ? 'Edit contact' : 'New contact'}>
      <div className="px-4 py-4 flex flex-col gap-4 pb-8">
        <div>
          <label className="block text-[12px] font-medium text-[var(--mute)] mb-1">Name *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contact name"
            autoFocus
          />
        </div>
        <div>
          <label className="block text-[12px] font-medium text-[var(--mute)] mb-1">Phone number</label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
          />
        </div>
        {error && <p className="text-[13px] text-[var(--neg)]">{error}</p>}
        <Button wide onClick={handleSave} disabled={saving}>
          {saving ? 'Saving…' : contact ? 'Save changes' : 'Add contact'}
        </Button>
      </div>
    </Sheet>
  );
}

export default function ContactsScreen() {
  const { setSub } = useUIStore();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editContact, setEditContact] = useState<Contact | undefined>();
  const [detailContact, setDetailContact] = useState<Contact | undefined>();
  const [phoneContactsOpen, setPhoneContactsOpen] = useState(false);

  const { data: contactList = [], isLoading } = useQuery<Contact[]>({
    queryKey: ['contacts', search],
    queryFn: () => contacts.list(search || undefined),
  });

  const addFromPhone = useMutation({
    mutationFn: (c: { name: string; phone: string }) =>
      contacts.create({ name: c.name, phone: c.phone }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['contacts'] });
      useUIStore.getState().showToast('Contact added.');
    },
  });

  return (
    <>
      <div className="flex-1 overflow-y-auto overscroll-contain pb-6">
        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-4 pb-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSub(null)}
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[var(--page)] transition-colors text-[var(--mute)]"
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M13 4l-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <h1 className="text-[20px] font-bold text-[var(--ink)]">Contacts</h1>
          </div>
          <button
            onClick={() => { setEditContact(undefined); setFormOpen(true); }}
            className="text-[13px] font-semibold text-[var(--brand)] bg-[var(--tint)] px-3 py-1.5 rounded-lg"
          >
            + Add contact
          </button>
        </div>

        {/* Search */}
        <div className="px-4 mb-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search contacts…"
          />
        </div>

        {/* Pick from phone */}
        <div className="px-4 mb-3">
          <button
            onClick={() => setPhoneContactsOpen(true)}
            className="w-full flex items-center justify-center gap-2 border border-[var(--line)] bg-[var(--card)] text-[13px] text-[var(--brand)] font-medium rounded-xl py-2.5"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
              <path d="M5 8.5l2 2 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Pick from phone contacts
          </button>
        </div>

        {isLoading && (
          <div className="flex justify-center py-6">
            <div className="w-5 h-5 border-2 border-[var(--brand)] border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {/* Contact list */}
        {contactList.length > 0 && (
          <div className="bg-[var(--card)] border-y border-[var(--line)] divide-y divide-[var(--line)]">
            {contactList.map((c) => {
              const lastShare = c.history?.[c.history.length - 1];
              return (
                <button
                  key={c.id}
                  onClick={() => setDetailContact(c)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-[var(--page)] transition-colors"
                >
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{ background: c.avatar_color || 'var(--tint)' }}
                  >
                    <span className="text-[16px] font-bold text-white">
                      {c.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] font-medium text-[var(--ink)]">{c.name}</p>
                    <p className="text-[12px] text-[var(--mute)]">{c.phone ?? 'No phone'}</p>
                  </div>
                  {lastShare && (
                    <div className="text-right flex-shrink-0">
                      <p className="text-[11px] text-[var(--mute)]">
                        Last: {dLabel(lastShare.date)}
                      </p>
                    </div>
                  )}
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="text-[var(--mute)] flex-shrink-0">
                    <path d="M5 3l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              );
            })}
          </div>
        )}

        {!isLoading && contactList.length === 0 && (
          <div className="mx-4 bg-[var(--card)] border border-[var(--line)] rounded-2xl px-4 py-8 flex flex-col items-center text-center">
            <span className="text-[40px] mb-3">👥</span>
            <p className="text-[15px] font-semibold text-[var(--ink)] mb-1">No contacts yet</p>
            <p className="text-[13px] text-[var(--mute)]">
              {search ? 'No contacts match your search.' : 'Add contacts to share reports with them.'}
            </p>
          </div>
        )}

        {/* Phone contacts sheet */}
        <Sheet open={phoneContactsOpen} onClose={() => setPhoneContactsOpen(false)} title="Phone contacts">
          <div className="pb-6">
            <p className="px-4 pt-3 pb-2 text-[12px] text-[var(--mute)]">
              Simulated phone contacts. Tap to add to your saved contacts.
            </p>
            <div className="bg-[var(--card)] border-y border-[var(--line)] divide-y divide-[var(--line)]">
              {PHONE_CONTACTS.map((c) => {
                const alreadySaved = contactList.some((s) => s.phone === c.phone);
                return (
                  <div key={c.phone} className="flex items-center gap-3 px-4 py-3">
                    <div className="w-10 h-10 rounded-full bg-[var(--page)] flex items-center justify-center">
                      <span className="text-[16px] font-bold text-[var(--mute)]">
                        {c.name.charAt(0)}
                      </span>
                    </div>
                    <div className="flex-1">
                      <p className="text-[14px] font-medium text-[var(--ink)]">{c.name}</p>
                      <p className="text-[12px] text-[var(--mute)]">{c.phone}</p>
                    </div>
                    {alreadySaved ? (
                      <span className="text-[11px] text-[var(--pos)] font-medium">Added</span>
                    ) : (
                      <button
                        onClick={() => addFromPhone.mutate(c)}
                        className="text-[12px] font-semibold text-[var(--brand)] bg-[var(--tint)] px-3 py-1 rounded-lg"
                      >
                        Add
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </Sheet>
      </div>

      <ContactFormSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        contact={editContact}
      />

      {detailContact && (
        <ContactDetailSheet
          open={!!detailContact}
          onClose={() => setDetailContact(undefined)}
          contact={detailContact}
          onEdit={(c) => { setEditContact(c); setFormOpen(true); }}
        />
      )}
    </>
  );
}
