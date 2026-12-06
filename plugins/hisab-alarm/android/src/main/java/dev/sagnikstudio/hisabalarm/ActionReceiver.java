package dev.sagnikstudio.hisabalarm;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Notification buttons that need no screen: Done for today, Snooze, the 1-minute timeout. */
public class ActionReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent i) {
        Alarms.handle(ctx, i.getStringExtra(Alarms.EXTRA_ACTION),
            i.getLongExtra(Scheduler.EXTRA_DAY, 0), i.getIntExtra(Scheduler.EXTRA_INDEX, 0),
            i.getBooleanExtra(Scheduler.EXTRA_MORNING, false), i.getBooleanExtra(Scheduler.EXTRA_TEST, false));
    }
}
