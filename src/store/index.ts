import { create } from 'zustand';
import { today, isoDate } from '../lib/format';

export type TabName = 'home' | 'entries' | 'plan' | 'reports' | 'more';

export interface PerState {
  kind: 'month' | 'range' | 'week';
  date: string;   // ISO date — the anchor date
  from: string;   // ISO date
  to: string;     // ISO date
}

/** 31 Dec 2026: `item` = one estimate's item ids ("id1,id2": the same name in each month) or "none" (Unplanned). */
export interface ReportFilters { cat?: string; acc?: string; tag?: string; item?: string }
export interface ReportOptions { pages: number[]; hide_amounts: boolean; hide_notes: boolean }
export const DEFAULT_REPORT_OPTIONS: ReportOptions = { pages: [0, 1, 2, 3, 4, 5], hide_amounts: false, hide_notes: false };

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
  /** 13 Dec 2026: the hidden things the user picked to show ("i:<item id>", "t:<entry id>"),
   *  null = all of them. Hidden data is shown only while unlocked and something is picked. */
  revealSel: string[] | null;
  appLocked: boolean;
  /** HD-07: include hidden entries in reports (only honoured while unlocked; cleared on lock). */
  reportIncHidden: boolean;
  /** HIS-94: report filters; they apply to the screen and to the shared file. */
  reportFilters: ReportFilters;
  /** HIS-95: pages and leave-outs chosen in Report options, used by every share from Reports. */
  reportOptions: ReportOptions;
  /** HIS-93: Entries was opened from a report graph (shows a way back). */
  drillFromReport: boolean;

  // Period selector (entries / reports)
  per: PerState;

  // Entries filters
  showFilters: boolean;
  filters: Record<string, string>;

  // Contacts
  contactSearch: string;

  /** Sprint 9: the tutorial is open at this page (null = closed). */
  tutorialAt: number | null;

  // Toast
  toast: ToastState | null;

  // Actions
  setTab: (tab: TabName) => void;
  setSub: (sub: string | null) => void;
  setSheet: (sheet: SheetState | null) => void;
  closeSheet: () => void;
  setUnlocked: (unlocked: boolean) => void;
  setRevealSel: (sel: string[] | null) => void;
  setAppLocked: (locked: boolean) => void;
  setReportIncHidden: (on: boolean) => void;
  setReportFilters: (f: ReportFilters) => void;
  setReportOptions: (o: ReportOptions) => void;
  /** HIS-93: open Entries with these filters, remembering that it came from Reports. */
  drillToEntries: (filters: Record<string, string>) => void;
  setDrillFromReport: (on: boolean) => void;
  setPer: (per: Partial<PerState>) => void;
  setShowFilters: (show: boolean) => void;
  setFilters: (filters: Record<string, string>) => void;
  setFilter: (key: string, value: string) => void;
  clearFilters: () => void;
  setContactSearch: (q: string) => void;
  openTutorial: (start?: number) => void;
  closeTutorial: () => void;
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
  revealSel: [] as string[] | null,
  appLocked: false,
  reportIncHidden: false,
  reportFilters: {} as ReportFilters,
  reportOptions: DEFAULT_REPORT_OPTIONS,
  drillFromReport: false,
  per: { kind: 'month' as const, date: isoToday(), from: monthStart(), to: monthEnd() },
  showFilters: false,
  filters: {},
  contactSearch: '',
  tutorialAt: null,
  toast: null,
});

/** Hidden data is on screen: unlocked and at least one hidden thing picked (or all). */
export const hiddenOnScreen = (s: { unlocked: boolean; revealSel: string[] | null }) =>
  s.unlocked && (s.revealSel === null || s.revealSel.length > 0);

export const useUIStore = create<UIState>((set, get) => ({
  tab: 'home',
  sub: null,
  sheet: null,
  unlocked: false,
  revealSel: [] as string[] | null,
  appLocked: false,
  reportIncHidden: false,
  reportFilters: {},
  reportOptions: DEFAULT_REPORT_OPTIONS,
  drillFromReport: false,
  per: {
    kind: 'month',
    date: isoToday(),
    from: monthStart(),
    to: monthEnd(),
  },
  showFilters: false,
  filters: {},
  contactSearch: '',
  tutorialAt: null,
  toast: null,

  // leaving Entries ends a report drill-down (HIS-93)
  setTab: (tab) => set((st) => ({ tab, sub: null, drillFromReport: tab === 'entries' && st.drillFromReport })),
  setSub: (sub) => set({ sub }),

  setSheet: (sheet) => set({ sheet }),
  closeSheet: () => set({ sheet: null }),

  setUnlocked: (unlocked) => set({ unlocked }),
  setRevealSel: (revealSel) => set({ revealSel }),
  setAppLocked: (appLocked) => set({ appLocked }),
  setReportIncHidden: (reportIncHidden) => set({ reportIncHidden }),
  setReportFilters: (reportFilters) => set({ reportFilters }),
  setReportOptions: (reportOptions) => set({ reportOptions }),
  drillToEntries: (filters) => set({ filters, showFilters: false, drillFromReport: true, tab: 'entries', sub: null }),
  setDrillFromReport: (drillFromReport) => set({ drillFromReport }),

  setPer: (per) =>
    set((state) => ({ per: { ...state.per, ...per } })),

  setShowFilters: (show) => set({ showFilters: show }),
  setFilters: (filters) => set({ filters }),
  setFilter: (key, value) =>
    set((state) => ({ filters: { ...state.filters, [key]: value } })),
  clearFilters: () => set({ filters: {} }),

  setContactSearch: (q) => set({ contactSearch: q }),
  openTutorial: (start = 0) => set({ tutorialAt: start }),
  closeTutorial: () => set({ tutorialAt: null }),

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
