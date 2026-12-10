import { describe, expect, it } from 'vitest';
import { amountError, evalAmount, evaluateExpr, exprToPaise, pressKey } from './amountExpr';

const paise = (e: string) => {
  const r = evalAmount(e);
  return r.ok ? r.paise : r.reason;
};

describe('evalAmount (HIS-22)', () => {
  it('adds bills exactly in paise', () => {
    expect(paise('100+50.5')).toBe(15050);
    expect(paise('0.1+0.2')).toBe(30);
    expect(paise('250+120')).toBe(37000);
    expect(paise('1,00,000')).toBe(10000000);
  });
  it('follows operator precedence', () => {
    expect(paise('2+3×4')).toBe(1400);
    expect(paise('100−20÷4')).toBe(9500);
    expect(paise('12.50×3')).toBe(3750);
  });
  it('rounds once, half away from zero', () => {
    expect(paise('10÷3')).toBe(333);
    expect(paise('0.05÷2')).toBe(3);
    expect(paise('20÷3')).toBe(667);
  });
  it('accepts ASCII operators and a trailing operator while typing', () => {
    expect(paise('10*2-5/5')).toBe(1900);
    expect(paise('120+')).toBe(12000);
  });
  it('rejects bad input', () => {
    expect(paise('')).toBe('empty');
    expect(paise('1..2')).toBe('invalid');
    expect(paise('1.234')).toBe('invalid');
    expect(paise('5÷0')).toBe('div_zero');
    expect(paise('×5')).toBe('invalid');
    expect(paise('abc')).toBe('invalid');
    expect(paise('1+(2)')).toBe('invalid');
    expect(paise('99999999999')).toBe('too_large');
  });
  it('never turns a negative result into a positive amount', () => {
    expect(paise('5−10')).toBe(-500);
    expect(exprToPaise('5−10')).toBe(0);
    expect(exprToPaise('10−10')).toBe(0);
    expect(amountError('5−10')).toBe('Amount must be above zero.');
    expect(amountError('0')).toBe('Amount must be above zero.');
    expect(amountError('12.5')).toBeNull();
  });
});

describe('pressKey', () => {
  const type = (keys: string) => [...keys].reduce(pressKey, '');
  it('builds expressions', () => {
    expect(type('12+3')).toBe('12+3');
    expect(type('.5')).toBe('0.5');
    expect(type('1.234')).toBe('1.23');
    expect(type('1..2')).toBe('1.2');
    expect(type('007')).toBe('7');
    expect(type('5+×2')).toBe('5×2');
    expect(type('+5')).toBe('5');
    expect(type('−5')).toBe('−5');
  });
});

describe('manual test 10 Dec 2026', () => {
  it('a negative result has nothing left to calculate', () => {
    expect(evaluateExpr('5−10')).toBe('-5');
    expect(evaluateExpr('-5')).toBeNull();
    expect(amountError('-5')).toBe('Amount must be above zero.');
    expect(evaluateExpr('−5+2')).toBe('-3');
  });
});
