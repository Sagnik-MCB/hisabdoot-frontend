import { describe, expect, it, vi } from 'vitest';

vi.mock('@codetrix-studio/capacitor-google-auth', () => ({ GoogleAuth: {} }));
vi.mock('@capacitor/preferences', () => ({ Preferences: {} }));

const { backupDue, backupName, backupStale, filesToPrune, multipartBody, visibleBackups, ownBackups } = await import('./drive');

describe('Google Drive backup helpers (HIS-42)', () => {
  it('names files by local date and time', () => {
    expect(backupName(new Date(2026, 11, 6, 9, 5))).toBe('Hisabdoot_Backup_2026-12-06_0905.hdbak');
  });
  it('keeps the newest 30', () => {
    const files = Array.from({ length: 33 }, (_, i) => ({ id: String(i), name: '', createdTime: `2026-11-${String(i + 1).padStart(2, '0')}T00:00:00Z` }));
    expect(filesToPrune(files).map((f) => f.id)).toEqual(['2', '1', '0']);
    expect(filesToPrune(files.slice(0, 5))).toEqual([]);
  });
  it('is due once a day', () => {
    expect(backupDue(null, '2026-12-06')).toBe(true);
    expect(backupDue(new Date(2026, 11, 5, 23, 30).toISOString(), '2026-12-06')).toBe(true);
    expect(backupDue(new Date(2026, 11, 6, 0, 30).toISOString(), '2026-12-06')).toBe(false);
  });
  it('warns after 3 days without a backup', () => {
    const now = new Date('2026-12-06T12:00:00Z');
    expect(backupStale('2026-12-02T11:00:00Z', now)).toBe(true);
    expect(backupStale('2026-12-04T12:00:00Z', now)).toBe(false);
    expect(backupStale(null, now)).toBe(false);
  });
  it('builds a multipart upload body', () => {
    const b = multipartBody('xx', { name: 'a' }, 'DATA');
    expect(b.startsWith('--xx\r\nContent-Type: application/json')).toBe(true);
    expect(b).toContain('{"name":"a"}');
    expect(b.endsWith('DATA\r\n--xx--')).toBe(true);
  });
});

describe('signInError', () => {
  it('explains Google status codes', async () => {
    const { signInError } = await import('./drive');
    expect(signInError({ code: '10', message: 'Something went wrong' }).message).toContain('error 10');
    expect(signInError({ code: '12501' }).name).toBe('AbortError');
    expect(signInError({ code: '7' }).message).toContain('internet');
    expect(signInError({ message: 'Something went wrong' }).message).toBe('Google sign-in failed. Try again.');
  });
});

describe('backups per app user (phone testing 10 Dec 2026)', () => {
  const f = (id: string, hdUser?: string) => ({ id, name: id, createdTime: '2026-12-10T00:00:00Z', ...(hdUser ? { appProperties: { hdUser } } : {}) });
  const files = [f('mine', 'u1'), f('other', 'u2'), f('old')];
  it('a user sees their own and untagged older backups, not another user\'s', () => {
    expect(visibleBackups(files, 'u1').map((x) => x.id)).toEqual(['mine', 'old']);
    expect(visibleBackups(files, 'u2').map((x) => x.id)).toEqual(['other', 'old']);
  });
  it('pruning deletes only the user\'s own tagged backups', () => {
    expect(ownBackups(files, 'u1').map((x) => x.id)).toEqual(['mine']);
  });
});

describe('one backup at a time (local testing 11 Dec 2026)', () => {
  it('a manual and an automatic backup started together upload one file', async () => {
    vi.resetModules();
    const store = new Map<string, string>();
    vi.doMock('@capacitor/preferences', () => ({ Preferences: {
      get: async ({ key }: { key: string }) => ({ value: store.get(key) ?? null }),
      set: async ({ key, value }: { key: string; value: string }) => { store.set(key, value); },
      remove: async ({ key }: { key: string }) => { store.delete(key); },
    } }));
    vi.doMock('@codetrix-studio/capacitor-google-auth', () => ({ GoogleAuth: {
      initialize: async () => {}, refresh: async () => ({ accessToken: 't' }),
    } }));
    vi.doMock('./api', () => ({ backup: { export: async () => ({ a: 1 }) } }));
    vi.doMock('./crypto', () => ({ encryptBackup: async () => ({ ct: 'x' }), decryptBackup: async () => ({}) }));
    vi.doMock('../store/auth', () => ({ useAuthStore: { getState: () => ({ user: { id: 'u1' } }) } }));
    vi.doMock('../store/security', () => ({ allowAway: () => {} }));
    store.set('drive.u1.email', 'a@b.c');
    store.set('drive.u1.folder', 'F');
    let uploads = 0;
    vi.stubGlobal('fetch', async (url: string) => {
      if (url.includes('/about')) return new Response(JSON.stringify({ user: { emailAddress: 'a@b.c' } }));
      if (url.includes('/upload/')) { uploads++; await new Promise((r) => setTimeout(r, 20)); return new Response(JSON.stringify({ id: 'n', name: 'n', createdTime: '' })); }
      return new Response(JSON.stringify({ files: [] }));
    });
    const d = await import('./drive');
    const key = {} as CryptoKey;
    const [a, b] = await Promise.all([d.backupToDrive(key), d.backupToDrive(key)]);
    expect(uploads).toBe(1);
    expect(a).toBe(b);
    await d.backupToDrive(key);
    expect(uploads).toBe(2);
    vi.unstubAllGlobals();
  });
});
