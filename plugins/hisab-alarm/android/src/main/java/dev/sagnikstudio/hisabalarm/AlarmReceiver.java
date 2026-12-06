package dev.sagnikstudio.hisabalarm;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** A reminder is due: record it, arm the next one, then ring. */
public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (!intent.hasExtra(Scheduler.EXTRA_DAY)) {
            Scheduler.reschedule(ctx);
            return;
        }
        long day = intent.getLongExtra(Scheduler.EXTRA_DAY, 0);
        int index = intent.getIntExtra(Scheduler.EXTRA_INDEX, 0);
        boolean morning = intent.getBooleanExtra(Scheduler.EXTRA_MORNING, false);
        Store st = Store.load(ctx);
        Schedule.DayState s = Schedule.get(st.days, day);
        // a day confirmed meanwhile does not ring; an evening reminder of a Pending day neither
        boolean stale = s.confirmed() || (!morning && s.pending()) || (morning && s.morningDone);
        if (!stale) {
            Schedule.fired(s, index, morning);
            st.save(Scheduler.today());
        }
        Scheduler.reschedule(ctx);
        if (!stale) Alarms.show(ctx, day, index, morning, false);
    }
}
