import { evalExpr } from '../../lib/calc';
import { fmt } from '../../lib/format';

const ROWS = [
  ['7', '8', '9', '÷'],
  ['4', '5', '6', '×'],
  ['1', '2', '3', '−'],
  ['.', '0', '=', '+'],
] as const;

const OPS = ['+', '−', '×', '÷'] as const;

export interface NumpadProps {
  expr: string;
  onChange: (expr: string) => void;
  onConfirm: () => void;
  txType?: string;
}

export default function Numpad({ expr, onChange, onConfirm, txType = '' }: NumpadProps) {
  const handleKey = (key: string) => {
    if (key === '=') { onConfirm(); return; }
    const ops = OPS as readonly string[];
    if (ops.includes(key)) {
      const last = expr.slice(-1);
      if (ops.includes(last)) { onChange(expr.slice(0, -1) + key); return; }
      if (expr === '') return;
    }
    onChange(expr + key);
  };

  const rawExpr = expr.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/');
  const result = evalExpr(rawExpr);
  const hasOp = /[+\-*/]/.test(rawExpr) && rawExpr.length > 1;

  return (
    <>
      <div className="amtrow">
        <div className={'amount ' + txType}>
          {expr ? (
            <>{expr}{hasOp && !isNaN(result) && <span>= {fmt(Math.round(result * 100))}</span>}</>
          ) : null}
        </div>
        <button type="button" className="ico" aria-label="Backspace" onClick={() => onChange(expr.slice(0, -1))}>⌫</button>
      </div>
      <div className="pad">
        {ROWS.flat().map((key) => (
          <button
            key={key}
            type="button"
            className={(OPS as readonly string[]).includes(key) ? 'op' : ''}
            onClick={() => handleKey(key)}
          >
            {key}
          </button>
        ))}
      </div>
    </>
  );
}
