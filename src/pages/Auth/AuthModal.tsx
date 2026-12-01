import { useState, useRef, useEffect } from 'react';
import Sheet from '../../components/ui/Sheet';
import Button from '../../components/ui/Button';
import { settings } from '../../lib/api';
import { useUIStore } from '../../store';

type AuthMode = 'password' | 'pattern' | 'fingerprint' | 'face' | 'recovery';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  reason?: string;
}

// 3x3 dot positions (node indices 1-9)
const DOT_POSITIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const DOT_COORDS: Record<number, { x: number; y: number }> = {
  1: { x: 48, y: 48 }, 2: { x: 120, y: 48 }, 3: { x: 192, y: 48 },
  4: { x: 48, y: 120 }, 5: { x: 120, y: 120 }, 6: { x: 192, y: 120 },
  7: { x: 48, y: 192 }, 8: { x: 120, y: 192 }, 9: { x: 192, y: 192 },
};

export default function AuthModal({ open, onClose, onSuccess, reason }: AuthModalProps) {
  const { setUnlocked, setAppLocked, showToast, closeSheet } = useUIStore();
  const [mode, setMode] = useState<AuthMode>('password');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [lockoutUntil, setLockoutUntil] = useState<number | null>(null);
  const [attempts, setAttempts] = useState(0);

  // Pattern drawing
  const [patternNodes, setPatternNodes] = useState<number[]>([]);
  const [drawing, setDrawing] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);

  // Recovery mode
  const [recoveryKey, setRecoveryKey] = useState('');
  const [newPwd, setNewPwd] = useState('');

  // Fingerprint state
  const [fpScanning, setFpScanning] = useState(false);

  const isLockedOut = lockoutUntil !== null && Date.now() < lockoutUntil;
  const lockoutRemaining = isLockedOut
    ? Math.ceil((lockoutUntil! - Date.now()) / 1000)
    : 0;

  // Auto-dismiss lockout
  useEffect(() => {
    if (!isLockedOut) return;
    const t = setInterval(() => {
      if (Date.now() >= lockoutUntil!) {
        setLockoutUntil(null);
        setAttempts(0);
      }
    }, 1000);
    return () => clearInterval(t);
  }, [isLockedOut, lockoutUntil]);

  async function handlePasswordUnlock() {
    if (isLockedOut) return;
    setError('');
    setLoading(true);
    try {
      await settings.unlock({ password });
      handleSuccess();
    } catch {
      handleFailure();
    } finally {
      setLoading(false);
    }
  }

  async function handlePatternCheck() {
    if (patternNodes.length < 4) {
      setError('Pattern too short (min 4 nodes).');
      return;
    }
    setLoading(true);
    try {
      await settings.unlock({ pattern: patternNodes.join('') });
      handleSuccess();
    } catch {
      handleFailure();
      setPatternNodes([]);
    } finally {
      setLoading(false);
    }
  }

  async function handleFingerprintScan() {
    setFpScanning(true);
    // Simulate fingerprint scan
    await new Promise((r) => setTimeout(r, 1500));
    setFpScanning(false);
    // In prototype, always succeed
    handleSuccess();
  }

  async function handleRecoveryReset() {
    if (!recoveryKey.trim() || !newPwd) {
      setError('Enter recovery key and new password.');
      return;
    }
    setLoading(true);
    try {
      await settings.unlock({ recovery_key: recoveryKey.trim() });
      await settings.changePassword({ current_password: '', new_password: newPwd });
      showToast('Password reset successfully.');
      handleSuccess();
    } catch {
      setError('Invalid recovery key.');
    } finally {
      setLoading(false);
    }
  }

  function handleSuccess() {
    setUnlocked(true);
    setAppLocked(false);
    setAttempts(0);
    setLockoutUntil(null);
    onSuccess?.();
    closeSheet();
    onClose();
  }

  function handleFailure() {
    const newAttempts = attempts + 1;
    setAttempts(newAttempts);
    if (newAttempts >= 5) {
      setLockoutUntil(Date.now() + 30000); // 30 second lockout
      setError('Too many attempts. Locked for 30 seconds.');
    } else {
      setError(`Incorrect. ${5 - newAttempts} attempt${5 - newAttempts !== 1 ? 's' : ''} remaining.`);
    }
  }

  // Pattern SVG touch/mouse handling
  function getNodeFromPoint(x: number, y: number): number | null {
    for (const [nodeStr, pos] of Object.entries(DOT_COORDS)) {
      const node = Number(nodeStr);
      if (Math.abs(x - pos.x) < 24 && Math.abs(y - pos.y) < 24) return node;
    }
    return null;
  }

  function handleSvgPointerDown(e: React.PointerEvent<SVGSVGElement>) {
    const rect = svgRef.current!.getBoundingClientRect();
    const scaleX = 240 / rect.width;
    const scaleY = 240 / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    const node = getNodeFromPoint(x, y);
    if (node !== null) {
      setDrawing(true);
      setPatternNodes([node]);
    }
  }

  function handleSvgPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!drawing) return;
    const rect = svgRef.current!.getBoundingClientRect();
    const scaleX = 240 / rect.width;
    const scaleY = 240 / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    const node = getNodeFromPoint(x, y);
    if (node !== null && !patternNodes.includes(node)) {
      setPatternNodes((prev) => [...prev, node]);
    }
  }

  function handleSvgPointerUp() {
    setDrawing(false);
  }

  const MODES: { id: AuthMode; label: string }[] = [
    { id: 'password', label: 'Password' },
    { id: 'pattern', label: 'Pattern' },
    { id: 'fingerprint', label: 'Fingerprint' },
    { id: 'face', label: 'Face' },
  ];

  return (
    <Sheet open={open} onClose={onClose} title="Unlock Hisabdoot">
      <div className="pb-8">
        {reason && (
          <p className="px-4 pt-2 pb-1 text-[13px] text-[var(--mute)]">{reason}</p>
        )}

        {/* Mode selector */}
        {mode !== 'recovery' && (
          <div className="px-4 pt-3 pb-4">
            <div className="flex gap-1 bg-[var(--page)] rounded-xl p-1">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => { setMode(m.id); setError(''); setPatternNodes([]); }}
                  className={`flex-1 text-[11px] font-medium py-1.5 rounded-lg transition-colors ${
                    mode === m.id
                      ? 'bg-[var(--brand)] text-white'
                      : 'text-[var(--mute)] hover:text-[var(--ink)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Lockout warning */}
        {isLockedOut && (
          <div className="mx-4 mb-3 bg-[var(--amtint)] border border-[var(--amber)] rounded-xl px-4 py-3">
            <p className="text-[13px] text-[var(--ink)]">
              Too many failed attempts. Try again in {lockoutRemaining}s.
            </p>
          </div>
        )}

        {/* Password mode */}
        {mode === 'password' && (
          <div className="px-4 flex flex-col gap-4">
            <input
              type="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(''); }}
              placeholder="Enter password"
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handlePasswordUnlock()}
              disabled={isLockedOut}
            />
            {error && <p className="text-[13px] text-[var(--neg)]">{error}</p>}
            <Button wide onClick={handlePasswordUnlock} disabled={loading || isLockedOut || !password}>
              {loading ? 'Checking…' : 'Unlock'}
            </Button>
            {/* Quick unlock for prototype */}
            <button
              onClick={handleSuccess}
              className="text-[12px] text-[var(--mute)] text-center"
            >
              Skip auth (prototype)
            </button>
            <button
              onClick={() => { setMode('recovery'); setError(''); }}
              className="text-[13px] font-medium text-[var(--brand)] text-center"
            >
              Forgot password?
            </button>
          </div>
        )}

        {/* Pattern mode */}
        {mode === 'pattern' && (
          <div className="px-4 flex flex-col items-center gap-4">
            <p className="text-[13px] text-[var(--mute)] text-center">
              {patternNodes.length === 0
                ? 'Draw your pattern'
                : `${patternNodes.length} nodes selected`}
            </p>
            <svg
              ref={svgRef}
              viewBox="0 0 240 240"
              width="220"
              height="220"
              onPointerDown={handleSvgPointerDown}
              onPointerMove={handleSvgPointerMove}
              onPointerUp={handleSvgPointerUp}
              onPointerLeave={handleSvgPointerUp}
              className="touch-none cursor-pointer select-none"
              style={{ touchAction: 'none' }}
            >
              {/* Lines between connected nodes */}
              {patternNodes.length > 1 &&
                patternNodes.slice(1).map((node, i) => {
                  const from = DOT_COORDS[patternNodes[i]];
                  const to = DOT_COORDS[node];
                  return (
                    <line
                      key={i}
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke="var(--brand)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      opacity="0.7"
                    />
                  );
                })}
              {/* Dots */}
              {DOT_POSITIONS.map((node) => {
                const pos = DOT_COORDS[node];
                const selected = patternNodes.includes(node);
                return (
                  <g key={node}>
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={selected ? 16 : 10}
                      fill={selected ? 'var(--tint)' : 'var(--page)'}
                      stroke={selected ? 'var(--brand)' : 'var(--line)'}
                      strokeWidth="2"
                    />
                    {selected && (
                      <circle cx={pos.x} cy={pos.y} r={6} fill="var(--brand)" />
                    )}
                  </g>
                );
              })}
            </svg>
            {error && <p className="text-[13px] text-[var(--neg)] text-center">{error}</p>}
            <div className="w-full flex gap-2">
              <button
                onClick={() => { setPatternNodes([]); setError(''); }}
                className="flex-1 border border-[var(--line)] text-[var(--mute)] rounded-xl py-2.5 text-[13px]"
              >
                Clear
              </button>
              <Button
                onClick={handlePatternCheck}
                disabled={loading || patternNodes.length < 4}
                className="flex-1"
              >
                {loading ? 'Checking…' : 'Check pattern'}
              </Button>
            </div>
            <button onClick={handleSuccess} className="text-[12px] text-[var(--mute)] text-center">
              Skip auth (prototype)
            </button>
          </div>
        )}

        {/* Fingerprint mode */}
        {mode === 'fingerprint' && (
          <div className="px-4 flex flex-col items-center gap-6 py-4">
            <p className="text-[14px] text-[var(--mute)] text-center">
              Tap the fingerprint scanner
            </p>
            <button
              onClick={handleFingerprintScan}
              disabled={fpScanning}
              className={`w-24 h-24 rounded-full border-2 flex items-center justify-center transition-all ${
                fpScanning
                  ? 'border-[var(--brand)] bg-[var(--tint)] animate-pulse'
                  : 'border-[var(--line)] bg-[var(--card)] hover:border-[var(--brand)] hover:bg-[var(--tint)]'
              }`}
            >
              <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
                <path
                  d="M20 4a16 16 0 0 1 16 16M20 4a16 16 0 0 0-16 16M12 20a8 8 0 0 1 8-8M12 20a8 8 0 0 0 8 8M28 20a8 8 0 0 1-8 8M28 20a8 8 0 0 0-8-8M20 14v12M14 20h12"
                  stroke="var(--brand)"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
            <p className="text-[12px] text-[var(--mute)]">
              {fpScanning ? 'Scanning…' : 'Touch sensor to authenticate'}
            </p>
            {error && <p className="text-[13px] text-[var(--neg)]">{error}</p>}
          </div>
        )}

        {/* Face mode */}
        {mode === 'face' && (
          <div className="px-4 flex flex-col items-center gap-6 py-4">
            <p className="text-[14px] text-[var(--mute)] text-center">
              Position your face in the frame
            </p>
            <div className="w-32 h-32 rounded-full border-2 border-dashed border-[var(--brand)] flex items-center justify-center">
              <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
                <circle cx="24" cy="20" r="10" stroke="var(--mute)" strokeWidth="2" />
                <path d="M8 42c0-8.84 7.16-16 16-16s16 7.16 16 16" stroke="var(--mute)" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
            <Button onClick={handleSuccess} wide>
              Scan face (simulated)
            </Button>
          </div>
        )}

        {/* Recovery mode */}
        {mode === 'recovery' && (
          <div className="px-4 flex flex-col gap-4 py-2">
            <div className="flex items-center gap-2 mb-1">
              <button
                onClick={() => { setMode('password'); setError(''); }}
                className="text-[var(--mute)]"
              >
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <path d="M13 4l-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <p className="text-[15px] font-semibold text-[var(--ink)]">Reset with recovery key</p>
            </div>
            <input
              type="text"
              value={recoveryKey}
              onChange={(e) => setRecoveryKey(e.target.value)}
              placeholder="HD-XXXX-XXXX-XXXX-XXXX"
            />
            <input
              type="password"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              placeholder="New password"
            />
            {error && <p className="text-[13px] text-[var(--neg)]">{error}</p>}
            <Button wide onClick={handleRecoveryReset} disabled={loading}>
              {loading ? 'Resetting…' : 'Reset password'}
            </Button>
          </div>
        )}
      </div>
    </Sheet>
  );
}
