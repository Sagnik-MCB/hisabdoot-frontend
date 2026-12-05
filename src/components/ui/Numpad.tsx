import { DISPLAY_OPS, evalAmount, evaluateExpr, pressKey } from '../../lib/amountExpr';
import { fmt } from '../../lib/format';

const ROWS = [
  ['7', '8', '9', '÷'],
  ['4', '5', '6', '×'],
  ['1', '2', '3', '−'],
  ['.', '0', '=', '+'],
] as const;

export interface NumpadProps {
  expr: string;
  onChange: (expr: string) => void;
  /** Called by `=` when there is nothing left to calculate (the amount is a plain number). */
  onConfirm: () => void;
  txType?: string;
}

export default function Numpad({ expr, onChange, onConfirm, txType = '' }: NumpadProps) {
  const handleKey = (key: string) => {
    if (key === '=') {
      const v = evaluateExpr(expr);
      if (v !== null) onChange(v);
      else onConfirm();
      return;
    }
    onChange(pressKey(expr, key));
  };

  const r = evalAmount(expr);
  const showResult = r.ok && r.hasOp;

  return (
    <>
      <div className="amtrow">
        <div className={'amount ' + txType} aria-live="polite">
          {expr ? (
            <>{expr}{showResult && <span className={r.paise <= 0 ? 'neg' : ''}> = {fmt(r.paise)}</span>}</>
          ) : null}
        </div>
        <button type="button" className="ico" aria-label="Backspace" onClick={() => onChange(expr.slice(0, -1))}>⌫</button>
      </div>
      <div className="pad">
        {ROWS.flat().map((key) => (
          <button
            key={key}
            type="button"
            className={(DISPLAY_OPS as readonly string[]).includes(key) ? 'op' : ''}
            aria-label={key === '=' ? 'Calculate' : undefined}
            onClick={() => handleKey(key)}
          >
            {key}
          </button>
        ))}
      </div>
    </>
  );
}
