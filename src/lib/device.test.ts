import { beforeEach, describe, expect, it, vi } from 'vitest';

// 13 Dec 2026: one free month per phone; the id sent at login/register and with billing status
async function load(native: boolean, plugin?: { deviceId: () => Promise<{ id: string }> }) {
  vi.resetModules();
  const store: Record<string, string> = {};
  vi.doMock('@capacitor/core', () => ({
    Capacitor: { isNativePlatform: () => native },
    registerPlugin: () => plugin,
  }));
  vi.doMock('@capacitor/preferences', () => ({
    Preferences: {
      get: async ({ key }: { key: string }) => ({ value: store[key] ?? null }),
      set: async ({ key, value }: { key: string; value: string }) => { store[key] = value; },
    },
  }));
  return { mod: await import('./device'), store };
}

describe('deviceId', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('is null on the web', async () => {
    const { mod } = await load(false);
    expect(await mod.deviceId()).toBeNull();
  });

  it('uses the Android ID on a phone', async () => {
    const { mod } = await load(true, { deviceId: async () => ({ id: 'abc123' }) });
    expect(await mod.deviceId()).toBe('android:abc123');
  });

  it('falls back to a saved random id when the Android ID cannot be read', async () => {
    const { mod, store } = await load(true, { deviceId: async () => { throw new Error('no'); } });
    const id = await mod.deviceId();
    expect(id).toMatch(/^app:/);
    expect(store['hd-device-id']).toBe(id);
  });
});
