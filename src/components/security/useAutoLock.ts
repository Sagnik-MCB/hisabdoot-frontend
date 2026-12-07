import { useEffect } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useSecurityStore, lockNow, IDLE_LOCK_MS, isAwayAllowed, endAway } from '../../store/security';
import { useUIStore } from '../../store';

/**
 * HD-09 auto-lock: on leaving the app (Capacitor appStateChange / page hidden) and
 * after 1 minute without interaction, drop the unlock token + data key, hide hidden
 * data, and show the lock screen when "Lock the whole app" is on.
 */
export function useAutoLock(appLock: boolean) {
  useEffect(() => {
    let lastTouch = 0;
    const touch = () => {
      const now = Date.now();
      if (now - lastTouch > 1000) { lastTouch = now; useSecurityStore.getState().touch(); }
    };
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));

    const shouldLock = () => {
      const s = useSecurityStore.getState();
      const ui = useUIStore.getState();
      return !!s.unlockToken || !!s.dek || (appLock && !ui.appLocked);
    };

    const tick = setInterval(() => {
      if (!shouldLock() || isAwayAllowed()) return;
      if (Date.now() - useSecurityStore.getState().lastActivity >= IDLE_LOCK_MS) lockNow(appLock);
    }, 1000);

    // A short task outside the app (contact picker, camera, WhatsApp) does not lock it.
    const onVis = () => {
      if (document.visibilityState === 'hidden') { if (shouldLock() && !isAwayAllowed()) lockNow(appLock); }
      else setTimeout(endAway, 1500);
    };
    document.addEventListener('visibilitychange', onVis);

    let removeNative: (() => void) | undefined;
    if (Capacitor.isNativePlatform()) {
      const h = CapApp.addListener('appStateChange', ({ isActive }) => {
        if (!isActive) { if (shouldLock() && !isAwayAllowed()) lockNow(appLock); }
        else setTimeout(endAway, 1500);
      });
      removeNative = () => { void h.then((x) => x.remove()); };
    }

    return () => {
      events.forEach((e) => window.removeEventListener(e, touch));
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVis);
      removeNative?.();
    };
  }, [appLock]);
}
