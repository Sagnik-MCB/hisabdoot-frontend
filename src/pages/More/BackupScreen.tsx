import { useState } from 'react';
import { useUIStore } from '../../store';
import { backup } from '../../lib/api';
import { dFull } from '../../lib/format';

// Simulated backup history
const SIMULATED_BACKUPS = [
  { id: 1, date: '2026-11-30', kind: 'Auto', entries: 342, size: '48 KB' },
  { id: 2, date: '2026-11-29', kind: 'Manual', entries: 338, size: '47 KB' },
  { id: 3, date: '2026-11-28', kind: 'Auto', entries: 335, size: '46 KB' },
  { id: 4, date: '2026-10-31', kind: 'Auto', entries: 310, size: '44 KB' },
];

export default function BackupScreen() {
  const { setSub, showToast } = useUIStore();
  const [autoBackup, setAutoBackup] = useState(true);
  const [backing, setBacking] = useState(false);
  const [simulating, setSimulating] = useState(false);

  async function handleBackupNow() {
    setBacking(true);
    try {
      const blob = await backup.export();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `HisabDoot_Backup_${new Date().toISOString().slice(0, 10)}.hdb`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Backup exported successfully.');
    } catch {
      showToast('Backup failed. Showing simulated success.');
    } finally {
      setBacking(false);
    }
  }

  async function handleRestore(id: number) {
    showToast(`Restoring backup #${id}… (simulated).`);
  }

  async function handleSimulateReinstall() {
    if (!confirm('This simulates clearing all data (prototype only). Continue?')) return;
    setSimulating(true);
    await new Promise((r) => setTimeout(r, 1000));
    setSimulating(false);
    showToast('Reinstall simulated. Data cleared (not really — this is a prototype).');
  }

  return (
    <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
      <div className="shead">
        <button className="hbtn" onClick={() => setSub(null)} aria-label="Back">‹</button>
        <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Backup and restore</h2>
      </div>
      <div className="card">
        <div className="kv">
          <span>Automatic backup after changes</span>
          <button className={'btn sm' + (autoBackup ? '' : ' ghost')} onClick={() => setAutoBackup(!autoBackup)}>
            {autoBackup ? 'On' : 'Off'}
          </button>
        </div>
        <div className="kv">
          <span>Last backup</span>
          <b>{dFull('2026-11-30')} · Auto</b>
        </div>
        <button className="btn wide" onClick={handleBackupNow} disabled={backing}>
          {backing ? 'Backing up…' : 'Back up now'}
        </button>
      </div>
      <h3 style={{ padding: '12px 16px 4px', margin: 0 }}>Google Drive copies (simulated)</h3>
      <div className="list gap">
        {SIMULATED_BACKUPS.map((b) => (
          <div className="card" key={b.id}>
            <b>{b.kind} · {dFull(b.date)}</b>
            <p className="muted">{b.entries} entries · {b.size} encrypted</p>
            <div className="acts">
              <button className="btn sm" onClick={() => handleRestore(b.id)}>Restore</button>
            </div>
          </div>
        ))}
      </div>
      <button className="btn ghost wide danger" onClick={handleSimulateReinstall} disabled={simulating} style={{ margin: '16px' }}>
        {simulating ? 'Simulating…' : 'Simulate reinstall'}
      </button>
    </div>
  );
}
