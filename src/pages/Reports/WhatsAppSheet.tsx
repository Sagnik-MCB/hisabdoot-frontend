import { useState } from 'react';
import Sheet from '../../components/ui/Sheet';
import { useUIStore } from '../../store';
import { contacts } from '../../lib/api';
import { useQuery } from '@tanstack/react-query';
import type { Contact } from '../../types';

interface FileInfo { name: string; size: string; pages: number; }
interface WhatsAppSheetProps { open: boolean; onClose: () => void; fileInfo?: FileInfo; }

const PHONE_CONTACTS = [
  { name: 'Aarav Shah', phone: '+91 98765 43210' },
  { name: 'Priya Mehta', phone: '+91 87654 32109' },
  { name: 'Rohit Verma', phone: '+91 76543 21098' },
  { name: 'Deepika Nair', phone: '+91 65432 10987' },
  { name: 'Karan Patel', phone: '+91 54321 09876' },
];

export default function WhatsAppSheet({ open, onClose, fileInfo }: WhatsAppSheetProps) {
  const { showToast } = useUIStore();
  const [selected, setSelected] = useState<{ name: string; phone: string } | null>(null);
  const [sending, setSending] = useState(false);

  const { data: savedContacts = [] } = useQuery<Contact[]>({
    queryKey: ['contacts'],
    queryFn: () => contacts.list(),
  });

  const info = fileInfo ?? { name: 'HisabDoot_Report.pdf', size: '124 KB', pages: 3 };

  async function handleSend() {
    if (!selected) return;
    setSending(true);
    await new Promise((r) => setTimeout(r, 800));
    setSending(false);
    onClose();
    showToast('Share started. Simulated: nothing was sent.');
  }

  return (
    <Sheet open={open} onClose={onClose} title="Share on WhatsApp">
      {/* File info */}
      <div className="card">
        <div className="row" style={{ pointerEvents: 'none' }}>
          <span className="av" style={{ background: '#25D366', color: '#fff', fontSize: 18 }}>📄</span>
          <span className="mid">
            <b>{info.name}</b>
            <small>{info.size} · {info.pages} page{info.pages !== 1 ? 's' : ''}</small>
          </span>
        </div>
      </div>

      {/* Saved contacts */}
      {savedContacts.length > 0 && (
        <>
          <div className="sh"><span className="muted">Saved contacts</span></div>
          <div className="list">
            {savedContacts.map((c) => (
              <button key={c.id} className={'row' + (selected?.name === c.name ? ' on' : '')}
                onClick={() => setSelected(selected?.name === c.name ? null : { name: c.name, phone: c.phone ?? '' })}>
                <span className="av">{c.name.charAt(0).toUpperCase()}</span>
                <span className="mid"><b>{c.name}</b><small>{c.phone ?? '—'}</small></span>
                {selected?.name === c.name && <span style={{ color: 'var(--brand)', fontWeight: 700 }}>✓</span>}
              </button>
            ))}
          </div>
        </>
      )}

      {/* Phone contacts */}
      <div className="sh"><span className="muted">Phone contacts</span></div>
      <div className="list">
        {PHONE_CONTACTS.map((c) => (
          <button key={c.phone} className={'row' + (selected?.phone === c.phone ? ' on' : '')}
            onClick={() => setSelected(selected?.phone === c.phone ? null : c)}>
            <span className="av">{c.name.charAt(0).toUpperCase()}</span>
            <span className="mid"><b>{c.name}</b><small>{c.phone}</small></span>
            {selected?.phone === c.phone && <span style={{ color: 'var(--brand)', fontWeight: 700 }}>✓</span>}
          </button>
        ))}
      </div>

      {/* Send button */}
      <div className="sfoot">
        <button className="btn wa wide" disabled={!selected || sending} onClick={handleSend}>
          {sending ? 'Sending…' : `Send to ${selected ? selected.name : '…'}`}
        </button>
      </div>
    </Sheet>
  );
}
