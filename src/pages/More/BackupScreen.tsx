import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useUIStore } from '../../store';
import { useSecurityStore, requestUnlock, UnlockCancelled } from '../../store/security';
import { backup, ApiError } from '../../lib/api';
import { encryptBackup, decryptBackup } from '../../lib/crypto';
import { Sheet } from '../../components/ui';
import { today } from '../../lib/format';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/**
 * Save a file. Native (Android): write to the cache dir and open the share sheet.
 * Web: Web Share with files when available, else a normal download.
 */
async function saveFile(name: string, text: string): Promise<'shared' | 'downloaded'> {
  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    try {
      await Share.share({ title: 'Hisabdoot backup', files: [uri], dialogTitle: 'Save your encrypted backup' });
    } catch (e) {
      // User closed the share sheet without choosing a target.
      if (/cancel/i.test((e as Error)?.message ?? '')) { const a = new Error('cancelled'); a.name = 'AbortError'; throw a; }
      throw e;
    }
    return 'shared';
  }
  const blob = new Blob([text], { type: 'application/octet-stream' });
  const file = typeof File !== 'undefined' ? new File([blob], name, { type: 'application/octet-stream' }) : null;
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (file && nav.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Hisabdoot backup' });
      return 'shared';
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') throw e;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}

async function needDek(reason: string): Promise<CryptoKey> {
  await requestUnlock({ needDek: true, reason });
  const dek = useSecurityStore.getState().dek;
  if (!dek) throw new Error('Unlock with your app password to use encrypted backups.');
  return dek;
}

export default function BackupScreen() {
  const { setSub, showToast } = useUIStore();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [backing, setBacking] = useState(false);
  const [pending, setPending] = useState<File | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [err, setErr] = useState('');

  async function handleBackupNow() {
    setBacking(true); setErr('');
    try {
      const dek = await needDek('Enter your app password to create an encrypted backup.');
      const data = await backup.export();
      const file = await encryptBackup(dek, data);
      const how = await saveFile(`Hisabdoot_Backup_${today()}.hdbak`, JSON.stringify(file));
      showToast(how === 'shared' ? 'Encrypted backup ready to save.' : 'Encrypted backup downloaded.');
    } catch (e) {
      if (e instanceof UnlockCancelled || (e as Error)?.name === 'AbortError') return;
      setErr(e instanceof ApiError && e.status === 0 ? 'You are offline. Connect to the internet and try again.' : `Backup failed: ${(e as Error).message}`);
    } finally {
      setBacking(false);
    }
  }

  async function handleRestore() {
    const f = pending;
    if (!f) return;
    setRestoring(true); setErr('');
    try {
      const dek = await needDek('Enter your app password to restore a backup.');
      let parsed: unknown;
      try { parsed = JSON.parse(await f.text()); } catch { throw new Error('This is not a Hisabdoot backup file.'); }
      let data: unknown;
      try { data = await decryptBackup(dek, parsed); }
      catch (e) {
        throw new Error((e as Error).message === 'not_hdbak'
          ? 'This is not a Hisabdoot .hdbak backup file.'
          : 'This backup was made with a different key and cannot be opened with this account.');
      }
      await backup.import(data);
      await qc.invalidateQueries();
      setPending(null);
      showToast('Backup restored.');
    } catch (e) {
      if (e instanceof UnlockCancelled) return;
      setErr(e instanceof ApiError && e.status === 422 ? 'The backup file is empty or invalid. Nothing was changed.' : `Restore failed: ${(e as Error).message}`);
      setPending(null);
    } finally {
      setRestoring(false);
    }
  }

  return (
    <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
      <div className="shead">
        <button className="hbtn" onClick={() => setSub(null)} aria-label="Back">‹</button>
        <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Backup and restore</h2>
      </div>
      <div className="card">
        <h3>Encrypted backup file</h3>
        <p className="muted">Your data is always saved on the server. A backup file is an extra copy you keep yourself. It is encrypted on this phone with your own key (AES-256-GCM) and can only be restored into this account.</p>
        <button className="btn wide" onClick={handleBackupNow} disabled={backing}>
          {backing ? 'Backing up…' : 'Back up now'}
        </button>
        <button className="btn ghost wide" onClick={() => fileRef.current?.click()} disabled={restoring}>
          Restore from a file
        </button>
        <input ref={fileRef} type="file" accept=".hdbak,application/octet-stream,application/json" hidden
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { setErr(''); setPending(f); } }} />
        {err && <p className="err" role="alert">{err}</p>}
      </div>
      <div className="card">
        <div className="kv">
          <span>Google Drive backup</span>
          <small>Coming soon</small>
        </div>
        <div className="kv">
          <span>Automatic backup</span>
          <small>Coming soon</small>
        </div>
      </div>

      <Sheet open={!!pending} onClose={() => !restoring && setPending(null)} title="Restore this backup?">
        <p><b>{pending?.name}</b></p>
        <p className="muted">All your current accounts, categories, entries and plans will be replaced by the data in this file. This cannot be undone.</p>
        <div className="acts">
          <button className="btn ghost grow" onClick={() => setPending(null)} disabled={restoring}>Cancel</button>
          <button className="btn grow" onClick={handleRestore} disabled={restoring}>{restoring ? 'Restoring…' : 'Replace my data'}</button>
        </div>
      </Sheet>
    </div>
  );
}
