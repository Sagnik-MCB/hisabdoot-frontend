package dev.sagnikstudio.hisabalarm;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Day-end reminder rules (Sprint 6, HIS-50..HIS-60). Pure Java: no Android types, so the
 * rules are covered by JVM unit tests.
 *
 * Day D's evening reminders ring at start + i*gap + shift(D), i = 0..count-1. A time past
 * midnight still belongs to D (HIS-55). Only Done for today / No transactions today stop
 * the run (HIS-54). Snooze rings the current reminder again 15 minutes later and moves the
 * rest by 15 minutes, so none is lost (HIS-55). When D's last reminder has timed out without
 * a confirmation, D becomes Pending and one reminder rings the next morning (HIS-57).
 */
public final class Schedule {

    public static final int SNOOZE_MIN = 15;
    public static final long RING_MS = 60_000L;   // decision 06 Dec 2026: ring 1 minute
    public static final int MIN_COUNT = 10;
    public static final int VIBRATE_LAST = 3;
    static final int LOOKBACK_DAYS = 31;

    private Schedule() {}

    /** Local calendar: epoch day <-> instant. */
    public interface TimeBase {
        long dayOf(long ms);
        /** The instant `minute` minutes after local midnight of `day` (minute may be >= 1440). */
        long at(long day, int minute);
    }

    public static final class Config {
        public int count = MIN_COUNT;
        public int start = 21 * 60;     // minutes after midnight
        public int gap = 15;
        public int morning = 9 * 60;
        /** Instant the reminders were first set up: earlier days are never marked Pending. */
        public long sinceMs = 0;
    }

    public static final class DayState {
        public String state = "";       // "" | done | none | pending
        public int shift = 0;           // minutes added by snoozes
        public int lastFired = -1;      // index of the last evening reminder that rang
        public boolean morningDone = false;
        public int morningShift = 0;

        public boolean confirmed() { return "done".equals(state) || "none".equals(state); }
        public boolean pending() { return "pending".equals(state); }
    }

    public static final class Next {
        public final long day;          // the day the reminder belongs to
        public final int index;         // 0-based evening index; -1 for the morning reminder
        public final long atMs;
        public final boolean morning;

        Next(long day, int index, long atMs, boolean morning) {
            this.day = day; this.index = index; this.atMs = atMs; this.morning = morning;
        }
    }

    public static int count(Config c) { return Math.max(MIN_COUNT, c.count); }

    public static DayState get(Map<Long, DayState> days, long day) {
        DayState s = days.get(day);
        if (s == null) { s = new DayState(); days.put(day, s); }
        return s;
    }

    public static int minuteOf(Config c, DayState s, int i) { return c.start + i * c.gap + s.shift; }

    public static boolean vibrates(Config c, int index) { return index >= count(c) - VIBRATE_LAST; }

    /** Marks every unconfirmed day whose run has ended as Pending; returns those days. */
    public static List<Long> settle(Config c, Map<Long, DayState> days, long now, TimeBase tb) {
        List<Long> out = new ArrayList<>();
        if (c.sinceMs <= 0) return out;
        long today = tb.dayOf(now);
        for (long d = today - LOOKBACK_DAYS; d <= today; d++) {
            DayState s = days.get(d);
            if (s != null && (s.confirmed() || s.pending())) continue;
            int lastMin = c.start + (count(c) - 1) * c.gap + (s == null ? 0 : s.shift);
            long last = tb.at(d, lastMin);
            if (last <= c.sinceMs) continue;                  // set up after this day's run
            if (last + RING_MS <= now) {
                get(days, d).state = "pending";
                out.add(d);
            }
        }
        return out;
    }

    /** The earliest reminder still to ring, or null. Call settle() first. */
    public static Next next(Config c, Map<Long, DayState> days, long now, TimeBase tb) {
        if (c.sinceMs <= 0) return null;
        long today = tb.dayOf(now);
        Next best = null;
        int n = count(c);
        for (long d = today - 1; d <= today + 1; d++) {
            DayState s = days.containsKey(d) ? days.get(d) : new DayState();
            if (s.confirmed() || s.pending()) continue;
            for (int i = s.lastFired + 1; i < n; i++) {
                long at = tb.at(d, minuteOf(c, s, i));
                if (at > now && at > c.sinceMs) {
                    if (best == null || at < best.atMs) best = new Next(d, i, at, false);
                    break;
                }
            }
        }
        for (long d = today - LOOKBACK_DAYS; d <= today; d++) {
            DayState s = days.get(d);
            if (s == null || !s.pending() || s.morningDone) continue;
            long at = tb.at(d + 1, c.morning + s.morningShift);
            if (at > now && (best == null || at < best.atMs)) best = new Next(d, -1, at, true);
        }
        return best;
    }

