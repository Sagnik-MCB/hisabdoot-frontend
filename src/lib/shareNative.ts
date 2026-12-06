import { Capacitor, registerPlugin } from '@capacitor/core';

/** Sprint 8: bridge to the local Android plugin `plugins/hisab-share`. No-ops on the web. */
export interface PickedContact { name?: string; phone?: string; cancelled?: boolean }
export type WhatsAppOpened = 'whatsapp' | 'business' | 'none';

interface HisabSharePlugin {
  pickContact(): Promise<PickedContact>;
  shareToWhatsApp(o: { path: string; phone?: string; caption?: string }): Promise<{ opened: WhatsAppOpened }>;
}

const native = Capacitor.isNativePlatform() ? registerPlugin<HisabSharePlugin>('HisabShare') : null;

/** True in the Android app, where the phone's contact picker can be opened (HIS-73). */
export const contactPickerAvailable = (): boolean => !!native;

/** Android's own contact picker: only the one picked contact is read, no permission needed. */
export async function pickContact(): Promise<PickedContact> {
  if (!native) return { cancelled: true };
  return native.pickContact();
}

/** HIS-75: open WhatsApp (straight to `phone`'s chat when given) with the cached file attached. */
export async function shareToWhatsApp(path: string, phone?: string, caption?: string): Promise<WhatsAppOpened> {
  if (!native) return 'none';
  try { return (await native.shareToWhatsApp({ path, phone, caption })).opened; }
  catch { return 'none'; }   // an older APK without the plugin
}
