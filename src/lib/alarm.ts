import { Capacitor, registerPlugin } from '@capacitor/core';
import { allowAway } from '../store/security';

/**
 * Sprint 6 day-end reminders: bridge to the local Android plugin `plugins/hisab-alarm`.
 * Every call is a no-op on the web and on an older APK without the plugin.
 */
export type DayState = 'done' | 'none' | 'pending';
export type AlarmPermission = 'notifications' | 'exactAlarm' | 'fullScreen' | 'battery' | 'dnd';
export type PermissionStatus = Record<AlarmPermission, boolean>;

export interface AlarmConfig {
  count: number;
  start: string;     // "HH:MM"
  gap: number;       // minutes
  morning: string;   // "HH:MM"
  tone: string;      // phone tone URI, "" = default alarm
  toneName: string;
}

export interface DaySummary { date: string; count: number; income: number; expense: number }

interface HisabAlarmPlugin {
  configure(c: AlarmConfig): Promise<void>;
  setDaySummary(s: DaySummary): Promise<void>;
  confirmDay(d: { date: string; kind: 'done' | 'none' }): Promise<void>;
  getState(): Promise<{ days: Record<string, DayState>; configured: boolean }>;
  takeAction(): Promise<{ action?: 'add-expense' | 'add-income'; date?: string }>;
  pickTone(): Promise<{ uri?: string; name?: string; cancelled?: boolean; unreadable?: boolean }>;
  testAlarm(): Promise<void>;
  permissionStatus(): Promise<PermissionStatus>;
  openSetting(o: { kind: AlarmPermission }): Promise<void>;
}

const native = Capacitor.isNativePlatform() ? registerPlugin<HisabAlarmPlugin>('HisabAlarm') : null;

/** True when this build can ring real alarms (the Android app). */
export const alarmsAvailable = (): boolean => !!native;

async function call<T>(fn: (p: HisabAlarmPlugin) => Promise<T>): Promise<T | undefined> {
  if (!native) return undefined;
  try {
    return await fn(native);
  } catch {
    return undefined;   // plugin missing (older APK) or the phone refused: never break the app
  }
}

export const alarm = {
  configure: (c: AlarmConfig) => call((p) => p.configure(c)),
  setDaySummary: (s: DaySummary) => call((p) => p.setDaySummary(s)),
  confirmDay: (date: string, kind: 'done' | 'none') => call((p) => p.confirmDay({ date, kind })),
  getState: () => call((p) => p.getState()),
  takeAction: () => call((p) => p.takeAction()),
  // These open another screen: leaving the app for it must not lock the app or lose the form.
  pickTone: () => { allowAway(); return call((p) => p.pickTone()); },
  testAlarm: () => { allowAway(); return call((p) => p.testAlarm()); },
  permissionStatus: () => call((p) => p.permissionStatus()),
  openSetting: (kind: AlarmPermission) => { allowAway(); return call((p) => p.openSetting({ kind })); },
};
