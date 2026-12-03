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
    <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
      <div className="shead">
        <button className="hbtn" onClick={() => setSub(null)} aria-label="Back">‹</button>
        <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Day-end alarms</h2>
      </div>

      <div className="card">
        <div className="kv">
          <span>Alarms each day (10 or more)</span>
          <span className="step">
            <button className={'btn sm ghost' + (count <= 10 ? ' off' : '')} onClick={() => setCount((c) => Math.max(10, c - 1))}>−</button>
            <b>{count}</b>
            <button className="btn sm ghost" onClick={() => setCount((c) => c + 1)}>+</button>
          </span>
        </div>
        <div className="grid2">
          <label className="f" htmlFor="ms">First alarm<input id="ms" type="time" value={firstTime} onChange={(e) => setFirstTime(e.target.value)} /></label>
          <label className="f" htmlFor="mg">Gap in minutes<input id="mg" type="number" min="1" max="60" value={gap} onChange={(e) => setGap(Math.max(1, parseInt(e.target.value) || 15))} /></label>
        </div>
        <div className="chips">
          {alarmTimes.map((t, i) => (
            <span className="chip static" key={i}>{to12(t)}{i >= alarmTimes.length - 3 ? ' 📳' : ''}</span>
          ))}
        </div>
        <p className="muted">Each rings until you act, or for 1 minute. The last three also vibrate.</p>
      </div>

      <div className="card">
        <h3>Alarm tone from phone settings</h3>
        {TONES.map((t) => (
          <div className="kv" key={t.id}>
            <label className="chk">
              <input type="radio" name="tone" checked={tone === t.id} onChange={() => setTone(t.id)} />
              <span>{t.label}</span>
            </label>
            <button className="btn sm ghost" onClick={() => showToast(`Playing "${t.label}" (simulated)`)}>Play</button>
          </div>
        ))}
        <label className="f" htmlFor="tf">Or choose a sound file on this device
          <input id="tf" type="file" accept="audio/*" onChange={() => showToast('Custom sound set (simulated).')} />
        </label>
      </div>

      <div className="card">
        <h3>Phone permissions</h3>
        {PERMISSIONS.map((p) => (
          <div className="kv" key={p.id}>
            <span>{p.label}<small>{p.desc}</small></span>
            <button className={'btn sm' + (permissions[p.id] ? '' : ' ghost')} onClick={() => setPermissions((prev) => ({ ...prev, [p.id]: !prev[p.id] }))}>
              {permissions[p.id] ? 'Allowed' : 'Allow'}
            </button>
          </div>
        ))}
        <button className="btn ghost wide" onClick={() => showToast('Ring a test alarm (simulated)')}>Ring a test alarm</button>
      </div>

      <div className="card">
        <button className="btn wide" onClick={handleRunNow}>Run tonight's alarms now</button>
        <button className="btn ghost wide" onClick={() => setSub('pending-days')}>Pending days</button>
      </div>
    </div>
  );
}
