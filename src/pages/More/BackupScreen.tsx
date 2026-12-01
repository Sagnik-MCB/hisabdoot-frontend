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
        <h1 className="text-[20px] font-bold text-[var(--ink)]">Backup and restore</h1>
      </div>

      {/* Auto backup toggle */}
      <div className="bg-[var(--card)] border-y border-[var(--line)] px-4 py-4 mb-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-[15px] font-medium text-[var(--ink)]">Auto backup</p>
            <p className="text-[12px] text-[var(--mute)]">Back up daily to Google Drive</p>
          </div>
          <button
            onClick={() => setAutoBackup(!autoBackup)}
            className={`w-11 h-6 rounded-full relative transition-colors ${
              autoBackup ? 'bg-[var(--brand)]' : 'bg-[var(--line)]'
            }`}
          >
            <span
              className="absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform"
              style={{ transform: autoBackup ? 'translateX(22px)' : 'translateX(2px)' }}
            />
          </button>
        </div>

        {autoBackup && (
          <div className="bg-[var(--page)] rounded-xl px-3 py-2.5">
            <p className="text-[12px] text-[var(--mute)]">Last backup</p>
            <p className="text-[13px] font-medium text-[var(--ink)]">
              {dFull('2026-11-30')} · 48 KB · 342 entries
            </p>
          </div>
        )}
      </div>

      {/* Backup now button */}
      <div className="px-4 mb-4">
        <button
          onClick={handleBackupNow}
          disabled={backing}
          className="w-full bg-[var(--brand)] text-white font-semibold text-[14px] rounded-xl py-3.5 disabled:opacity-70 active:scale-[0.98] transition-all"
        >
          {backing ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Backing up…
            </span>
          ) : (
            'Back up now'
          )}
        </button>
        <p className="text-[11px] text-[var(--mute)] text-center mt-1.5">
          Encrypted with your recovery key
        </p>
      </div>

      {/* Google Drive copies */}
      <div>
        <p className="px-4 pb-2 text-[11px] font-semibold text-[var(--mute)] uppercase tracking-wide">
          Google Drive copies
        </p>
        <div className="bg-[var(--card)] border-y border-[var(--line)] divide-y divide-[var(--line)]">
          {SIMULATED_BACKUPS.map((b) => (
            <div key={b.id} className="flex items-center gap-3 px-4 py-3">
              <div className="w-9 h-9 rounded-lg bg-[var(--tint)] flex items-center justify-center flex-shrink-0">
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                  <path d="M3 12.5L6 7.5h9l-3 5H3Z" fill="var(--brand)" opacity="0.6" />
                  <path d="M6 7.5L9 2.5h6l-3 5H6Z" fill="var(--brand)" opacity="0.8" />
                  <path d="M3 12.5H15l-3 2.5H6L3 12.5Z" fill="var(--brand)" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-medium text-[var(--ink)]">
                  {dFull(b.date)} · {b.kind}
                </p>
                <p className="text-[11px] text-[var(--mute)]">
                  {b.entries} entries · {b.size}
                </p>
              </div>
              <button
                onClick={() => handleRestore(b.id)}
                className="text-[12px] font-medium text-[var(--brand)] bg-[var(--tint)] px-2.5 py-1 rounded-lg flex-shrink-0"
              >
                Restore
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Simulate reinstall */}
      <div className="px-4 mt-6">
        <button
          onClick={handleSimulateReinstall}
          disabled={simulating}
          className="w-full border border-[var(--neg)] text-[var(--neg)] text-[13px] font-medium rounded-xl py-3 hover:bg-red-50 disabled:opacity-70 transition-colors"
        >
          {simulating ? 'Simulating…' : 'Simulate reinstall (danger)'}
        </button>
        <p className="text-[11px] text-[var(--mute)] text-center mt-1">
          Prototype only: simulates clearing all local data.
        </p>
      </div>
    </div>
  );
}
