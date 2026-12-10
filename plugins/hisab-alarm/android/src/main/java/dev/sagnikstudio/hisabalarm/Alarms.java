package dev.sagnikstudio.hisabalarm;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.util.List;

/**
 * Shows a reminder and carries out its buttons. The sound comes from the notification itself
 * (FLAG_INSISTENT, alarm stream, the tone chosen on the phone - HIS-60), so the reminder rings
 * whether Android shows the full-screen page or a heads-up banner. It stops after 1 minute
 * (decision 06 Dec 2026) or when a button is pressed. The last three also vibrate (HIS-50).
 */
final class Alarms {

    static final int NOTIF_ID = 4201;
    static final String CH_PREFIX = "hisab_alarm_";
    static final String EXTRA_ACTION = "action";

    static final String A_ADD_EXPENSE = "add-expense";
    static final String A_ADD_INCOME = "add-income";
    static final String A_NONE = "none";
    static final String A_DONE = "done";
    static final String A_SNOOZE = "snooze";
    static final String A_DISMISS = "dismiss";
    static final String A_TIMEOUT = "timeout";

    private static final long[] VIBRATE = {0, 800, 600, 800, 600};

    private Alarms() {}

    static boolean vibrates(Store st, int index, boolean morning, boolean test) {
        return test || morning || Schedule.vibrates(st.cfg, index);
    }

    /**
     * Phone testing 10 Dec 2026: the test alarm page opened but nothing rang. The sound comes from
     * the notification, which is silent when notifications are off for the app, the channel was
     * muted or lowered (some phones do this by default), or Do Not Disturb blocks it. Then the
     * alarm page plays the tone itself.
     */
    static boolean notificationRings(Context ctx, boolean vibrate) {
        if (!NotificationManagerCompat.from(ctx).areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true;
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null) return false;
        NotificationChannel ch = nm.getNotificationChannel(channelId(Store.load(ctx), vibrate));
        if (ch == null || ch.getSound() == null || ch.getImportance() < NotificationManager.IMPORTANCE_DEFAULT) return false;
        return nm.getCurrentInterruptionFilter() == NotificationManager.INTERRUPTION_FILTER_ALL || ch.canBypassDnd();
    }

    static Uri toneUri(Store st) {
        if (st.toneUri != null && !st.toneUri.isEmpty()) {
            try { return Uri.parse(st.toneUri); } catch (RuntimeException ignored) { /* default */ }
        }
        Uri u = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        if (u == null) u = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        if (u == null) u = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        return u;
    }

    /** True when this app can open the tone; the phone plays a notification sound only then. */
    static boolean readable(Context ctx, Uri uri) {
        if (uri == null) return false;
        try (android.content.res.AssetFileDescriptor fd = ctx.getContentResolver().openAssetFileDescriptor(uri, "r")) {
            return fd != null;
        } catch (Exception e) {
            return false;
        }
    }

    private static String channelId(Store st, boolean vibrate) {
        return CH_PREFIX + Integer.toHexString((st.toneUri == null ? "" : st.toneUri).hashCode())
            + (vibrate ? "_v" : "");
    }

