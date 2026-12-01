import { useUIStore } from '../../store';
import Shield from '../../components/ui/Shield';

const FEATURES = [
  { icon: '📴', text: 'Fully offline — no internet needed' },
  { icon: '🔒', text: 'Your data never leaves your device' },
  { icon: '📊', text: 'Monthly budgets with plan items' },
  { icon: '💸', text: 'Track income, expenses & transfers' },
  { icon: '🔁', text: 'Recurring entries auto-recorded' },
  { icon: '📈', text: 'Reports with charts and PDF export' },
  { icon: '☁️', text: 'Encrypted Google Drive backup' },
  { icon: '🏷️', text: 'Custom categories and subcategories' },
  { icon: '👥', text: 'Share reports via WhatsApp' },
  { icon: '🌙', text: 'Dark mode support' },
];

const PROTOTYPE_NOTES = [
  'API calls go to /api/v1 (a local FastAPI backend)',
  'WhatsApp sharing is simulated — nothing is actually sent',
  'Google Drive backup is simulated',
  'Fingerprint & face unlock are not available',
  'Alarm scheduling is simulated',
  'Pattern lock is a UI prototype',
];

export default function AboutScreen() {
  const { setSub } = useUIStore();

  return (
    <div className="flex-1 overflow-y-auto overscroll-contain pb-6">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 pt-4 pb-3">
        <button
          onClick={() => setSub(null)}
          className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[var(--page)] transition-colors text-[var(--mute)]"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path d="M13 4l-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h1 className="text-[20px] font-bold text-[var(--ink)]">About</h1>
      </div>

      {/* Hero */}
      <div className="flex flex-col items-center py-8 px-6">
        <Shield size={80} />
        <h2 className="text-[28px] font-bold text-[var(--ink)] mt-4">Hisabdoot</h2>
        <p className="text-[14px] text-[var(--mute)] mt-1 text-center">
          Your personal finance ledger — offline, private, and simple.
        </p>
        <p className="text-[16px] text-[var(--brand)] mt-2 font-medium">हिसाबदूत</p>
        <p className="text-[12px] text-[var(--mute)] mt-1">
          হিসাবদূত (hisāb = accounts, dūt = messenger)
        </p>
      </div>

      {/* Version */}
      <div className="mx-4 mb-4 bg-[var(--page)] border border-[var(--line)] rounded-xl px-4 py-2.5 flex items-center justify-between">
        <span className="text-[13px] text-[var(--mute)]">Version</span>
        <span className="text-[13px] font-semibold text-[var(--ink)]">1.0.0 (prototype)</span>
      </div>

      {/* Features list */}
      <div className="mx-4 mb-4 bg-[var(--card)] border border-[var(--line)] rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--line)]">
          <p className="text-[13px] font-semibold text-[var(--ink)]">Features</p>
        </div>
        <div className="divide-y divide-[var(--line)]">
          {FEATURES.map((f) => (
            <div key={f.text} className="flex items-center gap-3 px-4 py-2.5">
              <span className="text-[18px] flex-shrink-0">{f.icon}</span>
              <span className="text-[13px] text-[var(--ink)]">{f.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Prototype notes */}
      <div className="mx-4 bg-[var(--amtint)] border border-[var(--amber)] rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--amber)]">
          <p className="text-[13px] font-semibold text-[var(--ink)]">What this prototype simulates</p>
        </div>
        <div className="px-4 py-3">
          {PROTOTYPE_NOTES.map((note) => (
            <div key={note} className="flex items-start gap-2 mb-1.5">
              <span className="text-[var(--amber)] mt-0.5">•</span>
              <span className="text-[12px] text-[var(--ink)]">{note}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Copyright */}
      <p className="text-center text-[11px] text-[var(--mute)] mt-6">
        © 2026 Hisabdoot. No ads. No sign-up. No tracking.
      </p>
    </div>
  );
}
