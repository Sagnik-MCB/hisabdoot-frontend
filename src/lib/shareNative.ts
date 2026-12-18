import { Capacitor, registerPlugin } from '@capacitor/core';
import { allowAway } from '../store/security';

/** Sprint 8: bridge to the local Android plugin `plugins/hisab-share`. No-ops on the web. */
export interface PickedContact { name?: string; phone?: string; cancelled?: boolean }
export type WhatsAppOpened = 'whatsapp' | 'business' | 'none';

interface HisabSharePlugin {
  pickContact(): Promise<PickedContact>;
  shareToWhatsApp(o: { path: string; phone?: string; caption?: string }): Promise<{ opened: WhatsAppOpened }>;
  saveToDownloads(o: { name: string; data: string }): Promise<{ name: string; folder: string }>;
  openUrl(o: { url: string }): Promise<void>;
}

const native = Capacitor.isNativePlatform() ? registerPlugin<HisabSharePlugin>('HisabShare') : null;

/** True in the Android app, where the phone's contact picker can be opened (HIS-73). */
export const contactPickerAvailable = (): boolean => !!native;

/** Android's own contact picker: only the one picked contact is read, no permission needed. */
export async function pickContact(): Promise<PickedContact> {
  if (!native) return { cancelled: true };
  allowAway();
  return native.pickContact();
}

/** HIS-75: open WhatsApp (straight to `phone`'s chat when given) with the cached file attached. */
export async function shareToWhatsApp(path: string, phone?: string, caption?: string): Promise<WhatsAppOpened> {
  if (!native) return 'none';
  allowAway();
  // 18 Dec 2026: the app no longer reads the phone's contacts (Play Data safety), so it cannot
  // check whether a number is on WhatsApp first; WhatsApp handles a number that is not on it.
  try { return (await native.shareToWhatsApp({ path, phone, caption })).opened; }
  catch { return 'none'; }   // an older APK without the plugin
}

/** Save a text file into the phone's Downloads folder. Null on the web, an older APK or a failure. */
export async function saveToDownloads(name: string, data: string): Promise<{ name: string; folder: string } | null> {
  if (!native) return null;
  try { return await native.saveToDownloads({ name, data }); }
  catch { return null; }   // the caller falls back to the share sheet
}

/** Open a web page in the phone's browser, not inside the app (privacy policy, account deletion). */
export async function openExternal(url: string): Promise<void> {
  if (!native) { window.open(url, '_blank', 'noopener,noreferrer'); return; }
  allowAway();
  try { await native.openUrl({ url }); }
  catch { window.location.href = url; }   // Capacitor sends other sites to the browser
}