    /**
     * The reminder times changed (phone testing 10 Dec 2026: start moved from 9:00 to 9:30 pm at
     * 9:20 pm and nothing rang at 9:30). lastFired and shift are indexes/minutes of the old
     * times, so today's and yesterday's unconfirmed runs are re-based on the new times: what is
     * already past counts as rung, the rest will ring, snoozes are dropped, and a day that was
     * marked Pending only because the old run had ended starts again if its new run has not.
     */
    public static void reconfigure(Config c, Map<Long, DayState> days, long now, TimeBase tb) {
        if (c.sinceMs <= 0) return;
        long today = tb.dayOf(now);
        int n = count(c);
        for (long d = today - 1; d <= today; d++) {
            DayState s = days.get(d);
            if (s == null || s.confirmed()) continue;
            if (s.pending() && tb.at(d, c.start + (n - 1) * c.gap) + RING_MS <= now) continue;
            s.state = "";
            s.shift = 0;
            s.morningDone = false;
            s.morningShift = 0;
            s.lastFired = -1;
            for (int i = 0; i < n; i++) {
                if (tb.at(d, c.start + i * c.gap) <= now) s.lastFired = i; else break;
            }
        }
    }

    /** A reminder rang. */
    public static void fired(DayState s, int index, boolean morning) {
        if (morning) s.morningDone = true;
        else s.lastFired = Math.max(s.lastFired, index);
    }

    /** Snooze 15 minutes: the current reminder rings again, the rest move with it. */
    public static void snooze(DayState s, int index, boolean morning) {
        if (morning) {
            s.morningDone = false;
            s.morningShift += SNOOZE_MIN;
        } else {
            s.shift += SNOOZE_MIN;
            s.lastFired = Math.min(s.lastFired, index - 1);
        }
    }

    /**
     * Done for today / No transactions today. Decision 06 Dec 2026: "none" on a day that
     * already has entries counts as "done"; nothing is deleted.
     */
    public static void confirm(DayState s, String kind, int entries) {
        s.state = ("none".equals(kind) && entries > 0) ? "done" : kind;
        s.morningDone = true;
    }

    // ── dates: epoch day <-> YYYY-MM-DD (proleptic Gregorian, no java.time on old Android) ──

    public static long epochDay(int y, int m, int d) {
        y -= m <= 2 ? 1 : 0;
        long era = (y >= 0 ? y : y - 399) / 400;
        long yoe = y - era * 400;
        long doy = (153L * (m + (m > 2 ? -3 : 9)) + 2) / 5 + d - 1;
        long doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
        return era * 146097 + doe - 719468;
    }

    /** {year, month 1-12, day 1-31} */
    public static int[] civil(long z) {
        z += 719468;
        long era = (z >= 0 ? z : z - 146096) / 146097;
        long doe = z - era * 146097;
        long yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
        long y = yoe + era * 400;
        long doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
        long mp = (5 * doy + 2) / 153;
        long d = doy - (153 * mp + 2) / 5 + 1;
        long m = mp + (mp < 10 ? 3 : -9);
        return new int[] {(int) (y + (m <= 2 ? 1 : 0)), (int) m, (int) d};
    }

    public static String dateStr(long day) {
        int[] c = civil(day);
        return String.format(java.util.Locale.US, "%04d-%02d-%02d", c[0], c[1], c[2]);
    }

    /** Returns Long.MIN_VALUE for a malformed date. */
    public static long parseDate(String s) {
        if (s == null || !s.matches("\\d{4}-\\d{2}-\\d{2}")) return Long.MIN_VALUE;
        int y = Integer.parseInt(s.substring(0, 4));
        int m = Integer.parseInt(s.substring(5, 7));
        int d = Integer.parseInt(s.substring(8, 10));
        if (m < 1 || m > 12 || d < 1 || d > 31) return Long.MIN_VALUE;
        long day = epochDay(y, m, d);
        return dateStr(day).equals(s) ? day : Long.MIN_VALUE;
    }

    /** "HH:MM" -> minutes after midnight, or `fallback`. */
    public static int parseHm(String hm, int fallback) {
        if (hm == null || !hm.matches("\\d{2}:\\d{2}")) return fallback;
        int h = Integer.parseInt(hm.substring(0, 2));
        int m = Integer.parseInt(hm.substring(3, 5));
        return (h < 24 && m < 60) ? h * 60 + m : fallback;
    }

    /** Paise -> "₹1,23,456.50" (Indian grouping; paise shown only when not zero). */
    public static String rupees(long paise) {
        boolean neg = paise < 0;
        long p = Math.abs(paise);
        String r = Long.toString(p / 100);
        StringBuilder sb = new StringBuilder();
        int len = r.length();
        if (len <= 3) sb.append(r);
        else {
            String head = r.substring(0, len - 3);
            for (int i = 0; i < head.length(); i++) {
                if (i > 0 && (head.length() - i) % 2 == 0) sb.append(',');
                sb.append(head.charAt(i));
            }
            sb.append(',').append(r.substring(len - 3));
        }
        long frac = p % 100;
        if (frac != 0) sb.append('.').append(frac < 10 ? "0" : "").append(frac);
        return (neg ? "−₹" : "₹") + sb;
    }
}
