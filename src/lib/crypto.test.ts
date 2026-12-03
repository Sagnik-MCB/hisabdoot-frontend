import { describe, it, expect } from 'vitest';
import {
  generateDek, exportDek, importDek, makeKeyBundle, unwrapWithSecret, wrapWithSecret,
  encryptString, decryptString, encryptBackup, decryptBackup, normalizeRecoveryKey,
} from './crypto';

// Low iteration count keeps the suite fast; the production default is 600k.
const ITER = 1_000;

describe('crypto', () => {
  it('wraps and unwraps the DEK with password and recovery key', async () => {
    const dek = await generateDek();
    const raw = await exportDek(dek);
    const b = await makeKeyBundle(dek, 'secret123', 'abcd-efgh-ijkl-mnop', ITER);
    expect(b.kdf_iter).toBe(ITER);

    const viaPw = await unwrapWithSecret(b.wrapped_dek_pw, b.salt_pw, 'secret123', ITER);
    expect(await exportDek(viaPw)).toBe(raw);

    // recovery key is normalised (dashes, spaces, case)
    const viaRk = await unwrapWithSecret(b.wrapped_dek_rk, b.salt_rk, normalizeRecoveryKey(' ABCD EFGH-ijkl-MNOP '), ITER);
    expect(await exportDek(viaRk)).toBe(raw);
  });

  it('rejects a wrong password', async () => {
    const dek = await generateDek();
    const [salt, wrapped] = await wrapWithSecret(dek, 'right-one', ITER);
    await expect(unwrapWithSecret(wrapped, salt, 'wrong-one', ITER)).rejects.toBeTruthy();
  });

  it('round-trips string fields and uses a fresh IV each time', async () => {
    const dek = await generateDek();
    const a = await encryptString(dek, 'Gift for Maa ₹500 🎁');
    const b = await encryptString(dek, 'Gift for Maa ₹500 🎁');
    expect(a).not.toBe(b);
    expect(await decryptString(dek, a)).toBe('Gift for Maa ₹500 🎁');
    const other = await generateDek();
    await expect(decryptString(other, a)).rejects.toBeTruthy();
  });

  it('exports/imports DEK and round-trips a backup file', async () => {
    const dek = await importDek(await exportDek(await generateDek()));
    const data = { version: 2, data: { accounts: [{ id: 'a', name: 'Cash' }] } };
    const file = await encryptBackup(dek, data);
    expect(file.format).toBe('hdbak');
    expect(file.v).toBe(1);
    expect(await decryptBackup(dek, JSON.parse(JSON.stringify(file)))).toEqual(data);
    await expect(decryptBackup(dek, { format: 'other' })).rejects.toThrow('not_hdbak');
  });
});
