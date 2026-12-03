/**
 * Client-side envelope encryption (HIS-18 / HD-11), WebCrypto only.
 *
 * - A random 256-bit AES-GCM data key (DEK) per user encrypts hidden fields and backups.
 * - The DEK is wrapped (AES-GCM) with key-encryption keys derived by PBKDF2-SHA256
 *   from the app password and from the recovery key. The server only ever sees
 *   the wrapped DEK and the salts, never the DEK itself.
 * - Ciphertext format for fields: base64( iv[12] || ciphertext+tag ).
 */

export const KDF_ITER = 600_000;
const IV_LEN = 12;

export interface KeyBundle {
  kdf_iter: number;
  salt_pw: string;
  wrapped_dek_pw: string;
  salt_rk: string;
  wrapped_dek_rk: string;
}

export interface HdBackupFile {
  format: 'hdbak';
  v: 1;
  iv: string;
  ct: string;
}

const subtle = () => globalThis.crypto.subtle;
const enc = new TextEncoder();
const dec = new TextDecoder();

// ─── base64 ────────────────────────────────────────────────────────────────

export function toB64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

export function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export function randomBytes(n: number): Uint8Array<ArrayBuffer> {
  return globalThis.crypto.getRandomValues(new Uint8Array(n));
}

/** Random secret for biometric unlock (base64, 32 bytes). */
export function randomSecret(): string {
  return toB64(randomBytes(32));
}

/** Recovery keys compare without dashes/spaces, upper-case (same rule as the server). */
export function normalizeRecoveryKey(key: string): string {
  return key.replace(/[\s-]/g, '').toUpperCase();
}

// ─── keys ──────────────────────────────────────────────────────────────────

export async function generateDek(): Promise<CryptoKey> {
  return subtle().generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}

export async function exportDek(dek: CryptoKey): Promise<string> {
  return toB64(new Uint8Array(await subtle().exportKey('raw', dek)));
}

export async function importDek(b64: string): Promise<CryptoKey> {
  return subtle().importKey('raw', fromB64(b64), { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']);
}

export async function deriveKek(secret: string, saltB64: string, iterations = KDF_ITER): Promise<CryptoKey> {
  const base = await subtle().importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromB64(saltB64), iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

async function sealBytes(key: CryptoKey, data: Uint8Array<ArrayBuffer>): Promise<string> {
  const iv = randomBytes(IV_LEN);
  const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv }, key, data));
  const out = new Uint8Array(IV_LEN + ct.length);
  out.set(iv, 0);
  out.set(ct, IV_LEN);
  return toB64(out);
}

async function openBytes(key: CryptoKey, b64: string): Promise<Uint8Array<ArrayBuffer>> {
  const raw = fromB64(b64);
  if (raw.length <= IV_LEN) throw new Error('Ciphertext too short');
  const pt = await subtle().decrypt({ name: 'AES-GCM', iv: raw.subarray(0, IV_LEN) }, key, raw.subarray(IV_LEN));
  return new Uint8Array(pt);
}

export async function wrapDek(dek: CryptoKey, kek: CryptoKey): Promise<string> {
  return sealBytes(kek, new Uint8Array(await subtle().exportKey('raw', dek)));
}

export async function unwrapDek(wrapped: string, kek: CryptoKey): Promise<CryptoKey> {
  const raw = await openBytes(kek, wrapped);
  return subtle().importKey('raw', raw, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']);
}

/** Wrap with a fresh salt; returns [salt, wrapped]. */
export async function wrapWithSecret(dek: CryptoKey, secret: string, iterations = KDF_ITER): Promise<[string, string]> {
  const salt = toB64(randomBytes(16));
  const kek = await deriveKek(secret, salt, iterations);
  return [salt, await wrapDek(dek, kek)];
}

export async function unwrapWithSecret(wrapped: string, salt: string, secret: string, iterations = KDF_ITER): Promise<CryptoKey> {
  return unwrapDek(wrapped, await deriveKek(secret, salt, iterations));
}

/** Full bundle for PUT /settings/keys. */
export async function makeKeyBundle(dek: CryptoKey, password: string, recoveryKey: string, iterations = KDF_ITER): Promise<KeyBundle> {
  const [[salt_pw, wrapped_dek_pw], [salt_rk, wrapped_dek_rk]] = await Promise.all([
    wrapWithSecret(dek, password, iterations),
    wrapWithSecret(dek, normalizeRecoveryKey(recoveryKey), iterations),
  ]);
  return { kdf_iter: iterations, salt_pw, wrapped_dek_pw, salt_rk, wrapped_dek_rk };
}

// ─── fields ────────────────────────────────────────────────────────────────

export async function encryptString(dek: CryptoKey, text: string): Promise<string> {
  return sealBytes(dek, enc.encode(text));
}

export async function decryptString(dek: CryptoKey, b64: string): Promise<string> {
  return dec.decode(await openBytes(dek, b64));
}

// ─── backup file ───────────────────────────────────────────────────────────

export async function encryptBackup(dek: CryptoKey, data: unknown): Promise<HdBackupFile> {
  const iv = randomBytes(IV_LEN);
  const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv }, dek, enc.encode(JSON.stringify(data))));
  return { format: 'hdbak', v: 1, iv: toB64(iv), ct: toB64(ct) };
}

export async function decryptBackup(dek: CryptoKey, file: unknown): Promise<unknown> {
  const f = file as Partial<HdBackupFile> | null;
  if (!f || f.format !== 'hdbak' || f.v !== 1 || typeof f.iv !== 'string' || typeof f.ct !== 'string') {
    throw new Error('not_hdbak');
  }
  const pt = await subtle().decrypt({ name: 'AES-GCM', iv: fromB64(f.iv) }, dek, fromB64(f.ct));
  return JSON.parse(dec.decode(pt));
}
