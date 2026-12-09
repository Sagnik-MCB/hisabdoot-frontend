import type { AppSettings } from '../types';

/**
 * Phone testing 09 Dec 2026: the server stores "auto" for "Follow phone"; the app calls it "system".
 * The chosen theme is also kept on this phone so it is applied at start, before settings load.
 */
export type Theme = AppSettings['theme'];
const KEY = 'hd_theme';

export const themeFromServer = (t: unknown): Theme => (t === 'light' || t === 'dark' ? t : 'system');
export const themeToServer = (t: Theme): string => (t === 'system' ? 'auto' : t);

export function savedTheme(): Theme {
  try { return themeFromServer(localStorage.getItem(KEY)); } catch { return 'system'; }
}

export function applyTheme(t: Theme = savedTheme()): void {
  try { localStorage.setItem(KEY, t); } catch { /* private mode */ }
  const dark = t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
}
