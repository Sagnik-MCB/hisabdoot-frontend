/**
 * HIS-73 (decision 06 Dec 2026): WhatsApp number rules, the same as the server's
 * app/services/phone.py. A 10-digit number starting 6-9 is Indian (+91), also with a leading 0
 * or 91; other countries need + and 8-15 digits. Returns "+<digits>" or null when invalid.
 */
export function normalizePhone(raw: string): string | null {
  let s = (raw ?? '').replace(/[\s\-().]/g, '');
  if (s.startsWith('00')) s = '+' + s.slice(2);
  const plus = s.startsWith('+');
  let d = plus ? s.slice(1) : s;
  if (!/^\d+$/.test(d)) return null;
  if (plus) {
    if (d.startsWith('91') && !/^91[6-9]\d{9}$/.test(d)) return null;
    return d.length >= 8 && d.length <= 15 ? '+' + d : null;
  }
  if (d.startsWith('0')) d = d.slice(1);
  if (/^[6-9]\d{9}$/.test(d)) return '+91' + d;
  if (/^91[6-9]\d{9}$/.test(d)) return '+' + d;
  return null;
}

/** "+919876543210" -> "+91 98765 43210"; other numbers are shown as stored. */
export function phoneLabel(p: string | null | undefined): string {
  if (!p) return '';
  const m = /^\+91(\d{5})(\d{5})$/.exec(p);
  return m ? `+91 ${m[1]} ${m[2]}` : p;
}
