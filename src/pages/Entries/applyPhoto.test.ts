import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls: string[] = [];
vi.mock('../../lib/api', () => ({
  transactions: {
    putPhoto: async (id: string, _url: string, enc: boolean) => { calls.push(`put ${id} ${enc ? 'encrypted' : 'plain'}`); },
    deletePhoto: async (id: string) => { calls.push(`delete ${id}`); },
    getPhoto: async () => 'data:image/jpeg;base64,AAAA',
  },
}));

const { applyPhoto } = await import('./EntryExtras');
const added = { added: 'data:image/jpeg;base64,AAAA', removed: false };

describe('bill photo of a new entry (phone check 11 Dec 2026)', () => {
  beforeEach(() => { calls.length = 0; });
  it('a new hidden entry uploads its photo encrypted', async () => {
    // the create path: there is no "before" step, the entry is born hidden
    await applyPhoto({ id: 't1', is_hidden: true }, added, true, false, 'after');
    expect(calls).toEqual(['put t1 encrypted']);
  });
  it('a new visible entry uploads it plain', async () => {
    await applyPhoto({ id: 't2', is_hidden: false }, added, false, false, 'after');
    expect(calls).toEqual(['put t2 plain']);
  });
  it('hiding an existing entry encrypts before and does not upload twice', async () => {
    await applyPhoto({ id: 't3', is_hidden: true }, added, false, false, 'before');
    await applyPhoto({ id: 't3', is_hidden: true }, added, false, false, 'after');
    expect(calls).toEqual(['put t3 encrypted']);
  });
});
