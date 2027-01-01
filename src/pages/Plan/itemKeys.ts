import { pressKey } from '../../lib/amountExpr';
import { isTypingTarget } from '../../lib/dayDone';

const OPS: Record<string, string> = { '+': '+', '-': '−', '*': '×', '/': '÷', '.': '.' };

/**
 * 1 Jan 2027: a hardware key pressed in the item form goes to the Estimate keypad only when
 * no field has focus. Before, only the Name field was skipped, so a digit typed in Due day
 * was also added to the estimate. Returns the new estimate, or null when it does not change.
 */
export function keypadEdit(expr: string, target: Element | null, key: string): string | null {
  if (isTypingTarget(target)) return null;
  if (/^[0-9]$/.test(key) || OPS[key]) return pressKey(expr, OPS[key] ?? key);
  if (key === 'Backspace') return expr.slice(0, -1);
  return null;
}

/** Enter saves the form, except in the Name field (as before). */
export function keySaves(target: Element | null, key: string): boolean {
  return key === 'Enter' && (target as HTMLElement | null)?.id !== 'ifn';
}
