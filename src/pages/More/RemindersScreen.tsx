import { useState } from 'react';
import { useUIStore } from '../../store';

function addMinutes(time: string, mins: number): string {
  const [h, m] = time.split(':').map(Number);
  const total = h * 60 + m + mins;
  const nh = Math.floor(total / 60) % 24;
  const nm = total % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
}

function to12(hm: string): string {
  const [hStr, mStr] = hm.split(':');
  let h = parseInt(hStr, 10);
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${mStr} ${suffix}`;
}

const TONES = [
  { id: 'radar', label: 'Radar' },
  { id: 'morning', label: 'Morning bell' },
  { id: 'chimes', label: 'Chimes' },
  { id: 'beacon', label: 'Beacon' },
  { id: 'digital', label: 'Digital' },
];

const PERMISSIONS = [
  { id: 'notifications', label: 'Notifications', desc: 'Show alarm notifications' },
  { id: 'exact', label: 'Exact alarms', desc: 'Schedule alarms at exact times' },
  { id: 'dnd', label: 'Do Not Disturb', desc: 'Override DND for alarms' },
  { id: 'battery', label: 'Battery optimization', desc: 'Exempt from battery saver' },
];

export default function RemindersScreen() {
  const { setSub, showToast } = useUIStore();
  const [count, setCount] = useState(10);
  const [firstTime, setFirstTime] = useState('20:00');
  const [gap, setGap] = useState(30);
  const [tone, setTone] = useState('radar');
  const [permissions, setPermissions] = useState<Record<string, boolean>>({
    notifications: true,
    exact: false,
    dnd: false,
    battery: false,
  });

  // Compute all alarm times
  const alarmTimes: string[] = [];
  for (let i = 0; i < count; i++) {
    alarmTimes.push(addMinutes(firstTime, i * gap));
  }

  function handleRunNow() {
    showToast("Tonight's alarms scheduled (simulated).");
  }

  return (
    <div className="flex-1 overflow-y-auto overscroll-contain pb-6">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 pt-4 pb-3">
        <button
          onClick={() => setSub(null)}
          className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[var(--page)] transition-colors text-[var(--mute)]"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path d="M13 4l-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h1 className="text-[20px] font-bold text-[var(--ink)]">Day-end alarms</h1>
      </div>

      {/* Count */}
      <div className="bg-[var(--card)] border-y border-[var(--line)] px-4 py-4 mb-4">
        <p className="text-[13px] font-semibold text-[var(--mute)] mb-3">Number of alarms</p>
        <div className="flex items-center gap-4">
          <button
            onClick={() => setCount((c) => Math.max(10, c - 1))}
            className="w-10 h-10 rounded-full border border-[var(--line)] flex items-center justify-center text-[20px] font-bold text-[var(--brand)] hover:bg-[var(--tint)] transition-colors"
          >
            −
          </button>
          <span className="text-[28px] font-bold text-[var(--ink)] num min-w-[3ch] text-center">
            {count}
          </span>
          <button
            onClick={() => setCount((c) => c + 1)}
            className="w-10 h-10 rounded-full border border-[var(--line)] flex items-center justify-center text-[20px] font-bold text-[var(--brand)] hover:bg-[var(--tint)] transition-colors"
          >
            +
          </button>
          <span className="text-[12px] text-[var(--mute)]">minimum 10</span>
        </div>
      </div>

      {/* Timing */}
      <div className="bg-[var(--card)] border-y border-[var(--line)] px-4 py-4 mb-4">
        <p className="text-[13px] font-semibold text-[var(--mute)] mb-3">Timing</p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] text-[var(--mute)] mb-1">First alarm</label>
            <input
              type="time"
              value={firstTime}
              onChange={(e) => setFirstTime(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-[11px] text-[var(--mute)] mb-1">Gap (minutes)</label>
            <input
              type="number"
              value={gap}
              onChange={(e) => setGap(Math.max(1, parseInt(e.target.value) || 1))}
              min="1"
              max="120"
            />
          </div>
        </div>
      </div>

      {/* Alarm time chips */}
      <div className="px-4 mb-4">
        <p className="text-[13px] font-semibold text-[var(--mute)] mb-2">All alarm times</p>
        <div className="flex flex-wrap gap-1.5">
          {alarmTimes.map((t, i) => {
            const isLast3 = i >= alarmTimes.length - 3;
            return (
              <span
                key={i}
                className={`text-[12px] px-2.5 py-1 rounded-full border ${
                  isLast3
                    ? 'border-[var(--amber)] bg-[var(--amtint)] text-[var(--ink)]'
                    : 'border-[var(--line)] bg-[var(--card)] text-[var(--mute)]'
                }`}
              >
                {to12(t)}{isLast3 ? ' 📳' : ''}
              </span>
            );
          })}
        </div>
        <p className="text-[11px] text-[var(--mute)] mt-1">
          Last 3 marked with vibration-only 📳
        </p>
      </div>

      {/* Tone selection */}
      <div className="bg-[var(--card)] border-y border-[var(--line)] px-4 py-4 mb-4">
        <p className="text-[13px] font-semibold text-[var(--mute)] mb-3">Alarm tone</p>
        <div className="flex flex-col gap-2">
          {TONES.map((t) => (
            <label key={t.id} className="flex items-center justify-between cursor-pointer">
              <div className="flex items-center gap-3">
                <div
                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                    tone === t.id
                      ? 'border-[var(--brand)] bg-[var(--brand)]'
                      : 'border-[var(--line)]'
                  }`}
                  onClick={() => setTone(t.id)}
                >
                  {tone === t.id && <div className="w-2 h-2 bg-white rounded-full" />}
                </div>
                <span className="text-[14px] text-[var(--ink)]">{t.label}</span>
              </div>
              <button
                onClick={() => showToast(`Playing "${t.label}" (simulated)`)}
                className="text-[11px] text-[var(--brand)] font-medium"
              >
                Play
              </button>
            </label>
          ))}
        </div>

        {/* Custom sound upload */}
        <div className="mt-4 pt-3 border-t border-[var(--line)]">
          <p className="text-[12px] text-[var(--mute)] mb-2">Or upload a custom sound</p>
          <label className="flex items-center gap-2 cursor-pointer bg-[var(--page)] border border-dashed border-[var(--line)] rounded-xl px-4 py-3">
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M9 3v9M6 6l3-3 3 3M4 14h10" stroke="var(--brand)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="text-[13px] text-[var(--brand)] font-medium">Upload .mp3 or .wav</span>
            <input type="file" accept="audio/*" className="sr-only" onChange={() => showToast('Custom sound set (simulated).')} />
          </label>
        </div>
      </div>

      {/* Permissions */}
      <div className="bg-[var(--card)] border-y border-[var(--line)] px-4 py-4 mb-4">
        <p className="text-[13px] font-semibold text-[var(--mute)] mb-3">Phone permissions</p>
        <div className="flex flex-col gap-3">
          {PERMISSIONS.map((p) => (
            <div key={p.id} className="flex items-center justify-between">
              <div>
                <p className="text-[14px] text-[var(--ink)]">{p.label}</p>
                <p className="text-[11px] text-[var(--mute)]">{p.desc}</p>
              </div>
              <button
                onClick={() => setPermissions((prev) => ({ ...prev, [p.id]: !prev[p.id] }))}
                className={`w-11 h-6 rounded-full relative transition-colors flex-shrink-0 ${
                  permissions[p.id] ? 'bg-[var(--brand)]' : 'bg-[var(--line)]'
                }`}
              >
                <span
                  className="absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform"
                  style={{ transform: permissions[p.id] ? 'translateX(22px)' : 'translateX(2px)' }}
                />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Run button */}
      <div className="px-4">
        <button
          onClick={handleRunNow}
          className="w-full bg-[var(--brand)] text-white font-semibold text-[14px] rounded-xl py-3.5 active:scale-[0.98] transition-transform mb-3"
        >
          Run tonight's alarms now
        </button>
        <button
          onClick={() => setSub('pending-days')}
          className="w-full text-[13px] text-[var(--brand)] font-medium text-center py-2"
        >
          View pending days →
        </button>
      </div>
    </div>
  );
}
