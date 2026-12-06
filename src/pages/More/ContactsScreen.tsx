import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { contacts } from '../../lib/api';
import { useUIStore } from '../../store';
import { dLabel } from '../../lib/format';
import { normalizePhone, phoneLabel } from '../../lib/phone';
import { contactPickerAvailable, pickContact } from '../../lib/shareNative';
import { entryErrorMessage } from '../../lib/entryErrors';
import type { Contact } from '../../types';
import ContactDetailSheet from './ContactDetailSheet';
import Sheet from '../../components/ui/Sheet';

/** Add or edit one contact. The number is required and checked as it is typed (HIS-73). */
function ContactFormSheet({ open, onClose, contact, initial }: {
  open: boolean;
  onClose: () => void;
  contact?: Contact;
  initial?: { name: string; phone: string };
}) {
  const qc = useQueryClient();
  const { showToast } = useUIStore();
  const [name, setName] = useState(contact?.name ?? initial?.name ?? '');
  const [phone, setPhone] = useState(contact ? phoneLabel(contact.phone) : initial?.phone ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const normal = normalizePhone(phone);

  async function handleSave() {
    setError('');
    if (!name.trim()) { setError('Enter a name.'); return; }
    if (!normal) { setError('Enter a WhatsApp number: 10 digits for India, or + and the country code.'); return; }
    setSaving(true);
    try {
      if (contact) {
        await contacts.update(contact.id, { name: name.trim(), phone: normal });
        showToast('Contact updated.');
      } else {
        await contacts.create({ name: name.trim(), phone: normal });
        showToast('Contact added.');
      }
      void qc.invalidateQueries({ queryKey: ['contacts'] });
      onClose();
    } catch (e: unknown) {
      setError(entryErrorMessage(e, 'Could not save the contact.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={contact ? 'Edit contact' : 'New contact'}>
      <div className="card">
        <label className="f">Name<input type="text" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="Contact name" autoFocus /></label>
        <label className="f">WhatsApp number<input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98765 43210" /></label>
        {phone && (normal
          ? <p className="muted">Saved as {phoneLabel(normal)}</p>
          : <p className="err">10 digits for India (+91 is added), or + and the country code.</p>)}
      </div>
      {error && <p className="err">{error}</p>}
      <button className="btn wide" onClick={handleSave} disabled={saving || !name.trim() || !normal}>
        {saving ? 'Saving…' : contact ? 'Save changes' : 'Add contact'}
      </button>
      <div style={{ height: 32 }} />
    </Sheet>
  );
}

/** HIS-72..HIS-74: contacts added here or saved when a report was shared. */
export default function ContactsScreen() {
  const { setSub, showToast } = useUIStore();
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<{ contact?: Contact; initial?: { name: string; phone: string }; key: number } | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  const { data: contactList = [], isLoading, error } = useQuery<Contact[]>({
    queryKey: ['contacts', search],
    queryFn: () => contacts.list(search),
  });
  const detail = contactList.find((c) => c.id === detailId);

  async function fromPhone() {
    try {
      const r = await pickContact();
      if (r.cancelled) return;
      // The picked number is shown in the form so it can be checked before saving.
      setForm({ initial: { name: r.name ?? '', phone: r.phone ?? '' }, key: Date.now() });
    } catch {
      showToast('Could not open the phone contacts.');
    }
  }

  return (
    <>
      <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
        <div className="shead">
          <button className="hbtn" onClick={() => setSub(null)} aria-label="Back">‹</button>
          <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Contacts</h2>
        </div>

        <input id="cq" className="search" type="search" placeholder="Search name or number" value={search}
          aria-label="Search contacts" onChange={(e) => setSearch(e.target.value)} />

        <div className="acts">
          <button className="btn sm" onClick={() => setForm({ key: Date.now() })}>+ Add contact</button>
          {contactPickerAvailable() && (
            <button className="btn sm ghost" onClick={() => void fromPhone()}>Pick from phone contacts</button>
          )}
        </div>
        <p className="muted">People you share a report with are added here automatically.</p>

        {error && <p className="err">{entryErrorMessage(error, 'Could not load contacts.')}</p>}
        {!isLoading && !error && contactList.length === 0 && (
          <p className="none">{search ? 'No contact found.' : 'No contact yet.'}</p>
        )}

        {contactList.length > 0 && (
          <div className="list">
            {contactList.map((c) => {
              const last = c.history[0];          // newest first
              return (
                <button className="row" key={c.id} onClick={() => setDetailId(c.id)}>
                  <span className="av">{c.name.charAt(0)}</span>
                  <span className="mid">
                    <b>{c.name}</b>
                    <small>{phoneLabel(c.phone)}{last ? ` · last share started ${dLabel(last.date)}` : ''}</small>
                  </span>
                  <span className="chev">›</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {form && (
        <ContactFormSheet key={form.key} open onClose={() => setForm(null)} contact={form.contact} initial={form.initial} />
      )}

      {detail && (
        <ContactDetailSheet
          open
          onClose={() => setDetailId(null)}
          contact={detail}
          onEdit={(c) => setForm({ contact: c, key: Date.now() })}
        />
      )}
    </>
  );
}
