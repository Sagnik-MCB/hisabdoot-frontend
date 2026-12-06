import { describe, expect, it } from 'vitest';
import { normalizePhone, phoneLabel } from './phone';

describe('WhatsApp number rules (HIS-73)', () => {
  it.each([
    ['9876543210', '+919876543210'], ['98765 43210', '+919876543210'], ['09876543210', '+919876543210'],
    ['919876543210', '+919876543210'], ['+91 98765-43210', '+919876543210'], ['(+91) 98765 43210', '+919876543210'],
    ['+44 20 7946 0958', '+442079460958'], ['0044 2079460958', '+442079460958'],
  ])('%s -> %s', (raw, out) => expect(normalizePhone(raw)).toBe(out));
  it.each(['', '1', '12345', '5876543210', '98765432', '+91 5876543210', '+1234567', 'abc9876543210', '+1234567890123456'])(
    'refuses %s', (raw) => expect(normalizePhone(raw)).toBeNull());
  it('labels', () => {
    expect(phoneLabel('+919876543210')).toBe('+91 98765 43210');
    expect(phoneLabel('+442079460958')).toBe('+442079460958');
    expect(phoneLabel(null)).toBe('');
  });
});
