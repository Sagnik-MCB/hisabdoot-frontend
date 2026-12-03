import { create } from 'zustand';
import { Preferences } from '@capacitor/preferences';

/** Login session (separate from the app lock). Tokens persist; unlock tokens never do. */

export interface AuthUser { id: string; email: string; }

interface AuthState {
  hydrated: boolean;
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  hydrate: () => Promise<void>;
  setSession: (s: { access_token: string; refresh_token: string; user: AuthUser }) => Promise<void>;
  setTokens: (access: string, refresh: string) => Promise<void>;
  setUser: (user: AuthUser) => Promise<void>;
  clear: () => Promise<void>;
}

const KEY = 'hd_auth';

async function persist(s: Pick<AuthState, 'user' | 'accessToken' | 'refreshToken'>) {
  if (!s.refreshToken) { await Preferences.remove({ key: KEY }); return; }
  await Preferences.set({ key: KEY, value: JSON.stringify({ user: s.user, accessToken: s.accessToken, refreshToken: s.refreshToken }) });
}

export const useAuthStore = create<AuthState>((set, get) => ({
  hydrated: false,
  user: null,
  accessToken: null,
  refreshToken: null,

  hydrate: async () => {
    try {
      const { value } = await Preferences.get({ key: KEY });
      if (value) {
        const v = JSON.parse(value) as Partial<AuthState>;
        set({ user: v.user ?? null, accessToken: v.accessToken ?? null, refreshToken: v.refreshToken ?? null });
      }
    } catch { /* corrupted storage → treat as logged out */ }
    set({ hydrated: true });
  },

  setSession: async ({ access_token, refresh_token, user }) => {
    set({ user, accessToken: access_token, refreshToken: refresh_token });
    await persist(get());
  },

  setTokens: async (accessToken, refreshToken) => {
    set({ accessToken, refreshToken });
    await persist(get());
  },

  setUser: async (user) => {
    set({ user });
    await persist(get());
  },

  clear: async () => {
    set({ user: null, accessToken: null, refreshToken: null });
    await Preferences.remove({ key: KEY });
  },
}));
