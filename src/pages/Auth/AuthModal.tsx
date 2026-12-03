import { useState, useRef, useEffect } from 'react';
import Sheet from '../../components/ui/Sheet';
import { settings } from '../../lib/api';
import { useUIStore } from '../../store';

type AuthMode = 'password' | 'pattern' | 'fingerprint' | 'face' | 'recovery';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  reason?: string;
}

const DOT_POSITIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const DOT_COORDS: Record<number, { x: number; y: number }> = {
  1: { x: 48, y: 48 }, 2: { x: 120, y: 48 }, 3: { x: 192, y: 48 },
  4: { x: 48, y: 120 }, 5: { x: 120, y: 120 }, 6: { x: 192, y: 120 },
  7: { x: 48, y: 192 }, 8: { x: 120, y: 192 }, 9: { x: 192, y: 192 },
};

const MODES: { id: AuthMode; label: string }[] = [
  { id: 'password', label: 'Password' },
  { id: 'pattern', label: 'Pattern' },
  { id: 'fingerprint', label: 'Fingerprint' },
  { id: 'face', label: 'Face' },
];

export default function AuthModal({ open, onClose, onSuccess, reason }: AuthModalProps) {
  const { setUnlocked, setAppLocked, showToast, closeSheet } = useUIStore();
  const [mode, setMode] = useState<AuthMode>('password');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [lockoutUntil, setLockoutUntil] = useState<number | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [patternNodes, setPatternNodes] = useState<number[]>([]);
  const [drawing, setDrawing] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const [recoveryKey, setRecoveryKey] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [fpScanning, setFpScanning] = useState(false);

  const isLockedOut = lockoutUntil !== null && Date.now() < lockoutUntil;
  const lockoutRemaining = isLockedOut ? Math.ceil((lockoutUntil! - Date.now()) / 1000) : 0;

  useEffect(() => {
    if (!isLockedOut) return;
    const t = setInterval(() => {
      if (Date.now() >= lockoutUntil!) { setLockoutUntil(null); setAttempts(0); }
    }, 1000);
    return () => clearInterval(t);
  }, [isLockedOut, lockoutUntil]);

  async function handlePasswordUnlock() {
    if (isLockedOut) return;
    setError(''); setLoading(true);
    try { await settings.unlock({ password }); handleSuccess(); }
    catch { handleFailure(); } finally { setLoading(false); }
  }

  async function handlePatternCheck() {
    if (patternNodes.length < 4) { setError('Pattern too short (min 4 nodes).'); return; }
    setLoading(true);
    try { await settings.unlock({ pattern: patternNodes.join('') }); handleSuccess(); }
    catch { handleFailure(); setPatternNodes([]); } finally { setLoading(false); }
  }

  async function handleFingerprintScan() {
    setFpScanning(true);
    await new Promise((r) => setTimeout(r, 1500));
    setFpScanning(false);
    handleSuccess();
  }

  async function handleRecoveryReset() {
    if (!recoveryKey.trim() || !newPwd) { setError('Enter recovery key and new password.'); return; }
    setLoading(true);
    try {
      await settings.unlock({ recovery_key: recoveryKey.trim() });
      await settings.changePassword({ current_password: '', new_password: newPwd });
      showToast('Password reset successfully.');
      handleSuccess();
    } catch { setError('Invalid recovery key.'); } finally { setLoading(false); }
  }

  function handleSuccess() {
    setUnlocked(true); setAppLocked(false); setAttempts(0); setLockoutUntil(null);
    onSuccess?.(); closeSheet(); onClose();
  }

  function handleFailure() {
    const n = attempts + 1; setAttempts(n);
    if (n >= 5) { setLockoutUntil(Date.now() + 30000); setError('Too many attempts. Locked for 30 seconds.'); }
    else { setError(`Incorrect. ${5 - n} attempt${5 - n !== 1 ? 's' : ''} remaining.`); }
  }

  function getNodeFromPoint(x: number, y: number): number | null {
    for (const [nodeStr, pos] of Object.entries(DOT_COORDS)) {
      const node = Number(nodeStr);
      if (Math.abs(x - pos.x) < 24 && Math.abs(y - pos.y) < 24) return node;
    }
    return null;
  }

  function handleSvgPointerDown(e: React.PointerEvent<SVGSVGElement>) {
    const rect = svgRef.current!.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (240 / rect.width);
    const y = (e.clientY - rect.top) * (240 / rect.height);
    const node = getNodeFromPoint(x, y);
    if (node !== null) { setDrawing(true); setPatternNodes([node]); }
  }

  function handleSvgPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!drawing) return;
    const rect = svgRef.current!.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (240 / rect.width);
    const y = (e.clientY - rect.top) * (240 / rect.height);
    const node = getNodeFromPoint(x, y);
    if (node !== null && !patternNodes.includes(node)) setPatternNodes((prev) => [...prev, node]);
  }

  return (
    <Sheet open={open} onClose={onClose} title="Unlock Hisabdoot">
      <div style={{ paddingBottom: 32 }}>
        {reason && <p className="note">{reason}</p>}

        {mode !== 'recovery' && (
          <div style={{ padding: '0 16px 16px' }}>
            <div className="seg">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  className={mode === m.id ? 'on' : ''}
                  onClick={() => { setMode(m.id); setError(''); setPatternNodes([]); }}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {isLockedOut && (
          <div className="banner warn" style={{ margin: '0 16px 12px' }}>
            <span>Too many failed attempts. Try again in {lockoutRemaining}s.</span>
          </div>
        )}

        {mode === 'password' && (
          <div className="card">
            <label className="f">Password
              <input type="password" value={password}
                onChange={(e) => { setPassword(e.target.value); setError(''); }}
                placeholder="Enter password" autoFocus
                onKeyDown={(e) => e.key === 'Enter' && handlePasswordUnlock()}
                disabled={isLockedOut}
              />
            </label>
            {error && <p className="err">{error}</p>}
            <button className="btn wide" onClick={handlePasswordUnlock} disabled={loading || isLockedOut || !password}>
              {loading ? 'Checking…' : 'Unlock'}
            </button>
            <button onClick={handleSuccess} className="link" style={{ textAlign: 'center', display: 'block', margin: '4px auto 0' }}>
              Skip auth (prototype)
            </button>
            <button onClick={() => { setMode('recovery'); setError(''); }} className="link" style={{ textAlign: 'center', display: 'block', margin: '4px auto 0' }}>
              Forgot password?
            </button>
          </div>
        )}

        {mode === 'pattern' && (
          <div style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <p className="muted" style={{ textAlign: 'center' }}>
              {patternNodes.length === 0 ? 'Draw your pattern' : `${patternNodes.length} nodes selected`}
            </p>
            <svg ref={svgRef} viewBox="0 0 240 240" width="220" height="220"
              onPointerDown={handleSvgPointerDown}
              onPointerMove={handleSvgPointerMove}
              onPointerUp={() => setDrawing(false)}
              onPointerLeave={() => setDrawing(false)}
              style={{ touchAction: 'none', cursor: 'pointer', userSelect: 'none' }}
            >
              {patternNodes.length > 1 && patternNodes.slice(1).map((node, i) => {
                const from = DOT_COORDS[patternNodes[i]];
                const to = DOT_COORDS[node];
                return <line key={i} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="var(--brand)" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />;
              })}
              {DOT_POSITIONS.map((node) => {
                const pos = DOT_COORDS[node];
                const selected = patternNodes.includes(node);
                return (
                  <g key={node}>
                    <circle cx={pos.x} cy={pos.y} r={selected ? 16 : 10} fill={selected ? 'var(--tint)' : 'var(--page)'} stroke={selected ? 'var(--brand)' : 'var(--line)'} strokeWidth="2" />
                    {selected && <circle cx={pos.x} cy={pos.y} r={6} fill="var(--brand)" />}
                  </g>
                );
              })}
            </svg>
            {error && <p className="err" style={{ textAlign: 'center' }}>{error}</p>}
            <div style={{ width: '100%', display: 'flex', gap: 8 }}>
              <button className="btn ghost" style={{ flex: 1 }} onClick={() => { setPatternNodes([]); setError(''); }}>Clear</button>
              <button className="btn" style={{ flex: 1 }} onClick={handlePatternCheck} disabled={loading || patternNodes.length < 4}>
                {loading ? 'Checking…' : 'Check pattern'}
              </button>
            </div>
            <button onClick={handleSuccess} className="link" style={{ textAlign: 'center' }}>Skip auth (prototype)</button>
          </div>
        )}

        {mode === 'fingerprint' && (
          <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 }}>
            <p className="muted" style={{ textAlign: 'center' }}>Tap the fingerprint scanner</p>
            <button onClick={handleFingerprintScan} disabled={fpScanning}
              style={{
                width: 96, height: 96, borderRadius: '50%', border: `2px solid ${fpScanning ? 'var(--brand)' : 'var(--line)'}`,
                background: fpScanning ? 'var(--tint)' : 'var(--card)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
              }}
            >
              <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
                <path d="M20 4a16 16 0 0 1 16 16M20 4a16 16 0 0 0-16 16M12 20a8 8 0 0 1 8-8M12 20a8 8 0 0 0 8 8M28 20a8 8 0 0 1-8 8M28 20a8 8 0 0 0-8-8M20 14v12M14 20h12" stroke="var(--brand)" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
            <p className="muted">{fpScanning ? 'Scanning…' : 'Touch sensor to authenticate'}</p>
            {error && <p className="err">{error}</p>}
          </div>
        )}

        {mode === 'face' && (
          <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 }}>
            <p className="muted" style={{ textAlign: 'center' }}>Position your face in the frame</p>
            <div style={{ width: 128, height: 128, borderRadius: '50%', border: '2px dashed var(--brand)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
                <circle cx="24" cy="20" r="10" stroke="var(--mute)" strokeWidth="2" />
                <path d="M8 42c0-8.84 7.16-16 16-16s16 7.16 16 16" stroke="var(--mute)" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
            <button className="btn wide" onClick={handleSuccess}>Scan face (simulated)</button>
          </div>
        )}

        {mode === 'recovery' && (
          <div className="card">
            <div className="shead" style={{ padding: 0, marginBottom: 8 }}>
              <button className="hbtn" onClick={() => { setMode('password'); setError(''); }}>‹</button>
              <b style={{ flex: 1 }}>Reset with recovery key</b>
            </div>
            <label className="f">Recovery key<input type="text" value={recoveryKey} onChange={(e) => setRecoveryKey(e.target.value)} placeholder="HD-XXXX-XXXX-XXXX-XXXX" /></label>
            <label className="f">New password<input type="password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} placeholder="New password" /></label>
            {error && <p className="err">{error}</p>}
            <button className="btn wide" onClick={handleRecoveryReset} disabled={loading}>
              {loading ? 'Resetting…' : 'Reset password'}
            </button>
          </div>
        )}
      </div>
    </Sheet>
  );
}
