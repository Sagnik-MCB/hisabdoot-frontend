import { useQuery, useQueryClient } from '@tanstack/react-query';
import { settings } from '../../lib/api';
import { useUIStore } from '../../store';
import { useEffect } from 'react';
import type { AppSettings } from '../../types';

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

  useEffect(() => {
    // Apply theme
    if (currentTheme === 'system') {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
    } else {
      document.documentElement.setAttribute('data-theme', currentTheme);
    }
  }, [currentTheme]);

  async function handleThemeChange(theme: AppSettings['theme']) {
    try {
      await settings.setTheme(theme);
      qc.invalidateQueries({ queryKey: ['settings'] });

      // Apply immediately
      if (theme === 'system') {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
      } else {
        document.documentElement.setAttribute('data-theme', theme);
      }

      showToast(`Theme set to ${theme === 'system' ? 'follow phone' : theme}.`);
    } catch {
      // Apply locally anyway
      if (theme === 'system') {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
      } else {
        document.documentElement.setAttribute('data-theme', theme);
      }
      showToast(`Theme set to ${theme} (offline).`);
    }
  }

  return (
    <div className="flex-1 overflow-y-auto overscroll-contain pb-6">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 pt-4 pb-3">
        <button
          onClick={() => setSub(null)}
          className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[var(--page)] transition-colors text-[var(--mute)]"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path d="M13 4l-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h1 className="text-[20px] font-bold text-[var(--ink)]">Appearance</h1>
      </div>

      {/* Theme segmented */}
      <div className="bg-[var(--card)] border-y border-[var(--line)] px-4 py-5">
        <p className="text-[13px] font-semibold text-[var(--mute)] mb-4">Theme</p>
        <div className="flex flex-col gap-3">
          {THEMES.map((t) => (
            <button
              key={t.id}
              onClick={() => handleThemeChange(t.id)}
              className={`flex items-center gap-3 p-4 rounded-2xl border-2 transition-colors text-left ${
                currentTheme === t.id
                  ? 'border-[var(--brand)] bg-[var(--tint)]'
                  : 'border-[var(--line)] bg-[var(--card)]'
              }`}
            >
              <span className="text-[28px]">{t.icon}</span>
              <div className="flex-1">
                <p
                  className={`text-[15px] font-semibold ${
                    currentTheme === t.id ? 'text-[var(--brand)]' : 'text-[var(--ink)]'
                  }`}
                >
                  {t.label}
                </p>
                <p className="text-[12px] text-[var(--mute)]">{t.desc}</p>
              </div>
              {currentTheme === t.id && (
                <div className="w-6 h-6 rounded-full bg-[var(--brand)] flex items-center justify-center flex-shrink-0">
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <path d="M2 6l3 3 5-5" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
