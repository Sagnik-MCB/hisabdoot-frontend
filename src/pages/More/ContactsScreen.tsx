import { useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { contacts } from '../../lib/api';
import { useUIStore } from '../../store';
import { dLabel } from '../../lib/format';
import type { Contact } from '../../types';
import ContactDetailSheet from './ContactDetailSheet';
import Sheet from '../../components/ui/Sheet';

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
      <div className="card">
        <label className="f">Name *<input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Contact name" autoFocus /></label>
        <label className="f">Phone number<input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" /></label>
      </div>
      {error && <p className="err">{error}</p>}
      <button className="btn wide" onClick={handleSave} disabled={saving}>
        {saving ? 'Saving…' : contact ? 'Save changes' : 'Add contact'}
      </button>
      <div style={{ height: 32 }} />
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
      <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
        {/* Header */}
        <div className="shead">
          <button className="hbtn" onClick={() => setSub(null)} aria-label="Back">‹</button>
          <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Contacts</h2>
        </div>

        <input id="cq" className="search" type="search" placeholder="Search name or number" value={search} aria-label="Search contacts" onChange={(e) => setSearch(e.target.value)} />

        <div className="acts">
          <button className="btn sm" onClick={() => { setEditContact(undefined); setFormOpen(true); }}>+ Add contact</button>
          <button className="btn sm ghost" onClick={() => setPhoneContactsOpen(true)}>Pick from phone contacts</button>
        </div>

        {!isLoading && contactList.length === 0 && (
          <p className="none">{search ? 'No contact found.' : 'No contact yet.'}</p>
        )}

        {contactList.length > 0 && (
          <div className="list">
            {contactList.map((c) => {
              const lastShare = c.history?.[c.history.length - 1];
              return (
                <button className="row" key={c.id} onClick={() => setDetailContact(c)}>
                  <span className="av">{c.name.charAt(0)}</span>
                  <span className="mid">
                    <b>{c.name}</b>
                    <small>{c.phone ?? 'No phone'}{lastShare ? ` · last share started ${dLabel(lastShare.date)}` : ''}</small>
                  </span>
                  <span className="chev">›</span>
                </button>
              );
            })}
          </div>
        )}

        <Sheet open={phoneContactsOpen} onClose={() => setPhoneContactsOpen(false)} title="Phone contacts">
          <div style={{ paddingBottom: 24 }}>
            <p className="muted" style={{ padding: '8px 16px' }}>Sample list standing in for the phone's contacts.</p>
            <div className="list">
              {PHONE_CONTACTS.map((c) => {
                const alreadySaved = contactList.some((s) => s.phone === c.phone);
                return (
                  <button className="row" key={c.phone} onClick={() => !alreadySaved && addFromPhone.mutate(c)}>
                    <span className="av">{c.name.charAt(0)}</span>
                    <span className="mid"><b>{c.name}</b><small>{c.phone}</small></span>
                    <span className="chev">{alreadySaved ? 'Saved' : 'Add'}</span>
                  </button>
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
