/**
 * HIS-22 (EN-02): keypad calculator in exact paise.
 *
 * Parses "250+120.50×2" style input without eval/Function and without floating point:
 * every number is a rational in paise (BigInt numerator/denominator), and the final value
 * is rounded once, half away from zero, to whole paise (NF-03).
 * Operators: + − × ÷ (ASCII + - * / also accepted), usual precedence, left to right.
 */
import { paiseToRupeeStr } from './calc';

export type ExprError = 'empty' | 'invalid' | 'div_zero' | 'too_large';

/** ok=false carries a reason; paise is 0 then. (Flat shape: the app is not in strict mode.) */
export interface ExprResult {
  ok: boolean;
  paise: number;
  hasOp: boolean;
  reason?: ExprError;
}

const fail = (reason: ExprError): ExprResult => ({ ok: false, paise: 0, hasOp: false, reason });

/** ₹10 crore: same cap as the server (schemas/transaction.py MAX_AMT). */
export const MAX_PAISE = 10_000_000_000;

const OP_MAP: Record<string, string> = { '+': '+', '-': '-', '−': '-', '*': '*', '×': '*', '/': '/', '÷': '/' };
export const DISPLAY_OPS = ['+', '−', '×', '÷'] as const;

interface Frac { n: bigint; d: bigint } // value = n / d paise, d > 0

const gcd = (a: bigint, b: bigint): bigint => {
  a = a < 0n ? -a : a;
  while (b) [a, b] = [b, a % b];
  return a || 1n;
};
const norm = ({ n, d }: Frac): Frac => {
  if (d < 0n) { n = -n; d = -d; }
  const g = gcd(n, d);
  return { n: n / g, d: d / g };
};

type Tok = { k: 'num'; v: Frac } | { k: 'op'; v: string };

function tokenize(src: string): Tok[] | null {
  const out: Tok[] = [];
  let i = 0;
  const s = src.replace(/[\s,]/g, '');
  while (i < s.length) {
    const ch = s[i];
    if (OP_MAP[ch]) {
      out.push({ k: 'op', v: OP_MAP[ch] });
      i++;
      continue;
    }
    const m = /^(\d*)(?:\.(\d*))?/.exec(s.slice(i));
    if (!m || m[0] === '' || m[0] === '.') return null;
    const whole = m[1] || '0';
    const frac = m[2] ?? '';
    if (frac.length > 2) return null; // paise has two decimals
    // rupees → paise: whole*100 + frac (padded to 2)
    const paise = BigInt(whole) * 100n + BigInt((frac + '00').slice(0, 2));
    out.push({ k: 'num', v: { n: paise, d: 1n } });
    i += m[0].length;
  }
  return out;
}

/** Evaluate a keypad expression. Trailing operators are ignored while typing ("120+"). */
export function evalAmount(expr: string): ExprResult {
  const toks = tokenize(expr ?? '');
  if (toks === null) return fail('invalid');
  while (toks.length && toks[toks.length - 1].k === 'op') toks.pop();
  if (!toks.length) return fail('empty');

  // Leading minus is allowed only to produce a (rejected) negative result: "−5" → −500.
  const signed = toks[0].k === 'op';
  if (signed) {
    if (toks[0].v !== '-' && toks[0].v !== '+') return fail('invalid');
    toks.unshift({ k: 'num', v: { n: 0n, d: 1n } });
  }
  // strict alternation num op num op ... num
  for (let i = 0; i < toks.length; i++) {
    if ((i % 2 === 0) !== (toks[i].k === 'num')) return fail('invalid');
  }
  // A sign alone ("-5", e.g. after `=` on 5−10) leaves nothing to calculate, so Save shows
  // "Amount must be above zero" instead of calculating again (manual test 10 Dec 2026).
  const hasOp = toks.length > (signed ? 3 : 1);

  // first pass: × and ÷ ; second pass: + and −
  const terms: Frac[] = [];
  const signs: string[] = [];
  let cur = (toks[0] as { v: Frac }).v;
  for (let i = 1; i < toks.length; i += 2) {
    const op = toks[i].v as string;
    const rhs = (toks[i + 1] as { v: Frac }).v;
    if (op === '*') {
      // paise × paise would square the unit: the right operand is a plain number (rupees → factor)
      cur = norm({ n: cur.n * rhs.n, d: cur.d * rhs.d * 100n });
    } else if (op === '/') {
      if (rhs.n === 0n) return fail('div_zero');
      cur = norm({ n: cur.n * rhs.d * 100n, d: cur.d * rhs.n });
    } else {
      terms.push(cur);
      signs.push(op);
      cur = rhs;
    }
  }
  terms.push(cur);
  let acc: Frac = terms[0];
  for (let i = 1; i < terms.length; i++) {
    const t = terms[i];
    const n = signs[i - 1] === '+' ? acc.n * t.d + t.n * acc.d : acc.n * t.d - t.n * acc.d;
    acc = norm({ n, d: acc.d * t.d });
  }

  // round half away from zero to whole paise
  const neg = acc.n < 0n;
  const absN = neg ? -acc.n : acc.n;
  let q = absN / acc.d;
  if ((absN % acc.d) * 2n >= acc.d) q += 1n;
  const big = neg ? -q : q;
  if (big > BigInt(MAX_PAISE) || big < -BigInt(MAX_PAISE)) return fail('too_large');
  return { ok: true, paise: Number(big), hasOp };
}

/** `=` on an expression: its result as keypad text, or null when there is nothing to calculate. */
export function evaluateExpr(expr: string): string | null {
  const r = evalAmount(expr);
  return r.ok && r.hasOp ? paiseToRupeeStr(r.paise) : null;
}

/** Amount for saving: whole paise above zero, otherwise 0 (EN-02: zero or less cannot be saved). */
export function exprToPaise(expr: string): number {
  const r = evalAmount(expr);
  return r.ok && r.paise > 0 ? r.paise : 0;
}

/** Message for an amount that cannot be saved, or null when it is fine. */
export function amountError(expr: string): string | null {
  const r = evalAmount(expr);
  if (!r.ok) {
    if (r.reason === 'empty') return 'Enter an amount.';
    if (r.reason === 'div_zero') return 'Cannot divide by zero.';
    if (r.reason === 'too_large') return 'Amount is too large.';
    return 'Check the amount: at most two digits after the point.';
  }
  return r.paise > 0 ? null : 'Amount must be above zero.';
}

/** Next keypad state after a key press; blocks input that can never become valid. */
export function pressKey(expr: string, key: string): string {
  const isOp = (c: string) => (DISPLAY_OPS as readonly string[]).includes(c);
  const last = expr.slice(-1);
  if (expr.length >= 60 && key !== '⌫') return expr;   // break testing 09 Dec 2026: no endless input
  if (isOp(key)) {
    if (expr === '') return key === '−' ? key : expr;   // allow leading minus only
    if (isOp(last)) return expr.length === 1 ? expr : expr.slice(0, -1) + key; // replace operator
    return expr + key;
  }
  // current number = text after the last operator
  const curNum = expr.split(/[+−×÷]/).pop() ?? '';
  if (key === '.') {
    if (curNum.includes('.')) return expr;
    return expr + (curNum === '' ? '0.' : '.');
  }
  if (/^\d$/.test(key)) {
    const dot = curNum.indexOf('.');
    if (dot >= 0 && curNum.length - dot > 2) return expr;       // two decimals max
    if (curNum === '0') return expr.slice(0, -1) + key;           // no leading zeros
    if (expr.length >= 40) return expr;
    return expr + key;
  }
  return expr;
}
