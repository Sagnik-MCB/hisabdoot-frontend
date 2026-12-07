import { allowAway } from '../store/security';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { reports, type ReportHtmlOptions } from './api';
import type { PeriodState } from './reportPeriod';
import { shareToWhatsApp } from './shareNative';

export const ALL_PAGES = [0, 1, 2, 3, 4, 5];
export const DEFAULT_REPORT: ReportHtmlOptions = { pages: ALL_PAGES, hide_amounts: false, hide_notes: false };

/** whatsapp: WhatsApp opened with the file (HIS-75); shared: the phone's share sheet; downloaded: web. */
export type ShareResult = 'whatsapp' | 'shared' | 'downloaded' | 'cancelled';
export interface ShareTarget { caption?: string; /** Open WhatsApp, straight to this number's chat when given. */ whatsapp?: boolean; phone?: string }

/** "12.4 KB" */
export function sizeLabel(bytes: number): string {
  return bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(1)} MB`;
}

/**
 * EX-01/EX-02: build the one self-contained HTML file and hand it to the phone's share sheet
 * (WhatsApp, Drive, Files…). On the web it is downloaded instead.
 */
export async function shareReport(p: PeriodState, o: ReportHtmlOptions, t: ShareTarget = {}): Promise<ShareResult> {
  const caption = t.caption;
  const { html, filename } = await reports.getHtml(p, o);
  if (!Capacitor.isNativePlatform()) {
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'downloaded';
  }
  const { uri } = await Filesystem.writeFile({ path: filename, data: html, directory: Directory.Cache, encoding: Encoding.UTF8 });
  if (t.whatsapp && (await shareToWhatsApp(uri, t.phone, caption)) !== 'none') return 'whatsapp';
  try {
    allowAway();
    await Share.share({ title: 'HisabDoot report', text: caption, files: [uri], dialogTitle: 'Share the report' });
    return 'shared';
  } catch {
    return 'cancelled';      // the user closed the share sheet
  }
}
