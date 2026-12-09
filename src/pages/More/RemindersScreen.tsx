import { useCallback, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App as CapApp } from '@capacitor/app';
import { useUIStore } from '../../store';
import { settings, type SettingsWithSecurity } from '../../lib/api';
import { alarm, alarmsAvailable, type AlarmPermission, type PermissionStatus } from '../../lib/alarm';
import { clampCount, clampGap, configFrom, MAX_REMINDERS, MIN_REMINDERS, reminderTimes, to12, vibrates } from '../../lib/reminders';
import { entryErrorMessage } from '../../lib/entryErrors';
import type { ReminderSettings } from '../../types';

const PERMISSIONS: { id: AlarmPermission; label: string; desc: string; optional?: boolean }[] = [
  { id: 'notifications', label: 'Notifications', desc: 'Needed to ring and show the buttons' },
  { id: 'exactAlarm', label: 'Alarms & reminders', desc: 'Rings at the exact time' },
  { id: 'fullScreen', label: 'Full-screen alarm', desc: 'Shows the alarm over the lock screen' },
  { id: 'battery', label: 'No battery limits', desc: 'Stops the phone delaying reminders' },
  { id: 'dnd', label: 'Do Not Disturb access', desc: 'Optional: ring while Do Not Disturb is on', optional: true },
];

/** Sprint 6 (HIS-50..HIS-60): day-end reminder settings. */
export default function RemindersScreen() {
  const { setSub, showToast } = useUIStore();
  const qc = useQueryClient();
  const native = alarmsAvailable();
  const { data: s } = useQuery<SettingsWithSecurity>({ queryKey: ['settings'], queryFn: () => settings.get() });
  const [form, setForm] = useState<ReminderSettings | null>(null);
  const [perms, setPerms] = useState<PermissionStatus | null>(null);

  useEffect(() => { if (s && !form) setForm(s.reminder); }, [s, form]);

  const refreshPerms = useCallback(() => {
    void alarm.permissionStatus().then((p) => setPerms(p ?? null));
  }, []);
  useEffect(() => {
    refreshPerms();
    if (!native) return;
    const h = CapApp.addListener('appStateChange', ({ isActive }) => { if (isActive) refreshPerms(); });
    return () => { void h.then((x) => x.remove()); };
  }, [native, refreshPerms]);

  const save = useMutation({
    mutationFn: async (r: ReminderSettings) => {
      await settings.updateReminders(r);
      await alarm.configure(configFrom(r));
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['settings'] });
      showToast('Reminders saved');
    },
    onError: (e) => showToast(entryErrorMessage(e, 'Could not save reminders.')),
  });

  if (!form) {
    return (
      <div style={{ flex: 1, padding: '14px 16px' }}>
        <p className="muted">Loading…</p>
      </div>
    );
  }

  const set = (p: Partial<ReminderSettings>) => setForm({ ...form, ...p });
  const dirty = !!s && JSON.stringify(form) !== JSON.stringify(s.reminder);
  const times = reminderTimes(form.start, form.gap, form.count);

  // Phone testing 09 Dec 2026: the picked tone is saved at once, so it is kept after leaving the app.
  async function chooseTone() {
    const r = await alarm.pickTone();
    if (!r || r.cancelled) return;
    if (r.unreadable) { showToast('This tone cannot be used for alarms. Choose one of the phone\'s own alarm tones.'); return; }
    const next = { ...form!, tone: r.uri ?? '', tone_name: r.name || 'Default alarm' };
    setForm(next);
    save.mutate(next);
  }

  async function testAlarm() {
    await alarm.configure(configFrom(form!));   // ring with the tone shown here
    await alarm.testAlarm();
  }

  const missing = perms ? PERMISSIONS.filter((p) => !p.optional && !perms[p.id]).length : 0;

  return (
    <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
      <div className="shead">
        <button className="hbtn" onClick={() => setSub(null)} aria-label="Back">‹</button>
        <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Day-end alarms</h2>
      </div>

      {!native && (
        <p className="note">Alarms ring in the Android app. Settings saved here apply there too.</p>
      )}
      {native && missing > 0 && (
        <p className="note">Allow the phone permissions below, or reminders may not ring.</p>
      )}

      <div className="card">
        <div className="kv">
          <span>Alarms each day ({MIN_REMINDERS} or more)</span>
          <span className="step">
            <button className={'btn sm ghost' + (form.count <= MIN_REMINDERS ? ' off' : '')} disabled={form.count <= MIN_REMINDERS}
              onClick={() => set({ count: clampCount(form.count - 1) })} aria-label="Fewer alarms">−</button>
            <b>{form.count}</b>
            <button className={'btn sm ghost' + (form.count >= MAX_REMINDERS ? ' off' : '')} disabled={form.count >= MAX_REMINDERS}
              onClick={() => set({ count: clampCount(form.count + 1) })} aria-label="More alarms">+</button>
          </span>
        </div>
        <div className="grid2">
          <label className="f" htmlFor="ms">First alarm
            <input id="ms" type="time" value={form.start} onChange={(e) => e.target.value && set({ start: e.target.value })} />
          </label>
          <label className="f" htmlFor="mg">Gap in minutes
            <input id="mg" type="number" min="5" max="60" value={form.gap}
              onChange={(e) => set({ gap: clampGap(parseInt(e.target.value, 10)) })} />
          </label>
        </div>
        <div className="chips">
          {times.map((t, i) => (
            <span className="chip static" key={i}>{to12(t)}{vibrates(i, form.count) ? ' 📳' : ''}</span>
          ))}
        </div>
        <p className="muted">
          Each rings until you act, or for 1 minute. The last three also vibrate. Only “Done for today” or
          “No transactions today” stops them; adding an entry does not. Snooze moves the rest by 15 minutes.
        </p>
      </div>

      <div className="card">
        <h3>If a day is missed</h3>
        <label className="f" htmlFor="mm">Morning reminder
          <input id="mm" type="time" value={form.morning} onChange={(e) => e.target.value && set({ morning: e.target.value })} />
        </label>
        <p className="muted">When every alarm is ignored, the day becomes Pending and one reminder rings the next morning.</p>
      </div>

      <div className="card">
        <h3>Alarm tone</h3>
        <div className="kv">
          <span>{form.tone_name || 'Default alarm'}<small>From your phone's alarm tones</small></span>
          <button className="btn sm ghost" disabled={!native} onClick={() => void chooseTone()}>Choose tone</button>
        </div>
      </div>

      {native && (
        <div className="card">
          <h3>Phone permissions</h3>
          {PERMISSIONS.map((p) => {
            const ok = perms?.[p.id] ?? false;
            return (
              <div className="kv" key={p.id}>
                <span>{p.label}<small>{p.desc}</small></span>
                {ok
                  ? <span className="chip on">Allowed</span>
                  : <button className="btn sm" onClick={() => void alarm.openSetting(p.id)}>Allow</button>}
              </div>
            );
          })}
          <button className="btn ghost wide" onClick={() => void testAlarm()}>Ring a test alarm</button>
        </div>
      )}

      <div className="card">
        <button className="btn wide" disabled={!dirty || save.isPending} onClick={() => save.mutate(form)}>
          {save.isPending ? 'Saving…' : dirty ? 'Save' : 'Saved'}
        </button>
        <button className="btn ghost wide" onClick={() => setSub('pending-days')}>Pending days</button>
      </div>
    </div>
  );
}
