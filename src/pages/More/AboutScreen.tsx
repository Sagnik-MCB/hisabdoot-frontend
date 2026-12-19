import { useUIStore } from '../../store';
import Shield from '../../components/ui/Shield';


export default function AboutScreen() {
  const { setSub } = useUIStore();

  return (
    <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
      <div className="shead">
        <button className="hbtn" onClick={() => setSub(null)} aria-label="Back">‹</button>
        <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>About</h2>
      </div>
      <div className="card center">
        <Shield size={120} className="about-logo" />
        <h3>Hisabdoot</h3>
        <p>Know your money. Stay in control.</p>
      </div>
      <div className="card">
        <ul>
          <li>Entry, calculations, alerts, reports and report files work offline.</li>
          <li>No ads, no tracking, no account sign-up.</li>
          <li>Amounts are stored as whole paise.</li>
          <li>Every saved entry is written to storage at once.</li>
          <li>Encrypted backup to your own Google Drive, once a day (More → Backup and restore).</li>
        </ul>
      </div>
    </div>
  );
}
