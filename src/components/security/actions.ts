/**
 * App-lock actions (HIS-16/17/18): unlock with password / pattern / biometric,
 * DEK unwrap + re-wrap, biometric enrolment. State lives in store/security.ts.
 */
import { Capacitor } from '@capacitor/core';
import { BiometricAuth, BiometryType, AndroidBiometryStrength } from '@aparajita/capacitor-biometric-auth';
import { SecureStorage } from '@aparajita/capacitor-secure-storage';
import { settings, ApiError, type UnlockMethod, type KeysOut } from '../../lib/api';
import {
  generateDek, exportDek, importDek, makeKeyBundle, unwrapWithSecret, wrapWithSecret,
  normalizeRecoveryKey, randomSecret, KDF_ITER,
} from '../../lib/crypto';
import { useSecurityStore } from '../../store/security';
import { useAuthStore } from '../../store/auth';

export const PASSWORD_MIN = 6;
export const PATTERN_MIN = 4;

// ─── Errors ────────────────────────────────────────────────────────────────

export interface UnlockFailure { message: string; lockedUntil: number | null; }

/** Turn an unlock/reset API error into a user message + server lockout time (epoch ms). */
export function describeUnlockError(e: unknown, what = 'Password'): UnlockFailure {
  if (e instanceof ApiError) {
    const d = (e.detail ?? {}) as { locked_until?: number | null; fails?: number };
    const lockedUntil = typeof d.locked_until === 'number' && d.locked_until > Date.now() ? d.locked_until : null;
    if (e.status === 0) return { message: 'You are offline. Connect to the internet and try again.', lockedUntil: null };
    if (e.message === 'too_many_attempts') return { message: 'Too many wrong attempts.', lockedUntil };
    if (e.message === 'invalid_credential') return { message: `${what} is not correct.`, lockedUntil };
    if (e.message === 'invalid_recovery_key' || (e.status === 401 && what === 'Recovery key')) return { message: 'Recovery key is not correct.', lockedUntil };
    if (e.status === 422) return { message: `${what} is not valid.`, lockedUntil: null };
    return { message: e.message || 'Something went wrong.', lockedUntil };
  }
  return { message: e instanceof Error ? e.message : 'Something went wrong.', lockedUntil: null };
}

// ─── DEK (data key) ────────────────────────────────────────────────────────

const iterOf = (k: KeysOut) => k.kdf_iter ?? KDF_ITER;

/** After a password unlock: unwrap the DEK, or create one when the account has none yet (legacy). */
async function loadDekWithPassword(password: string): Promise<CryptoKey | null> {
  const k = await settings.getKeys();
  if (k.wrapped_dek_pw && k.salt_pw) {
    return unwrapWithSecret(k.wrapped_dek_pw, k.salt_pw, password, iterOf(k));
  }
  if (!k.wrapped_dek_rk) {
    // No keys stored yet: create a DEK, wrapped by the password only; the recovery
    // wrap is added when a recovery key is created.
    const dek = await generateDek();
    const [salt_pw, wrapped_dek_pw] = await wrapWithSecret(dek, password);
    await settings.putKeys({ kdf_iter: KDF_ITER, salt_pw, wrapped_dek_pw, salt_rk: null, wrapped_dek_rk: null });
    return dek;
  }
  return null;
}

/** First key set-up (onboarding): new DEK wrapped with password and recovery key. */
export async function createKeys(password: string, recoveryKey: string): Promise<CryptoKey> {
  const dek = await generateDek();
  await settings.putKeys(await makeKeyBundle(dek, password, recoveryKey));
  useSecurityStore.getState().setDek(dek);
  return dek;
}

