import { describe, expect, it } from 'vitest';
import { keypadEdit, keySaves } from './itemKeys';

// tests run without a DOM: plain objects with the fields the checks read
const el = (tag: string, type?: string, id = '') =>
  ({ tagName: tag.toUpperCase(), type, id, isContentEditable: false }) as unknown as Element;
const dueDay = el('input', 'number', 'ifdu');
const name = el('input', 'text', 'ifn');
const body = el('div');

/** The item form's state as the keyboard handler changes it. */
function press(form: { expr: string; dueDay: string }, target: Element, key: string) {
  const next = keypadEdit(form.expr, target, key);
  return next === null ? form : { ...form, expr: next };
}

describe('Plan item form: Due day and Estimate stay separate (1 Jan 2027)', () => {
  it('typing a digit in Due day does not change the estimate', () => {
    const form = { expr: '500', dueDay: '1' };
    for (const k of ['1', '5', '.', '-', 'Backspace']) expect(press(form, dueDay, k)).toBe(form);
  });
  it('typing in Name does not change the estimate either', () => {
    expect(keypadEdit('500', name, '7')).toBeNull();
  });
  it('the estimate keypad changes only the estimate, never Due day', () => {
    let form = { expr: '', dueDay: '15' };
    for (const k of ['2', '5', '0', '+', '5']) form = press(form, body, k);
    expect(form).toEqual({ expr: '250+5', dueDay: '15' });
    form = press(form, body, 'Backspace');
    expect(form).toEqual({ expr: '250+', dueDay: '15' });
    expect(keypadEdit('2', body, 'Shift')).toBeNull();
  });
  it('Enter saves from Due day and the keypad, not from Name', () => {
    expect(keySaves(dueDay, 'Enter')).toBe(true);
    expect(keySaves(body, 'Enter')).toBe(true);
    expect(keySaves(name, 'Enter')).toBe(false);
    expect(keySaves(dueDay, '5')).toBe(false);
  });
});
