import { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { useUIStore } from '../store';

/**
 * Android back button / side-swipe back (phone testing 10 Dec 2026: it did nothing).
 * Open sheets and dialogs register a close function; back closes the newest one first,
 * then leaves a sub-screen, then goes to Home, then puts the app in the background.
 */
const stack: { close: () => void }[] = [];

/** While `active`, back calls `close` (newest registration first). */
export function useBackClose(active: boolean, close: () => void) {
  // Registered once per opening, so re-renders (new inline onClose) keep the order.
  const ref = useRef(close);
  useEffect(() => { ref.current = close; });
  useEffect(() => {
    if (!active) return;
    const entry = { close: () => ref.current() };
    stack.push(entry);
    return () => { const i = stack.indexOf(entry); if (i >= 0) stack.splice(i, 1); };
  }, [active]);
}

/** Handles one back press; returns what it did (for tests). */
export function handleBack(): 'closed' | 'sub' | 'home' | 'minimize' {
  const top = stack[stack.length - 1];
  if (top) { top.close(); return 'closed'; }
  const ui = useUIStore.getState();
  if (ui.appLocked) return 'minimize';
  if (ui.sub) { ui.setSub(null); return 'sub'; }
  if (ui.tab !== 'home') { ui.setTab('home'); return 'home'; }
  return 'minimize';
}

export function useAndroidBack() {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const h = CapApp.addListener('backButton', () => {
      if (handleBack() === 'minimize') void CapApp.minimizeApp();
    });
    return () => { void h.then((x) => x.remove()); };
  }, []);
}
