import { useState } from 'react';
import { useUIStore } from '../../store';
import { copyText } from './actions';

/** Shows a recovery key once: key, Copy button, required "I have saved" checkbox. */
export default function RecoveryKeyReveal({ value, onDone, busy, doneLabel = 'Continue', note }: {
  value: string;
  onDone: () => void;
  busy?: boolean;
  doneLabel?: string;
  note?: string;
}) {
  const showToast = useUIStore((s) => s.showToast);
  const [saved, setSaved] = useState(false);
  return (
    <>
      <p className="muted" style={{ textAlign: 'left' }}>
        {note ?? 'Use it if you forget your app password. It is shown only now and we cannot show it again.'}
      </p>
      <p className="key" aria-label="Recovery key" style={{ userSelect: 'all', overflowWrap: 'anywhere' }}>{value}</p>
      <div className="acts" style={{ justifyContent: 'center' }}>
        <button type="button" className="btn sm ghost" onClick={async () => showToast((await copyText(value)) ? 'Recovery key copied.' : 'Could not copy. Write it down.')}>
          Copy
        </button>
      </div>
      <label className="chk" style={{ textAlign: 'left' }}>
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
        <span>I have saved my recovery key</span>
      </label>
      <button type="button" className="btn wide" disabled={!saved || busy} onClick={onDone}>{busy ? 'Saving…' : doneLabel}</button>
    </>
  );
}
