package dev.sagnikstudio.hisabalarm;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * HIS-59: alarms are lost on restart and wrong after a time or time-zone change; the
 * schedule is rebuilt from the saved state each time.
 */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        Scheduler.reschedule(ctx);
    }
}
