import { describe, expect, it } from 'vitest';
import { dataUrlBytes, fitSize, shrinkWith } from './photo';

const urlOf = (bytes: number) => 'data:image/jpeg;base64,' + 'A'.repeat(Math.ceil(bytes / 3) * 4);

describe('photo (HIS-79)', () => {
  it('fits the long side to 1600 px and never enlarges', () => {
    expect(fitSize(4000, 3000)).toEqual({ w: 1600, h: 1200 });
    expect(fitSize(3000, 4000)).toEqual({ w: 1200, h: 1600 });
    expect(fitSize(800, 600)).toEqual({ w: 800, h: 600 });
  });

  it('counts the bytes behind a data URL', () => {
    expect(dataUrlBytes('data:image/jpeg;base64,QUJD')).toBe(3);
    expect(dataUrlBytes('data:image/jpeg;base64,QUI=')).toBe(2);
  });

  it('lowers the quality, then the size, until it is under 300 KB', async () => {
    const calls: [number, number, number][] = [];
    // bytes grow with pixels and quality
    const enc = async (w: number, h: number, q: number) => { calls.push([w, h, q]); return urlOf(w * h * q * 0.6); };
    const url = await shrinkWith(4000, 3000, enc);
    expect(dataUrlBytes(url)).toBeLessThanOrEqual(300_000);
    expect(calls[0]).toEqual([1600, 1200, 0.82]);
    expect(calls.some(([w]) => w < 1600)).toBe(true);
  });

  it('gives up on a picture that cannot get small enough', async () => {
    await expect(shrinkWith(100, 100, async () => urlOf(1_000_000))).rejects.toThrow('photo_too_large');
  });
});