    /** A channel's sound cannot change, so each tone gets its own channels; old ones go. */
    static void refreshChannels(Context ctx, Store st) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null) return;
        String keepA = channelId(st, false);
        String keepB = channelId(st, true);
        List<NotificationChannel> all = nm.getNotificationChannels();
        for (NotificationChannel ch : all) {
            String id = ch.getId();
            if (id.startsWith(CH_PREFIX) && !id.equals(keepA) && !id.equals(keepB)) {
                nm.deleteNotificationChannel(id);
            }
        }
        AudioAttributes aa = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
        for (boolean vib : new boolean[] {false, true}) {
            NotificationChannel ch = new NotificationChannel(channelId(st, vib),
                vib ? "Day-end reminders (last three, vibrate)" : "Day-end reminders",
                NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Rings until you act, or for 1 minute.");
            ch.setSound(toneUri(st), aa);
            ch.enableVibration(vib);
            if (vib) ch.setVibrationPattern(VIBRATE);
            ch.setBypassDnd(true);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
            nm.createNotificationChannel(ch);
        }
    }

    static String title(Store st, long day, int index, boolean morning, boolean test) {
        if (test) return "Test alarm";
        if (morning) return Schedule.dateStr(day) + " is pending";
        return "Day-end reminder " + (index + 1) + " of " + Schedule.count(st.cfg);
    }

    /** HIS-56: entry count and visible totals; hidden entries are never sent to the phone. */
    static String summary(Store st, long day, boolean morning) {
        if (morning) return "Finish that day's entries, or mark it as having none.";
        String date = Schedule.dateStr(day);
        if (!date.equals(st.sumDate)) return "Record today's income and expenses.";
        if (st.sumCount == 0) return "No entries yet today.";
        return st.sumCount + (st.sumCount == 1 ? " entry" : " entries")
            + " · Spent " + Schedule.rupees(st.sumExpense)
            + " · Income " + Schedule.rupees(st.sumIncome);
    }

    private static Intent page(Context ctx, long day, int index, boolean morning, boolean test) {
        Intent i = new Intent(ctx, AlarmActivity.class);
        i.putExtra(Scheduler.EXTRA_DAY, day);
        i.putExtra(Scheduler.EXTRA_INDEX, index);
        i.putExtra(Scheduler.EXTRA_MORNING, morning);
        i.putExtra(Scheduler.EXTRA_TEST, test);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION);
        return i;
    }

    private static int rc(String action) { return 4300 + Math.abs(action.hashCode() % 97); }

    private static PendingIntent button(Context ctx, String action, long day, int index,
                                        boolean morning, boolean test) {
        if (A_ADD_EXPENSE.equals(action) || A_ADD_INCOME.equals(action)) {
            // Android 12+ blocks opening an app from a broadcast: go through the alarm page
            Intent i = page(ctx, day, index, morning, test).putExtra(EXTRA_ACTION, action);
            return PendingIntent.getActivity(ctx, rc(action), i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        }
        Intent i = new Intent(ctx, ActionReceiver.class)
            .putExtra(EXTRA_ACTION, action)
            .putExtra(Scheduler.EXTRA_DAY, day)
            .putExtra(Scheduler.EXTRA_INDEX, index)
            .putExtra(Scheduler.EXTRA_MORNING, morning)
            .putExtra(Scheduler.EXTRA_TEST, test);
        return PendingIntent.getBroadcast(ctx, rc(action), i,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void show(Context ctx, long day, int index, boolean morning, boolean test) {
        Store st = Store.load(ctx);
        // A saved tone that can no longer be opened would ring silently (or not post at all): use the default.
        if (st.toneUri != null && !st.toneUri.isEmpty() && !readable(ctx, toneUri(st))) {
            st.toneUri = "";
            st.toneName = "Default alarm";
            st.save(Scheduler.today());
        }
        try {
            post(ctx, st, day, index, morning, test);
        } catch (RuntimeException e) {
            // e.g. SecurityException for the sound: ring with the default alarm tone instead
            st.toneUri = "";
            st.toneName = "Default alarm";
            st.save(Scheduler.today());
            post(ctx, st, day, index, morning, test);
        }
    }

    private static void post(Context ctx, Store st, long day, int index, boolean morning, boolean test) {
        boolean vibrate = vibrates(st, index, morning, test);
        refreshChannels(ctx, st);
        PendingIntent full = PendingIntent.getActivity(ctx, 4290, page(ctx, day, index, morning, test),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String title = title(st, day, index, morning, test);
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, channelId(st, vibrate))
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(title)
            .setContentText(summary(st, day, morning))
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setPublicVersion(new NotificationCompat.Builder(ctx, channelId(st, vibrate))
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("HisabDoot day-end reminder").build())
            .setContentIntent(full)
            .setFullScreenIntent(full, true)
            .setTimeoutAfter(Schedule.RING_MS)
            .setAutoCancel(true)
            .addAction(0, "Done for today", button(ctx, A_DONE, day, index, morning, test))
            .addAction(0, "Snooze 15 min", button(ctx, A_SNOOZE, day, index, morning, test))
            .addAction(0, "Add expense", button(ctx, A_ADD_EXPENSE, day, index, morning, test));
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            b.setSound(toneUri(st), AudioManager.STREAM_ALARM);
            if (vibrate) b.setVibrate(VIBRATE);
        }
        Notification n = b.build();
        n.flags |= Notification.FLAG_INSISTENT;          // keep ringing until acted on or timed out
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        nm.notify(NOTIF_ID, n);
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) scheduleTimeout(ctx);
    }

    /** Before Android 8 a notification has no timeout: stop the sound with an alarm instead. */
    private static void scheduleTimeout(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent i = new Intent(ctx, ActionReceiver.class).putExtra(EXTRA_ACTION, A_TIMEOUT);
        PendingIntent pi = PendingIntent.getBroadcast(ctx, 4299, i,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        am.set(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + Schedule.RING_MS, pi);
    }

    static void stopRinging(Context ctx) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(NOTIF_ID);
    }

    /**
     * Carries out a button (HIS-53). Done / No transactions confirm the day and end its run
     * (HIS-54); Snooze moves the rest (HIS-55); Add expense / Add income open the app and do
     * not stop the run.
     */
    static void handle(Context ctx, String action, long day, int index, boolean morning, boolean test) {
        stopRinging(ctx);
        if (action == null || A_TIMEOUT.equals(action) || A_DISMISS.equals(action)) return;
        Store st = Store.load(ctx);
        if (A_ADD_EXPENSE.equals(action) || A_ADD_INCOME.equals(action)) {
            st.pendingAction = action;
            st.pendingActionDate = test ? Schedule.dateStr(Scheduler.today()) : Schedule.dateStr(day);
            st.save(Scheduler.today());
            Intent launch = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
            if (launch != null) {
                launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
                ctx.startActivity(launch);
            }
            return;
        }
        if (test) return;
        Schedule.DayState s = Schedule.get(st.days, day);
        if (A_DONE.equals(action) || A_NONE.equals(action)) {
            Schedule.confirm(s, action, st.entriesOn(Schedule.dateStr(day)));
        } else if (A_SNOOZE.equals(action)) {
            Schedule.snooze(s, index, morning);
        }
        st.save(Scheduler.today());
        Scheduler.reschedule(ctx);
    }
}