/** Change password: keep the DEK, replace only the password wrap. */
export async function rewrapPassword(newPassword: string, currentPassword: string): Promise<void> {
  const k = await settings.getKeys();
  let dek = useSecurityStore.getState().dek;
  if (!dek && k.wrapped_dek_pw && k.salt_pw) dek = await unwrapWithSecret(k.wrapped_dek_pw, k.salt_pw, currentPassword, iterOf(k));
  if (!dek) return;
  const [salt_pw, wrapped_dek_pw] = await wrapWithSecret(dek, newPassword, iterOf(k));
  await settings.putKeys({ kdf_iter: iterOf(k), salt_pw, wrapped_dek_pw, salt_rk: k.salt_rk, wrapped_dek_rk: k.wrapped_dek_rk });
  useSecurityStore.getState().setDek(dek);
}

/** New recovery key committed: keep the DEK, replace only the recovery wrap. */
export async function rewrapRecovery(newRecoveryKey: string): Promise<void> {
  const dek = useSecurityStore.getState().dek;
  if (!dek) return;
  const k = await settings.getKeys();
  const [salt_rk, wrapped_dek_rk] = await wrapWithSecret(dek, normalizeRecoveryKey(newRecoveryKey), iterOf(k));
  await settings.putKeys({ kdf_iter: iterOf(k), salt_pw: k.salt_pw, wrapped_dek_pw: k.wrapped_dek_pw, salt_rk, wrapped_dek_rk });
}

// ─── Unlock ────────────────────────────────────────────────────────────────

async function doUnlock(method: UnlockMethod, credential: string) {
  const r = await settings.unlock(method, credential);
  useSecurityStore.getState().setUnlock(r.unlock_token, r.expires_in);
  return r;
}

export async function unlockWithPassword(password: string): Promise<void> {
  await doUnlock('password', password);
  try {
    const dek = await loadDekWithPassword(password);
    if (dek) useSecurityStore.getState().setDek(dek);
  } catch {
    // Unlock still valid; hidden encrypted fields just stay "Hidden".
  }
}

export async function unlockWithPattern(dots: number[]): Promise<void> {
  await doUnlock('pattern', dots.join(''));
}

/**
 * Forgot password: recovery key + new password. Server clears the pattern and
 * rotates the recovery key; we re-wrap the DEK with both new secrets.
 * Returns the NEW recovery key (show once).
 */
export async function resetWithRecoveryKey(recoveryKey: string, newPassword: string): Promise<string> {
  // Read the wrapped keys first (login-only endpoint) so the old recovery key can unwrap the DEK.
  let dek: CryptoKey | null = null;
  try {
    const k = await settings.getKeys();
    if (k.wrapped_dek_rk && k.salt_rk) dek = await unwrapWithSecret(k.wrapped_dek_rk, k.salt_rk, normalizeRecoveryKey(recoveryKey), iterOf(k));
  } catch { dek = null; }
  const r = await settings.resetPassword({ recovery_key: recoveryKey.trim(), new_password: newPassword });
  useSecurityStore.getState().setUnlock(r.unlock_token, r.expires_in ?? 600);
  try {
    if (!dek) dek = await generateDek(); // old data key unrecoverable → new key for new data
    await settings.putKeys(await makeKeyBundle(dek, newPassword, r.new_recovery_key));
    useSecurityStore.getState().setDek(dek);
  } catch { /* keys can be re-created on next password unlock */ }
  return r.new_recovery_key;
}

// ─── Biometrics ────────────────────────────────────────────────────────────

/**
 * Android has no API to ask for "face only" or "fingerprint only". What it does allow is the
 * strength: STRONG (Class 3) accepts only strong biometrics, and on most phones that is the
 * fingerprint, because face unlock is usually Class 2 (weak). WEAK accepts both.
 * So the Fingerprint toggle uses STRONG and the Face toggle uses WEAK (fingerprint also works then).
 */
export interface BiometryInfo {
  native: boolean;
  /** A fingerprint or face is set up on this phone. */
  available: boolean;
  /** A strong (Class 3) biometric is set up, needed for fingerprint-only unlock. */
  strong: boolean;
  /** The phone has a fingerprint sensor / face unlock (hardware; may not be set up). */
  fingerprint: boolean;
  face: boolean;
}

