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
    <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
      <div className="shead">
        <button className="hbtn" onClick={() => setSub(null)} aria-label="Back">‹</button>
        <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>About</h2>
      </div>
      <div className="card center">
        <Shield size={120} />
        <h3>Hisabdoot</h3>
        <p>Know your money. Stay in control.</p>
        <p lang="bn">হিসাবদূত</p>
      </div>
      <div className="card">
        <ul>
          <li>Entry, calculations, alerts, reports and report files work offline.</li>
          <li>No ads, no tracking, no account sign-up.</li>
          <li>Amounts are stored as whole paise.</li>
          <li>Every saved entry is written to storage at once.</li>
        </ul>
      </div>
      <div className="card">
        <h3>What this prototype simulates</h3>
        <ul>
          <li>WhatsApp sharing is simulated — nothing is actually sent.</li>
          <li>Google Drive backup is simulated.</li>
          <li>Fingerprint and face unlock are not available.</li>
          <li>Alarm scheduling is simulated.</li>
          <li>Pattern lock is a UI prototype.</li>
        </ul>
      </div>
    </div>
  );
}
