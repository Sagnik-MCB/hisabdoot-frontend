import { useState } from 'react';
import Sheet from '../../components/ui/Sheet';
import Button from '../../components/ui/Button';
import { useUIStore } from '../../store';
import { contacts } from '../../lib/api';
import { useQuery } from '@tanstack/react-query';
import type { Contact } from '../../types';

interface FileInfo {
  name: string;
  size: string;
  pages: number;
}

interface WhatsAppSheetProps {
  open: boolean;
  onClose: () => void;
  fileInfo?: FileInfo;
}

// Simulated phone contacts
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

  function Avatar({ name }: { name: string }) {
    return (
      <div className="w-9 h-9 rounded-full bg-[var(--tint)] flex items-center justify-center flex-shrink-0">
        <span className="text-[14px] font-bold text-[var(--brand)]">
          {name.charAt(0).toUpperCase()}
        </span>
      </div>
    );
  }

  function ContactRow({
    name,
    phone,
    isSelected,
    onSelect,
  }: {
    name: string;
    phone: string;
    isSelected: boolean;
    onSelect: () => void;
  }) {
    return (
      <button
        onClick={onSelect}
        className={`w-full flex items-center gap-3 px-4 py-2.5 transition-colors ${
          isSelected ? 'bg-[var(--tint)]' : 'hover:bg-[var(--page)]'
        }`}
      >
        <Avatar name={name} />
        <div className="flex-1 text-left">
          <p className="text-[14px] font-medium text-[var(--ink)]">{name}</p>
          <p className="text-[12px] text-[var(--mute)]">{phone}</p>
        </div>
        {isSelected && (
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <circle cx="9" cy="9" r="8" fill="var(--brand)" />
            <path
              d="M5 9l3 3 5-5"
              stroke="white"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </button>
    );
  }

  return (
    <Sheet open={open} onClose={onClose} title="Share on WhatsApp">
      <div className="pb-6">
        {/* File info */}
        <div className="mx-4 mt-3 mb-4 bg-[var(--page)] border border-[var(--line)] rounded-xl px-4 py-3 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#25D366] flex items-center justify-center flex-shrink-0">
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
              <path
                d="M11 2C6.03 2 2 6.03 2 11c0 1.63.42 3.16 1.16 4.5L2 20l4.6-1.14A9 9 0 1 0 11 2Z"
                fill="white"
              />
              <path
                d="M8 8.5c.2-.6.7-1 1.2-1 .2 0 .5.1.6.3l1.1 2.3c.1.2 0 .5-.2.7l-.6.6c.5 1 1.3 1.8 2.3 2.3l.6-.6c.2-.2.5-.3.7-.2l2.3 1.1c.2.1.3.4.3.6 0 .5-.4 1-1 1.2-2.6.9-7.3-3.8-6.3-6.3Z"
                fill="#25D366"
              />
            </svg>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-medium text-[var(--ink)] truncate">{info.name}</p>
            <p className="text-[12px] text-[var(--mute)]">
              {info.size} · {info.pages} page{info.pages !== 1 ? 's' : ''}
            </p>
          </div>
        </div>

        {/* Saved contacts */}
        {savedContacts.length > 0 && (
          <div>
            <p className="px-4 pb-1 text-[11px] font-semibold text-[var(--mute)] uppercase tracking-wide">
              Saved contacts
            </p>
            {savedContacts.map((c) => (
              <ContactRow
                key={c.id}
                name={c.name}
                phone={c.phone ?? '—'}
                isSelected={selected?.name === c.name}
                onSelect={() =>
                  setSelected(
                    selected?.name === c.name ? null : { name: c.name, phone: c.phone ?? '' }
                  )
                }
              />
            ))}
          </div>
        )}

        {/* Phone contacts */}
        <div className="mt-2">
          <p className="px-4 pb-1 text-[11px] font-semibold text-[var(--mute)] uppercase tracking-wide">
            Phone contacts (simulated)
          </p>
          {PHONE_CONTACTS.map((c) => (
            <ContactRow
              key={c.phone}
              name={c.name}
              phone={c.phone}
              isSelected={selected?.phone === c.phone}
              onSelect={() =>
                setSelected(selected?.phone === c.phone ? null : c)
              }
            />
          ))}
        </div>

        {/* Send button */}
        <div className="px-4 mt-4">
          <Button
            variant="wa"
            wide
            disabled={!selected || sending}
            onClick={handleSend}
          >
            {sending ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                Sending…
              </span>
            ) : (
              <>
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                  <path
                    d="M9 1C4.58 1 1 4.58 1 9c0 1.4.37 2.73 1.01 3.88L1 17l4.17-1.01A8 8 0 1 0 9 1Z"
                    fill="#25D366"
                  />
                  <path
                    d="M6.5 7.3c.17-.5.6-.8 1-.8.17 0 .42.08.5.25l1 2c.08.17 0 .42-.17.58l-.5.5c.42.84 1.08 1.5 1.92 1.92l.5-.5c.17-.17.42-.25.58-.17l2 1c.17.08.25.33.25.5 0 .42-.33.84-.83 1-2.17.75-6.09-3.17-5.25-5.33Z"
                    fill="white"
                  />
                </svg>
                Send to {selected ? selected.name : '…'}
              </>
            )}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
