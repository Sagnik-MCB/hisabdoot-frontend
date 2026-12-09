import { useQuery, useQueryClient } from '@tanstack/react-query';
import { settings } from '../../lib/api';
import { useUIStore } from '../../store';
import { useEffect } from 'react';
import type { AppSettings } from '../../types';
import { applyTheme } from '../../lib/theme';

const THEMES = [
  { id: 'system', label: 'Follow phone', icon: '📱', desc: 'Matches your phone theme' },
  { id: 'light', label: 'Light', icon: '☀️', desc: 'Always light' },
  { id: 'dark', label: 'Dark', icon: '🌙', desc: 'Always dark' },
] as const;

export default function AppearanceScreen() {
  const { setSub, showToast } = useUIStore();
  const qc = useQueryClient();

  const { data: appSettings } = useQuery<AppSettings>({
    queryKey: ['settings'],
    queryFn: () => settings.get(),
  });

  const currentTheme = appSettings?.theme ?? 'system';

  // Keep this phone in step with the theme saved on the server.
  useEffect(() => { if (appSettings) applyTheme(currentTheme); }, [appSettings, currentTheme]);

  async function handleThemeChange(theme: AppSettings['theme']) {
    applyTheme(theme);
    qc.setQueryData<AppSettings>(['settings'], (old) => (old ? { ...old, theme } : old));
    const label = theme === 'system' ? 'follow phone' : theme;
    try {
      await settings.setTheme(theme);
      showToast(`Theme set to ${label}.`);
    } catch {
      showToast(`Theme set to ${label} on this phone. It will be saved when you are online.`);
    }
    void qc.invalidateQueries({ queryKey: ['settings'] });
  }

  return (
    <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
      <div className="shead">
        <button className="hbtn" onClick={() => setSub(null)} aria-label="Back">‹</button>
        <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Appearance</h2>
      </div>
      <div className="card">
        <h3>Theme</h3>
        <div className="seg">
          {THEMES.map((t) => (
            <button key={t.id} className={currentTheme === t.id ? 'on' : ''} onClick={() => handleThemeChange(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
