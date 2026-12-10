package dev.sagnikstudio.hisabalarm;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.Before;
import org.junit.Test;

/** Sprint 6 rules: AT-06 (ignore all), AT-07 (Done after the third), snooze, midnight, morning. */
public class ScheduleTest {

    static final long DAY = 86_400_000L;
    static final long MIN = 60_000L;
    /** UTC calendar keeps the arithmetic obvious. */
    static final Schedule.TimeBase UTC = new Schedule.TimeBase() {
        public long dayOf(long ms) { return Math.floorDiv(ms, DAY); }
        public long at(long day, int minute) { return day * DAY + minute * MIN; }
    };

    final long d0 = Schedule.epochDay(2026, 12, 7);
    Schedule.Config c;
    Map<Long, Schedule.DayState> days;

    long t(long day, int h, int m) { return UTC.at(day, h * 60 + m); }

    @Before
    public void setUp() {
        c = new Schedule.Config();
        c.sinceMs = t(d0, 8, 0);
        days = new HashMap<>();
    }

    /** Ring every reminder the schedule asks for until `until`; returns how many rang. */
    int ringAll(long until) {
        int rang = 0;
        long now = c.sinceMs;
        while (true) {
            Schedule.settle(c, days, now, UTC);
            Schedule.Next n = Schedule.next(c, days, now, UTC);
            if (n == null || n.atMs > until) return rang;
            now = n.atMs;
            Schedule.fired(Schedule.get(days, n.day), n.index, n.morning);
            rang++;
        }
    }

    @Test
    public void defaultsAreTenFrom9pmEvery15MinLastAt1115pm() {
        Schedule.Next n = Schedule.next(c, days, c.sinceMs, UTC);
        assertEquals(t(d0, 21, 0), n.atMs);
        assertEquals(0, n.index);
        Schedule.DayState s = new Schedule.DayState();
        assertEquals(23 * 60 + 15, Schedule.minuteOf(c, s, 9));
        assertFalse(Schedule.vibrates(c, 6));
        assertTrue(Schedule.vibrates(c, 7) && Schedule.vibrates(c, 9));
    }

    @Test
    public void countNeverBelowTen() {
        c.count = 3;
        assertEquals(10, Schedule.count(c));
    }

    @Test
    public void ignoringAllMakesThePendingDayAndAMorningReminder_AT06() {
        int rang = ringAll(t(d0, 23, 59));
        assertEquals(10, rang);
        List<Long> p = Schedule.settle(c, days, t(d0, 23, 17), UTC);
        assertEquals(1, p.size());
        assertTrue(days.get(d0).pending());
        Schedule.Next n = Schedule.next(c, days, t(d0, 23, 17), UTC);
        assertTrue(n.morning);
        assertEquals(t(d0 + 1, 9, 0), n.atMs);
        assertEquals(d0, n.day);
    }

    @Test
    public void notPendingWhileTheLastReminderIsStillRinging() {
        ringAll(t(d0, 23, 15));
        assertTrue(Schedule.settle(c, days, t(d0, 23, 15) + 30_000, UTC).isEmpty());
        assertEquals(1, Schedule.settle(c, days, t(d0, 23, 16), UTC).size());
    }

    @Test
    public void doneAfterTheThirdStopsTheDay_AT07() {
        ringAll(t(d0, 21, 30));
        assertEquals(2, days.get(d0).lastFired);
        Schedule.confirm(days.get(d0), "done", 0);
        Schedule.Next n = Schedule.next(c, days, t(d0, 21, 31), UTC);
        assertEquals(d0 + 1, n.day);                  // tomorrow's first, nothing more today
        assertEquals(t(d0 + 1, 21, 0), n.atMs);
        assertTrue(Schedule.settle(c, days, t(d0 + 1, 0, 30), UTC).isEmpty());
    }

    @Test
    public void addingAnEntryDoesNotStopTheRun() {
        ringAll(t(d0, 21, 0));
        Schedule.Next n = Schedule.next(c, days, t(d0, 21, 1), UTC);
        assertEquals(1, n.index);
    }

    @Test
    public void noneWithEntriesCountsAsDone() {
        Schedule.DayState s = new Schedule.DayState();
        Schedule.confirm(s, "none", 2);
        assertEquals("done", s.state);
        Schedule.confirm(s, "none", 0);
        assertEquals("none", s.state);
    }

    @Test
    public void snoozeRingsAgainIn15AndKeepsAllTen() {
        ringAll(t(d0, 21, 30));                       // 3 rang: 21:00, 21:15, 21:30
        Schedule.snooze(days.get(d0), 2, false);
        Schedule.Next n = Schedule.next(c, days, t(d0, 21, 31), UTC);
        assertEquals(2, n.index);
        assertEquals(t(d0, 21, 45), n.atMs);
        int rest = ringAll(t(d0 + 1, 3, 0));
        assertEquals(10, 3 + rest - 1);               // the snoozed one rang again: none lost
        assertEquals(23 * 60 + 30, Schedule.minuteOf(c, days.get(d0), 9));
    }