export async function getBiometry(): Promise<BiometryInfo> {
  const none = { available: false, strong: false, fingerprint: false, face: false };
  if (!Capacitor.isNativePlatform()) return { native: false, ...none };
  try {
    const r = await BiometricAuth.checkBiometry();
    const types = r.biometryTypes?.length ? r.biometryTypes : [r.biometryType];
    const fingerprint = types.some((t) => t === BiometryType.fingerprintAuthentication || t === BiometryType.touchId);
    const face = types.some((t) => t === BiometryType.faceAuthentication || t === BiometryType.faceId);
    return { native: true, available: !!r.isAvailable, strong: !!r.strongBiometryIsAvailable, fingerprint, face };
  } catch {
    return { native: true, ...none };
  }
}

/** Which biometric unlock the user turned on (More → Security). */
export interface BioChoice { finger?: boolean | null; face?: boolean | null; }

/** Face on → WEAK (face or fingerprint). Only fingerprint on → STRONG (fingerprint only on most phones). */
export function bioStrength(c: BioChoice): AndroidBiometryStrength {
  return c.face ? AndroidBiometryStrength.weak : AndroidBiometryStrength.strong;
}

/** Name for the unlock button, from what the user turned on. */
export function unlockBioLabel(c: BioChoice): string {
  if (c.face && c.finger) return 'Fingerprint or face';
  if (c.face) return 'Face';
  return 'Fingerprint';
}

const bioKey = () => `hd_bio_${useAuthStore.getState().user?.id ?? 'user'}`;
interface BioRecord { secret: string; dek: string | null; }

async function readBio(): Promise<BioRecord | null> {
  const v = await SecureStorage.get(bioKey());
  if (v && typeof v === 'object' && 'secret' in v) return v as unknown as BioRecord;
  return null;
}

/** Enable biometric unlock (caller must already be unlocked with the DEK in memory). */
export async function enableBiometric(serverEnabled: boolean, choice: BioChoice): Promise<void> {
  await BiometricAuth.authenticate({
    reason: `Confirm to turn on ${unlockBioLabel(choice).toLowerCase()} unlock`,
    cancelTitle: 'Cancel',
    androidTitle: 'Hisabdoot',
    androidBiometryStrength: bioStrength(choice),
  });
  const existing = serverEnabled ? await readBio() : null;
  const secret = existing?.secret ?? randomSecret();
  const dek = useSecurityStore.getState().dek;
  // Server first: if it refuses, nothing is saved on the phone, so the two never disagree
  // (10 Dec 2026: the key was saved here while the server call failed, so the unlock
  // screen never offered biometric).
  if (!existing) await settings.bioEnable(secret);
  await SecureStorage.set(bioKey(), { secret, dek: dek ? await exportDek(dek) : existing?.dek ?? null });
  // (Re)used secret is now known to both the server (hash) and this phone.
  // Note: the secure-storage record is protected by the Android Keystore; reading it is gated by the prompt above in app code.
}

/** Turn biometric unlock fully off (server + device). */
export async function disableBiometric(): Promise<void> {
  try { await settings.bioDisable(); } finally {
    try { await SecureStorage.remove(bioKey()); } catch { /* not stored */ }
  }
}

export async function hasBioOnDevice(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try { return !!(await readBio()); } catch { return false; }
}

export async function unlockWithBiometric(choice: BioChoice): Promise<void> {
  await BiometricAuth.authenticate({
    reason: 'Unlock Hisabdoot',
    cancelTitle: 'Use password',
    androidTitle: 'Unlock Hisabdoot',
    androidBiometryStrength: bioStrength(choice),
  });
  const rec = await readBio();
  if (!rec) throw new Error('Biometric unlock is not set up on this phone. Use your password.');
  await doUnlock('bio', rec.secret);
  if (rec.dek) {
    try { useSecurityStore.getState().setDek(await importDek(rec.dek)); } catch { /* ignore */ }
  }
}

/** Copy text with a fallback for WebViews without the async clipboard API. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch { return false; }
  }
}
