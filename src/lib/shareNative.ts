import { Capacitor, registerPlugin } from '@capacitor/core';
import { allowAway } from '../store/security';

/** Sprint 8: bridge to the local Android plugin `plugins/hisab-share`. No-ops on the web. */
export interface PickedContact { name?: string; phone?: string; cancelled?: boolean }
export type WhatsAppOpened = 'whatsapp' | 'business' | 'none';

interface HisabSharePlugin {
  pickContact(): Promise<PickedContact>;
  hasWhatsApp(o: { phone: string }): Promise<{ status: 'yes' | 'no' | 'unknown' }>;
  shareToWhatsApp(o: { path: string; phone?: string; caption?: string }): Promise<{ opened: WhatsAppOpened }>;
  saveToDownloads(o: { name: string; data: string }): Promise<{ name: string; folder: string }>;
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
  // Phone testing 07 Dec 2026: a number that is not on WhatsApp made WhatsApp offer an SMS
  // invite. Such a number now opens WhatsApp's own chat list instead, so it stays in WhatsApp.
  if (phone && (await whatsAppStatus(phone)) === 'no') phone = undefined;
  try { return (await native.shareToWhatsApp({ path, phone, caption })).opened; }
  catch { return 'none'; }   // an older APK without the plugin
}

/** Whether the number is on WhatsApp, from the phone's contacts (asks for contacts access once). */
export async function whatsAppStatus(phone: string): Promise<'yes' | 'no' | 'unknown'> {
  if (!native) return 'unknown';
  try { allowAway(); return (await native.hasWhatsApp({ phone })).status; }
  catch { return 'unknown'; }   // an older APK without this method
}

/** Save a text file into the phone's Downloads folder. Null on the web, an older APK or a failure. */
export async function saveToDownloads(name: string, data: string): Promise<{ name: string; folder: string } | null> {
  if (!native) return null;
  try { return await native.saveToDownloads({ name, data }); }
  catch { return null; }   // the caller falls back to the share sheet
}
