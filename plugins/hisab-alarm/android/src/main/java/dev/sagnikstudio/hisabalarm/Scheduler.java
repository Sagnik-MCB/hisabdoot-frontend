package dev.sagnikstudio.hisabalarm;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import java.util.Calendar;

/**
 * Arms only the next reminder with AlarmManager.setAlarmClock (exact, survives Doze) and
 * re-arms after every ring, button, settings change, restart and time change (HIS-59).
 */
final class Scheduler {

    static final String EXTRA_DAY = "day";
    static final String EXTRA_INDEX = "index";
    static final String EXTRA_MORNING = "morning";
    static final String EXTRA_TEST = "test";
    private static final int RC_NEXT = 4101;

    private Scheduler() {}

    /** Local calendar (follows time-zone changes: a new Calendar reads the current zone). */
    static final Schedule.TimeBase LOCAL = new Schedule.TimeBase() {
        @Override
        public long dayOf(long ms) {
            Calendar c = Calendar.getInstance();
            c.setTimeInMillis(ms);
            return Schedule.epochDay(c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1,
                c.get(Calendar.DAY_OF_MONTH));
        }

        @Override
        public long at(long day, int minute) {
            int[] ymd = Schedule.civil(day);
            Calendar c = Calendar.getInstance();
            c.clear();
            c.set(ymd[0], ymd[1] - 1, ymd[2], 0, 0, 0);
            c.add(Calendar.MINUTE, minute);
            return c.getTimeInMillis();
        }
    };

    static long today() { return LOCAL.dayOf(System.currentTimeMillis()); }

    static synchronized void reschedule(Context ctx) {
        Store st = Store.load(ctx);
        long now = System.currentTimeMillis();
        Schedule.settle(st.cfg, st.days, now, LOCAL);
        Schedule.Next n = Schedule.next(st.cfg, st.days, now, LOCAL);
        st.save(LOCAL.dayOf(now));

        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent i = new Intent(ctx, AlarmReceiver.class);
        if (n != null) {
            i.putExtra(EXTRA_DAY, n.day);
            i.putExtra(EXTRA_INDEX, n.index);
            i.putExtra(EXTRA_MORNING, n.morning);
        }
        PendingIntent pi = PendingIntent.getBroadcast(ctx, RC_NEXT, i,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (n == null) {
            am.cancel(pi);
            return;
        }
        if (canExact(am)) {
            Intent show = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
            PendingIntent showPi = show == null ? null : PendingIntent.getActivity(ctx, RC_NEXT + 1, show,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(n.atMs, showPi), pi);
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, n.atMs, pi);   // may be a little late
        } else {
            am.set(AlarmManager.RTC_WAKEUP, n.atMs, pi);
        }
    }

    static boolean canExact(AlarmManager am) {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms();
    }
}
