import { Capacitor, registerPlugin } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

/**
 * 13 Dec 2026: one free month per phone. The server keeps only an HMAC of this id.
 * Android ID stays the same across reinstalls (it changes on a factory reset). If it cannot
 * be read, a random id kept in app storage is used instead. On the web there is none, so the
 * free month waits until the first sign-in from the phone.
 */
interface DevicePlugin { deviceId(): Promise<{ id: string }> }

/** The local plugin `plugins/hisab-billing`, registered once and shared with lib/billing. */
export const hisabBillingPlugin = Capacitor.isNativePlatform() ? registerPlugin<DevicePlugin>('HisabBilling') : null;

const KEY = 'hd-device-id';
let cached: Promise<string | null> | null = null;

async function read(): Promise<string | null> {
  if (!hisabBillingPlugin) return null;
  try {
    const { id } = await hisabBillingPlugin.deviceId();
    if (id && id.trim()) return `android:${id.trim()}`;
  } catch { /* fall back below */ }
  try {
    const saved = (await Preferences.get({ key: KEY })).value;
    if (saved) return saved;
    const made = `app:${crypto.randomUUID()}`;
    await Preferences.set({ key: KEY, value: made });
    return made;
  } catch {
    return null;
  }
}

export function deviceId(): Promise<string | null> {
  if (!cached) cached = read();
  return cached;
}