    @Test
    public void remindersPastMidnightBelongToTheOriginalDay() {
        c.start = 23 * 60;                            // 23:00 .. 01:15
        ringAll(t(d0, 23, 50));
        Schedule.Next n = Schedule.next(c, days, t(d0, 23, 50), UTC);
        assertEquals(d0, n.day);
        Schedule.Next after = Schedule.next(c, days, t(d0 + 1, 0, 1), UTC);
        assertEquals(d0, after.day);
        assertEquals(t(d0 + 1, 0, 15), after.atMs);
        assertTrue(Schedule.settle(c, days, t(d0 + 1, 0, 30), UTC).isEmpty());
    }

    @Test
    public void morningSnoozeAndConfirm() {
        ringAll(t(d0, 23, 59));
        Schedule.settle(c, days, t(d0 + 1, 9, 0), UTC);
        Schedule.Next m = Schedule.next(c, days, t(d0, 23, 59), UTC);
        Schedule.fired(days.get(d0), m.index, true);
        Schedule.snooze(days.get(d0), -1, true);
        Schedule.Next again = Schedule.next(c, days, t(d0 + 1, 9, 1), UTC);
        assertTrue(again.morning);
        assertEquals(t(d0 + 1, 9, 15), again.atMs);
        Schedule.confirm(days.get(d0), "done", 0);
        Schedule.Next n = Schedule.next(c, days, t(d0 + 1, 9, 1), UTC);
        assertFalse(n.morning);
    }

    @Test
    public void daysBeforeSetupAreNeverPending() {
        c.sinceMs = t(d0, 23, 20);                    // set up after tonight's run
        assertTrue(Schedule.settle(c, days, t(d0 + 1, 8, 0), UTC).isEmpty());
        assertEquals(t(d0 + 1, 21, 0), Schedule.next(c, days, t(d0 + 1, 8, 0), UTC).atMs);
    }

    @Test
    public void notConfiguredMeansNothing() {
        c.sinceMs = 0;
        assertNull(Schedule.next(c, days, t(d0, 8, 0), UTC));
    }

    @Test
    public void phoneOffSkipsMissedRemindersButStillMarksPending() {
        // phone switched off from 20:00 to 23:00: only the rest ring
        Schedule.Next n = Schedule.next(c, days, t(d0, 23, 0), UTC);
        assertNotNull(n);
        assertEquals(t(d0, 23, 15), n.atMs);
        assertEquals(1, Schedule.settle(c, days, t(d0 + 1, 7, 0), UTC).size());
    }

    @Test
    public void datesAndMoney() {
        assertEquals("2026-12-07", Schedule.dateStr(d0));
        assertEquals(d0, Schedule.parseDate("2026-12-07"));
        assertEquals("2024-02-29", Schedule.dateStr(Schedule.parseDate("2024-02-29")));
        assertEquals(Long.MIN_VALUE, Schedule.parseDate("2026-02-30"));
        assertEquals(Long.MIN_VALUE, Schedule.parseDate("x"));
        assertEquals(0, Schedule.epochDay(1970, 1, 1));
        assertEquals(21 * 60 + 5, Schedule.parseHm("21:05", 0));
        assertEquals(7, Schedule.parseHm("25:00", 7));
        assertEquals("₹0", Schedule.rupees(0));
        assertEquals("₹999", Schedule.rupees(99900));
        assertEquals("₹1,250", Schedule.rupees(125000));
        assertEquals("₹1,23,456.50", Schedule.rupees(12345650));
        assertEquals("₹12,34,567.05", Schedule.rupees(123456705));
    }

    /** Phone testing 10 Dec 2026: at 9:20 pm the start moves from 9:00 to 9:30 pm; 9:30 must ring. */
    @Test
    public void movingStartLaterTheSameEveningRingsAtTheNewTime() {
        ringAll(t(d0, 21, 20));                       // 9:00 and 9:15 rang
        assertEquals(1, Schedule.get(days, d0).lastFired);
        c.start = 21 * 60 + 30;
        Schedule.reconfigure(c, days, t(d0, 21, 20), UTC);
        Schedule.Next n = Schedule.next(c, days, t(d0, 21, 20), UTC);
        assertEquals(t(d0, 21, 30), n.atMs);
        assertEquals(0, n.index);
    }

    /** Old run already over (Pending), new run later today: today rings again. */
    @Test
    public void movingStartAfterTheOldRunEndedClearsPendingForToday() {
        c.start = 12 * 60;                            // 12:00 .. 14:15
        Schedule.settle(c, days, t(d0, 15, 0), UTC);
        assertTrue(Schedule.get(days, d0).pending());
        c.start = 21 * 60 + 30;
        Schedule.reconfigure(c, days, t(d0, 15, 0), UTC);
        assertFalse(Schedule.get(days, d0).pending());
        assertEquals(t(d0, 21, 30), Schedule.next(c, days, t(d0, 15, 0), UTC).atMs);
    }

    /** Moving the start earlier past now: only the reminders still ahead ring. */
    @Test
    public void movingStartEarlierSkipsTimesAlreadyPast() {
        c.start = 21 * 60;
        Schedule.reconfigure(c, days, t(d0, 21, 20), UTC);
        Schedule.get(days, d0);
        Schedule.reconfigure(c, days, t(d0, 21, 20), UTC);
        Schedule.Next n = Schedule.next(c, days, t(d0, 21, 20), UTC);
        assertEquals(t(d0, 21, 30), n.atMs);
        assertEquals(2, n.index);
    }
}
