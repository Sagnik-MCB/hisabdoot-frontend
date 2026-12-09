/**
 * HIS-42 (NF-05): encrypted backup to the user's Google Drive, straight from the phone.
 *
 * - Sign-in: native Google sign-in (Android only), scope drive.file. The app can see only
 *   the files it created, nothing else in the user's Drive.
 * - Files go into a "Hisabdoot backups" folder. The content is the existing .hdbak file,
 *   encrypted on this phone with the user's own key (AES-256-GCM): Google never sees data.
 * - Automatic backup: once a day, after unlock with the app password (the key must be in
 *   memory). The newest KEEP backups are kept; older ones are deleted (decision 06 Dec 2026).
 */
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth';
import { backup } from './api';
import { encryptBackup, decryptBackup } from './crypto';
import { today } from './format';
import { allowAway } from '../store/security';

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const FOLDER_NAME = 'Hisabdoot backups';
export const KEEP = 30;
/** Show a warning when the last good automatic backup is older than this. */
export const STALE_DAYS = 3;

const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime,size';
const K = { email: 'drive.email', last: 'drive.last', lastError: 'drive.lastError', folder: 'drive.folder' };

export interface DriveFile { id: string; name: string; createdTime: string; size?: string }
export interface DriveStatus { email: string | null; last: string | null; lastError: string | null }

export const driveSupported = (): boolean => Capacitor.isNativePlatform();

// ── pure helpers (tested) ────────────────────────────────────────────────────

export function backupName(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `Hisabdoot_Backup_${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.hdbak`;
}

/** Files to delete so that only the newest `keep` remain. */
export function filesToPrune(files: DriveFile[], keep = KEEP): DriveFile[] {
  return [...files].sort((a, b) => b.createdTime.localeCompare(a.createdTime)).slice(keep);
}

/** True when an automatic backup is due today. */
export function backupDue(last: string | null, todayStr: string): boolean {
  if (!last) return true;
  const d = new Date(last);
  if (Number.isNaN(d.getTime())) return true;   // a broken saved date must not stop backups   // compare the phone's local dates, not UTC
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` < todayStr;
}

/** True when the last good backup is older than STALE_DAYS. */
export function backupStale(last: string | null, now = new Date()): boolean {
  if (!last) return false;
  const t = new Date(last).getTime();
  return Number.isNaN(t) || now.getTime() - t > STALE_DAYS * 86_400_000;
}

export function multipartBody(boundary: string, meta: object, content: string): string {
  return `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n`
    + `--${boundary}\r\nContent-Type: application/octet-stream\r\n\r\n${content}\r\n--${boundary}--`;
}

// ── state ────────────────────────────────────────────────────────────────────

const getP = async (k: string) => (await Preferences.get({ key: k })).value;
const setP = (k: string, v: string | null) => (v === null ? Preferences.remove({ key: k }) : Preferences.set({ key: k, value: v }));

export async function driveStatus(): Promise<DriveStatus> {
  return { email: await getP(K.email), last: await getP(K.last), lastError: await getP(K.lastError) };
}

// ── auth ─────────────────────────────────────────────────────────────────────

let initDone: Promise<void> | null = null;
const init = () => (initDone ??= GoogleAuth.initialize({ scopes: ['profile', 'email', DRIVE_SCOPE], grantOfflineAccess: false }));

async function token(): Promise<string> {
  await init();
  try {
    return (await GoogleAuth.refresh()).accessToken;
  } catch {
    const u = await signIn();   // the signed-in account is gone: ask again
    await setP(K.email, u.email);
    return u.authentication.accessToken;
  }
}

/**
 * Phone testing 09 Dec 2026: Google sign-in failed with only "Something went wrong". The plugin
 * puts Google's status code in `code`; turn the common ones into a message that says what to fix.
 */
export function signInError(e: unknown): Error {
  const code = String((e as { code?: unknown })?.code ?? '');
  const msg = (e as Error)?.message ?? '';
  if (code === '12501' || /cancel/i.test(msg)) { const c = new Error(''); c.name = 'AbortError'; return c; }
  if (code === '7') return new DriveError('No internet connection. Connect and try again.');
  if (code === '10') return new DriveError('Google sign-in is not set up for this app yet (Google error 10: the app\'s package name or signing key is not added in Google Cloud).');
  if (code === '12500') return new DriveError('Google sign-in failed (Google error 12500). Check that the Google Cloud consent screen is complete and this account is allowed to use the app.');
  return new DriveError(`Google sign-in failed${code ? ` (Google error ${code})` : ''}. Try again.`);
}

async function signIn() {
  allowAway();
  try { return await GoogleAuth.signIn(); } catch (e) { throw signInError(e); }
}

export async function connectDrive(): Promise<string> {
  await init();
  const u = await signIn();
  await setP(K.email, u.email);
  await setP(K.folder, null);
  return u.email;
}

export async function disconnectDrive(): Promise<void> {
  try { await init(); await GoogleAuth.signOut(); } catch { /* already signed out */ }
  for (const k of Object.values(K)) await setP(k, null);
}

// ── Drive REST ───────────────────────────────────────────────────────────────

export class DriveError extends Error {}

async function call<T>(tok: string, url: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(url, { ...init, headers: { Authorization: `Bearer ${tok}`, ...(init.headers ?? {}) } });
  if (!r.ok) throw new DriveError(r.status === 401 || r.status === 403
    ? 'Google Drive refused access. Connect Google Drive again.'
    : `Google Drive error ${r.status}.`);
  return (r.status === 204 ? undefined : init.method === undefined && url.includes('alt=media') ? r.text() : r.json()) as Promise<T>;
}

async function folderId(tok: string): Promise<string> {
  const saved = await getP(K.folder);
  if (saved) return saved;
  const q = encodeURIComponent(`name='${FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
  const found = await call<{ files: DriveFile[] }>(tok, `${API}/files?q=${q}&fields=files(id,name,createdTime)&spaces=drive`);
  const id = found.files[0]?.id ?? (await call<{ id: string }>(tok, `${API}/files?fields=id`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' }),
  })).id;
  await setP(K.folder, id);
  return id;
}

