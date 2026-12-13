import { create } from 'zustand';
import { useUIStore } from './index';
import { queryClient } from './queryClient';

/**
 * App-lock state (HD-08/09/10). Everything here is memory-only:
 * the unlock token and the data key (DEK) are never persisted.
 */

export interface UnlockOptions {
  reason?: string;
  /** Needs the data key too (password or biometric; pattern cannot unwrap the DEK). */
  needDek?: boolean;
  /** HIS-71 (HD-07): ask again even when already unlocked. */
  force?: boolean;
}

export interface UnlockRequestState extends UnlockOptions { id: number; }

interface SecurityState {
  unlockToken: string | null;
  unlockExpiresAt: number;
  dek: CryptoKey | null;
  request: UnlockRequestState | null;
  lastActivity: number;
  /** An encrypted field was shown as "Hidden" because the DEK is missing (pattern unlock). */
  lockedSeen: boolean;
  setUnlock: (token: string, expiresInSec?: number, dek?: CryptoKey | null) => void;
  setDek: (dek: CryptoKey | null) => void;
  touch: () => void;
}

export const IDLE_LOCK_MS = 60_000;

export const useSecurityStore = create<SecurityState>((set) => ({
  unlockToken: null,
  unlockExpiresAt: 0,
  dek: null,
  request: null,
  lastActivity: Date.now(),
  lockedSeen: false,
  setUnlock: (token, expiresInSec = 600, dek) => {
    set((s) => ({
      unlockToken: token,
      unlockExpiresAt: Date.now() + expiresInSec * 1000,
      dek: dek === undefined ? s.dek : dek,
      lastActivity: Date.now(),
    }));
    // Unlocking (for settings, a backup, a hidden write) carries the token but shows nothing
    // hidden until the user picks what to show (13 Dec 2026).
    const ui = useUIStore.getState();
    if (!ui.unlocked) ui.setRevealSel([]);
    ui.setUnlocked(true);
  },
  setDek: (dek) => set(dek ? { dek, lockedSeen: false } : { dek }),
  touch: () => set({ lastActivity: Date.now() }),
}));

export class UnlockCancelled extends Error {
  constructor() { super('unlock_cancelled'); this.name = 'UnlockCancelled'; }
}

let waiters: Array<{ resolve: () => void; reject: (e: unknown) => void }> = [];
let reqId = 0;

export function getUnlockToken(): string | null {
  const s = useSecurityStore.getState();
  if (s.unlockToken && Date.now() < s.unlockExpiresAt) return s.unlockToken;
  return null;
}

export function isUnlocked(needDek = false): boolean {
  return !!getUnlockToken() && (!needDek || !!useSecurityStore.getState().dek);
}

/** Ask the user to unlock (shows the auth sheet or lock screen). Resolves on success, rejects with UnlockCancelled. */
export function requestUnlock(opts: UnlockOptions = {}): Promise<void> {
  if (!opts.force && isUnlocked(opts.needDek)) return Promise.resolve();
  const cur = useSecurityStore.getState().request;
  useSecurityStore.setState({
    request: {
      id: cur?.id ?? ++reqId,
      reason: opts.reason ?? cur?.reason,
      needDek: !!(opts.needDek || cur?.needDek),
    },
  });
  return new Promise<void>((resolve, reject) => { waiters.push({ resolve, reject }); });
}

/** Called by the unlock UI after a successful unlock. */
export function resolveUnlock() {
  const w = waiters; waiters = [];
  useSecurityStore.setState({ request: null });
  w.forEach((x) => x.resolve());
  queryClient.invalidateQueries();
}

export function cancelUnlock() {
  const w = waiters; waiters = [];
  useSecurityStore.setState({ request: null });
  w.forEach((x) => x.reject(new UnlockCancelled()));
}

/**
 * Drop the unlock token + DEK and hide hidden data. When `appLock` is true the
 * whole app shows the lock screen.
 */
export function lockNow(appLock: boolean) {
  const had = !!useSecurityStore.getState().unlockToken || !!useSecurityStore.getState().dek;
  useSecurityStore.setState({ unlockToken: null, unlockExpiresAt: 0, dek: null, lockedSeen: false });
  const ui = useUIStore.getState();
  ui.setUnlocked(false);
  ui.setRevealSel([]);
  ui.setReportIncHidden(false);
  if (appLock) ui.setAppLocked(true);
  // Cached rows may contain decrypted hidden data: drop them and refetch without unlock.
  if (had) queryClient.resetQueries();
}

/**
 * Hide hidden entries again (lock button in the top bar, or 1 minute without use).
 * Never locks the whole app; that is lockNow(true).
 */
export function hideHidden() {
  const ui = useUIStore.getState();
  if (!ui.unlocked) return;
  ui.setUnlocked(false);
  ui.setRevealSel([]);
  ui.setReportIncHidden(false);
  // Phone check 11 Dec 2026: the data key stayed in memory, so after 🔒 a pattern unlock showed
  // hidden photos and notes without the password (HD-10). Hiding now forgets the key and token.
  useSecurityStore.setState({ unlockToken: null, unlockExpiresAt: 0, dek: null });
  queryClient.resetQueries();   // cached rows may hold hidden data
}

// ── Which hidden things to show (13 Dec 2026) ──
// After the password the user picks hidden items and entries one by one, or all of them.
let pickWaiter: ((picked: boolean) => void) | null = null;
export const usePickerStore = create<{ open: boolean }>(() => ({ open: false }));

/** Open the picker; resolves true when something was picked (the selection is then set). */
export function pickHidden(): Promise<boolean> {
  pickWaiter?.(false);
  usePickerStore.setState({ open: true });
  return new Promise<boolean>((resolve) => { pickWaiter = resolve; });
}

/** Called by the picker: the chosen keys, null = all, undefined = cancelled. */
export function finishPick(sel: string[] | null | undefined) {
  usePickerStore.setState({ open: false });
  const w = pickWaiter; pickWaiter = null;
  if (sel === undefined || (sel !== null && sel.length === 0)) { w?.(false); return; }
  const ui = useUIStore.getState();
  ui.setRevealSel(sel);
  ui.setUnlocked(true);
  useSecurityStore.getState().touch();
  void queryClient.invalidateQueries();   // fetch again, now with the picked hidden things
  w?.(true);
}

/** Show hidden entries: always asks for the password, pattern or fingerprint, then which ones. */
export async function showHidden(): Promise<boolean> {
  await requestUnlock({ force: true, reason: 'Unlock to show hidden entries for 1 minute.' });
  return pickHidden();
}

// ── Leaving the app on purpose (contact picker, camera, WhatsApp, Google sign-in) ──
// Phone testing 07 Dec 2026: picking a contact sent the app to the background, the app
// locked, and the share in progress was lost. While the user is away for such a task the
// app does not lock; it locks as usual if they stay away longer than AWAY_MAX_MS.
const AWAY_MAX_MS = 5 * 60_000;
let awayUntil = 0;
export function allowAway(ms = AWAY_MAX_MS) { awayUntil = Date.now() + ms; }
export function isAwayAllowed(): boolean { return Date.now() < awayUntil; }
/** Back in the app: the next leave locks again; the idle timer starts fresh. */
export function endAway() {
  if (!awayUntil) return;
  awayUntil = 0;
  useSecurityStore.getState().touch();
}

/** Full reset on logout. */
export function resetSecurity() {
  cancelUnlock();
  useSecurityStore.setState({ unlockToken: null, unlockExpiresAt: 0, dek: null, request: null });
}
