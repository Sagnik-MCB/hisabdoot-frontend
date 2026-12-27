import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { App as CapApp } from '@capacitor/app';
import { settings, type SettingsWithSecurity } from '../../lib/api';
import { alarmsAvailable } from '../../lib/alarm';
import { today } from '../../lib/format';
import { doneBarState, isTypingTarget } from '../../lib/dayDone';
import { useUIStore } from '../../store';
import { useMarkDay } from '../reminders/useMarkDay';

/** Today's date, kept current past midnight and on return to the app. */
function useToday(): string {
  const [d, setD] = useState(today);
  useEffect(() => {
    const tick = () => setD(today());
    const t = window.setInterval(tick, 60_000);
    const h = CapApp.addListener('appStateChange', ({ isActive }) => { if (isActive) tick(); });
    return () => { window.clearInterval(t); void h.then((x) => x.remove()); };
  }, []);
  return d;
}

/** True while a text field has focus, i.e. the phone keyboard is up. */
function useTyping(): boolean {
  const [typing, setTyping] = useState(() => isTypingTarget(document.activeElement));
  useEffect(() => {
    const on = (e: FocusEvent) => setTyping(isTypingTarget(e.target as Element));
    const off = () => window.setTimeout(() => setTyping(isTypingTarget(document.activeElement)), 0);
    document.addEventListener('focusin', on);
    document.addEventListener('focusout', off);
    return () => { document.removeEventListener('focusin', on); document.removeEventListener('focusout', off); };
  }, []);
  return typing;
}

/**
 * 27 Dec 2026: "Done for today" on every screen, right above the bottom menu. Does what the
 * alarm's Done for today does, for today only (earlier days stay in Pending days).
 */
export default function DoneForDayBar() {
  const date = useToday();
  const typing = useTyping();
  const sheetOpen = useUIStore((s) => s.sheet !== null);
  const native = alarmsAvailable();
  const { data: s } = useQuery<SettingsWithSecurity>({
    queryKey: ['settings'], queryFn: () => settings.get(), enabled: native,
  });
  const mark = useMarkDay(() => 'Done for today. No more reminders today.');
  const [asking, setAsking] = useState(false);
  const state = doneBarState({ native, date, days: s?.days, sheetOpen, typing });

  if (state === 'hidden') return null;
  const done = state === 'done';
  return (
    <>
      <div className="donebar">
        <button type="button" className={'btn wide' + (done ? ' ghost' : '')} disabled={done || mark.isPending || !s}
          onClick={() => setAsking(true)}>
          {done ? '✓ Done for today' : mark.isPending ? 'Saving…' : 'Done for today'}
        </button>
      </div>
      {asking && !done && (
        <>
          <div className="scrim dim" style={{ position: 'fixed', zIndex: 60 }} onClick={() => setAsking(false)} aria-hidden="true" />
          <div className="modal" role="alertdialog" aria-modal="true" aria-label="Done for today?"
            style={{ position: 'fixed', zIndex: 61, maxWidth: 400, margin: '0 auto' }}>
            <h3 style={{ margin: 0 }}>Done for today?</h3>
            <p className="muted">Today's entries are complete. The remaining day-end reminders for today will stop.</p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn ghost grow" onClick={() => setAsking(false)}>Cancel</button>
              <button type="button" className="btn grow"
                onClick={() => { setAsking(false); mark.mutate({ date, kind: 'done' }); }}>Done for today</button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
