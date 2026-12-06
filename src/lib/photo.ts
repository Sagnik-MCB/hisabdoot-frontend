/**
 * HIS-79 bill photo (decision 06 Dec 2026): the phone shrinks the picture to at most 1600 px on
 * its long side and saves it as JPEG under 300 KB before it leaves the phone.
 */
export const PHOTO_MAX_SIDE = 1600;
export const PHOTO_MAX_BYTES = 300_000;
const QUALITIES = [0.82, 0.72, 0.62, 0.52, 0.42, 0.34];

/** Size that fits `max` on the long side, keeping the shape; never enlarges. */
export function fitSize(w: number, h: number, max = PHOTO_MAX_SIDE): { w: number; h: number } {
  if (w <= 0 || h <= 0) return { w: 0, h: 0 };
  const s = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)) };
}

/** Bytes behind a base64 data URL. */
export function dataUrlBytes(url: string): number {
  const b64 = url.slice(url.indexOf(',') + 1);
  const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.floor((b64.length * 3) / 4) - pad;
}

/**
 * Tries each quality, then smaller sizes, until the JPEG is under the limit.
 * `encode(w, h, q)` returns a data URL (a canvas in the app, a stub in tests).
 */
export async function shrinkWith(w0: number, h0: number, encode: (w: number, h: number, q: number) => Promise<string>,
  maxBytes = PHOTO_MAX_BYTES): Promise<string> {
  let { w, h } = fitSize(w0, h0);
  for (let round = 0; round < 4; round++) {
    for (const q of QUALITIES) {
      const url = await encode(w, h, q);
      if (dataUrlBytes(url) <= maxBytes) return url;
    }
    ({ w, h } = fitSize(w, h, Math.round(Math.max(w, h) * 0.75)));
  }
  throw new Error('photo_too_large');
}

/** A picked image file → a JPEG data URL under the limit (browser canvas). */
export async function shrinkPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    return await shrinkWith(bitmap.width, bitmap.height, async (w, h, q) => {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) throw new Error('no_canvas');
      ctx.fillStyle = '#fff';               // transparent PNGs get a white page, not black
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(bitmap, 0, 0, w, h);
      return c.toDataURL('image/jpeg', q);
    });
  } finally {
    bitmap.close();
  }
}
