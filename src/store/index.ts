import { create } from 'zustand';
import { today, isoDate } from '../lib/format';

export type TabName = 'home' | 'entries' | 'plan' | 'reports' | 'more';

export interface PerState {
  kind: 'month' | 'range' | 'week';
  date: string;   // ISO date — the anchor date
  from: string;   // ISO date
  to: string;     // ISO date
}

export interface ToastState {
  msg: string;
  undoFn?: () => void;
}

export interface SheetState {
  type: string;
  data?: unknown;
}

interface UIState {
  // Navigation
  tab: TabName;
  sub: string | null;

  // Bottom sheet
  sheet: SheetState | null;

  // Lock / auth
  unlocked: boolean;
  appLocked: boolean;
  /** HD-07: include hidden entries in reports (only honoured while unlocked; cleared on lock). */
  reportIncHidden: boolean;

  // Period selector (entries / reports)
  per: PerState;

  // Entries filters
  showFilters: boolean;
  filters: Record<string, string>;

  // Contacts
  contactSearch: string;

  // Toast
  toast: ToastState | null;

  // Actions
  setTab: (tab: TabName) => void;
  setSub: (sub: string | null) => void;
  setSheet: (sheet: SheetState | null) => void;
  closeSheet: () => void;
  setUnlocked: (unlocked: boolean) => void;
  setAppLocked: (locked: boolean) => void;
  setReportIncHidden: (on: boolean) => void;
  setPer: (per: Partial<PerState>) => void;
  setShowFilters: (show: boolean) => void;
  setFilters: (filters: Record<string, string>) => void;
  setFilter: (key: string, value: string) => void;
  clearFilters: () => void;
  setContactSearch: (q: string) => void;
  setToast: (toast: ToastState | null) => void;
  showToast: (msg: string, undoFn?: () => void) => void;
  /** Back to defaults (logout). */
  reset: () => void;
}

function isoToday(): string {
  return today();
}

function monthStart(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

function monthEnd(): string {
  const d = new Date();
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return isoDate(end);
}

const initialUI = () => ({
  tab: 'home' as TabName,
  sub: null,
  sheet: null,
  unlocked: false,
  appLocked: false,
  reportIncHidden: false,
  per: { kind: 'month' as const, date: isoToday(), from: monthStart(), to: monthEnd() },
  showFilters: false,
  filters: {},
  contactSearch: '',
  toast: null,
});

export const useUIStore = create<UIState>((set, get) => ({
  tab: 'home',
  sub: null,
  sheet: null,
  unlocked: false,
  appLocked: false,
  reportIncHidden: false,
  per: {
    kind: 'month',
    date: isoToday(),
    from: monthStart(),
    to: monthEnd(),
  },
  showFilters: false,
  filters: {},
  contactSearch: '',
  toast: null,

  setTab: (tab) => set({ tab, sub: null }),
  setSub: (sub) => set({ sub }),

  setSheet: (sheet) => set({ sheet }),
  closeSheet: () => set({ sheet: null }),

  setUnlocked: (unlocked) => set({ unlocked }),
  setAppLocked: (appLocked) => set({ appLocked }),
  setReportIncHidden: (reportIncHidden) => set({ reportIncHidden }),

  setPer: (per) =>
    set((state) => ({ per: { ...state.per, ...per } })),

  setShowFilters: (show) => set({ showFilters: show }),
  setFilters: (filters) => set({ filters }),
  setFilter: (key, value) =>
    set((state) => ({ filters: { ...state.filters, [key]: value } })),
  clearFilters: () => set({ filters: {} }),

  setContactSearch: (q) => set({ contactSearch: q }),

  setToast: (toast) => set({ toast }),

  showToast: (msg, undoFn) => {
    set({ toast: { msg, undoFn } });
    const duration = undoFn ? 7000 : 4500;
    setTimeout(() => {
      // Only clear if it's still the same toast
      const current = get().toast;
      if (current?.msg === msg) {
        set({ toast: null });
      }
    }, duration);
  },

  reset: () => set(initialUI()),
}));
