import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useUIStore } from '../../store';
import { useSecurityStore, requestUnlock, UnlockCancelled } from '../../store/security';
import { Sheet } from '../../components/ui';
import {
  backupStale, backupToDrive, connectDrive, disconnectDrive, driveStatus, driveSupported,
  listBackups, restoreFromDrive, KEEP, type DriveFile, type DriveStatus,
} from '../../lib/drive';

async function needDek(reason: string): Promise<CryptoKey> {
  await requestUnlock({ needDek: true, reason });
  const dek = useSecurityStore.getState().dek;
  if (!dek) throw new Error('Unlock with your app password to use encrypted backups.');
  return dek;
}

const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

/** HIS-42 (NF-05): encrypted backup to Google Drive, daily and on demand, with restore. */
export default function DriveBackupCard() {
  const { showToast } = useUIStore();
  const qc = useQueryClient();
  const [st, setSt] = useState<DriveStatus | null>(null);
  const [busy, setBusy] = useState<'' | 'connect' | 'backup' | 'list' | 'restore'>('');
  const [err, setErr] = useState('');
  const [files, setFiles] = useState<DriveFile[] | null>(null);
  const [pick, setPick] = useState<DriveFile | null>(null);

  const refresh = () => driveStatus().then(setSt).catch(() => setSt({ email: null, last: null, lastError: null }));
  useEffect(() => { if (driveSupported()) void refresh(); }, []);

  if (!driveSupported()) {
    return (
      <div className="card">
        <h3>Google Drive backup</h3>
        <p className="muted">Google Drive backup works in the Android app.</p>
      </div>
    );
  }

  const run = async (kind: typeof busy, fn: () => Promise<void>) => {
    setBusy(kind); setErr('');
    try { await fn(); }
    catch (e) { if (!(e instanceof UnlockCancelled) && (e as Error)?.name !== 'AbortError') setErr((e as Error).message || 'Something went wrong.'); }
    finally { setBusy(''); void refresh(); }
  };

  const connect = () => run('connect', async () => {
    const email = await connectDrive();
    showToast(`Google Drive connected: ${email}`);
  });
  const backupNow = () => run('backup', async () => {
    const dek = await needDek('Enter your app password to back up to Google Drive.');
    await backupToDrive(dek);
    showToast('Encrypted backup saved to Google Drive.');
  });
  const openList = () => run('list', async () => { setFiles(await listBackups()); });
  const restore = () => run('restore', async () => {
    if (!pick) return;
    const dek = await needDek('Enter your app password to restore a backup.');
    await restoreFromDrive(dek, pick.id);
    await qc.invalidateQueries();
    setPick(null); setFiles(null);
    showToast('Backup restored.');
  });

  const stale = st?.email && backupStale(st.last);

  return (
    <div className="card">
      <h3>Google Drive backup</h3>
      {!st ? <p className="muted">Loading…</p> : !st.email ? (
        <>
          <p className="muted">Back up automatically to your own Google Drive, once a day. Backups are encrypted on this phone with your key before upload. The app can see only the files it creates.</p>
          <button className="btn wide" onClick={connect} disabled={!!busy}>{busy === 'connect' ? 'Connecting…' : 'Connect Google Drive'}</button>
        </>
      ) : (
        <>
          <div className="kv"><span>Account</span><b>{st.email}</b></div>
          <div className="kv"><span>Last backup</span><b>{st.last ? when(st.last) : 'Not yet'}</b></div>
          <p className="muted">Automatic: once a day, after you unlock with your app password. The newest {KEEP} backups are kept.</p>
          {(stale || st.lastError) && (
            <p className="err" role="alert">
              {stale ? 'No backup for more than 3 days. ' : ''}{st.lastError ? `Last attempt failed (${st.lastError}).` : ''}
            </p>
          )}
          <button className="btn wide" onClick={backupNow} disabled={!!busy}>{busy === 'backup' ? 'Backing up…' : 'Back up to Drive now'}</button>
          <button className="btn ghost wide" onClick={openList} disabled={!!busy}>{busy === 'list' ? 'Loading…' : 'Restore from Drive'}</button>
          <button className="link" onClick={() => run('', async () => { await disconnectDrive(); showToast('Google Drive disconnected'); })} disabled={!!busy}>Disconnect</button>
        </>
      )}
      {err && <p className="err" role="alert">{err}</p>}

      <Sheet open={files !== null && !pick} onClose={() => setFiles(null)} title="Backups on Google Drive">
        {files?.length === 0 && <p className="none">No backup on Google Drive yet.</p>}
        <div className="list">
          {files?.map((f) => (
            <button key={f.id} className="row" onClick={() => setPick(f)}>
              <span className="mid"><b>{when(f.createdTime)}</b><small>{f.name}</small></span>
            </button>
          ))}
        </div>
      </Sheet>
      <Sheet open={!!pick} onClose={() => busy !== 'restore' && setPick(null)} title="Restore this backup?">
        <p><b>{pick ? when(pick.createdTime) : ''}</b></p>
        <p className="muted">All your current accounts, categories, entries, plans and settings will be replaced by this backup. This cannot be undone.</p>
        <div className="acts">
          <button className="btn ghost grow" onClick={() => setPick(null)} disabled={busy === 'restore'}>Cancel</button>
          <button className="btn grow" onClick={restore} disabled={busy === 'restore'}>{busy === 'restore' ? 'Restoring…' : 'Replace my data'}</button>
        </div>
      </Sheet>
    </div>
  );
}