export async function listBackups(): Promise<DriveFile[]> {
  const tok = await token();
  const q = encodeURIComponent(`'${await folderId(tok)}' in parents and trashed=false`);
  const r = await call<{ files: DriveFile[] }>(tok,
    `${API}/files?q=${q}&orderBy=createdTime desc&pageSize=100&fields=files(id,name,createdTime,size)&spaces=drive`);
  return r.files;
}

/** Encrypt everything on this phone and upload it; then keep only the newest KEEP. */
export async function backupToDrive(dek: CryptoKey): Promise<DriveFile> {
  const file = await encryptBackup(dek, await backup.export());
  const tok = await token();
  const parent = await folderId(tok);
  const boundary = 'hd' + crypto.randomUUID().replaceAll('-', '');
  const saved = await call<DriveFile>(tok, UPLOAD, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: multipartBody(boundary, { name: backupName(), parents: [parent], mimeType: 'application/octet-stream' }, JSON.stringify(file)),
  });
  await setP(K.last, new Date().toISOString());
  await setP(K.lastError, null);
  try {
    const q = encodeURIComponent(`'${parent}' in parents and trashed=false`);
    const all = await call<{ files: DriveFile[] }>(tok, `${API}/files?q=${q}&pageSize=200&fields=files(id,name,createdTime)&spaces=drive`);
    for (const old of filesToPrune(all.files)) await call(tok, `${API}/files/${old.id}`, { method: 'DELETE' });
  } catch { /* pruning again next time */ }
  return saved;
}

/** Download, decrypt with this account's key and restore. */
export async function restoreFromDrive(dek: CryptoKey, fileId: string): Promise<void> {
  const tok = await token();
  const text = await call<string>(tok, `${API}/files/${fileId}?alt=media`);
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { throw new DriveError('This is not a Hisabdoot backup file.'); }
  let data: unknown;
  try { data = await decryptBackup(dek, parsed); }
  catch { throw new DriveError('This backup was made with a different key and cannot be opened with this account.'); }
  await backup.import(data);
}

/** Daily automatic backup; silent on failure (the Backup screen shows the error). */
let running = false;
export async function autoBackup(dek: CryptoKey): Promise<void> {
  if (running || !driveSupported()) return;
  const st = await driveStatus();
  if (!st.email || !backupDue(st.last, today())) return;
  running = true;
  try { await backupToDrive(dek); }
  catch (e) { await setP(K.lastError, `${today()}: ${(e as Error).message}`); }
  finally { running = false; }
}
