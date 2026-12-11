package dev.sagnikstudio.hisabalarm;

import android.app.Activity;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Map;

/** JS bridge for the day-end reminders (Sprint 6). See src/lib/alarm.ts. */
@CapacitorPlugin(name = "HisabAlarm")
public class HisabAlarmPlugin extends Plugin {

    private static final String NOTIF_PERM = "android.permission.POST_NOTIFICATIONS";

    @Override
    public void load() {
        Scheduler.reschedule(getContext());
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        Scheduler.reschedule(getContext());   // e.g. exact-alarm access was just granted
    }

    /** {count, start "HH:MM", gap, morning "HH:MM", tone, toneName} */
    @PluginMethod
    public void configure(PluginCall call) {
        Context ctx = getContext();
        Store st = Store.load(ctx);
        int oldStart = st.cfg.start, oldGap = st.cfg.gap, oldCount = st.cfg.count;
        st.cfg.count = Math.max(Schedule.MIN_COUNT, call.getInt("count", st.cfg.count));
        st.cfg.start = Schedule.parseHm(call.getString("start"), st.cfg.start);
        st.cfg.gap = Math.max(1, call.getInt("gap", st.cfg.gap));
        st.cfg.morning = Schedule.parseHm(call.getString("morning"), st.cfg.morning);
        if (st.cfg.sinceMs <= 0) st.cfg.sinceMs = System.currentTimeMillis();
        else if (st.cfg.start != oldStart || st.cfg.gap != oldGap || st.cfg.count != oldCount) {
            Schedule.reconfigure(st.cfg, st.days, System.currentTimeMillis(), Scheduler.LOCAL);
        }
        String tone = call.getString("tone", st.toneUri);
        st.toneUri = tone == null ? "" : tone;
        String name = call.getString("toneName", st.toneName);
        st.toneName = name == null ? "Default alarm" : name;
        st.save(Scheduler.today());
        Alarms.refreshChannels(ctx, st);
        Scheduler.reschedule(ctx);
        call.resolve();
    }

    /** {date, count, income, expense}: visible entries only (hidden ones count nowhere). */
    @PluginMethod
    public void setDaySummary(PluginCall call) {
        Store st = Store.load(getContext());
        st.sumDate = call.getString("date", "");
        st.sumCount = call.getInt("count", 0);
        st.sumIncome = call.getLong("income", 0L);
        st.sumExpense = call.getLong("expense", 0L);
        st.save(Scheduler.today());
        call.resolve();
    }

    /** {date, kind: done|none}: a day confirmed in the app (or on the server). */
    @PluginMethod
    public void confirmDay(PluginCall call) {
        long day = Schedule.parseDate(call.getString("date"));
        String kind = call.getString("kind", "done");
        if (day == Long.MIN_VALUE || !("done".equals(kind) || "none".equals(kind))) {
            call.reject("invalid");
            return;
        }
        Context ctx = getContext();
        Store st = Store.load(ctx);
        Schedule.confirm(Schedule.get(st.days, day), kind, st.entriesOn(call.getString("date")));
        st.save(Scheduler.today());
        Scheduler.reschedule(ctx);
        call.resolve();
    }

    /** {days: {date: done|none|pending}} for the days the phone knows about. */
    @PluginMethod
    public void getState(PluginCall call) {
        Scheduler.reschedule(getContext());     // marks ended days Pending first
        Store st = Store.load(getContext());
        JSObject days = new JSObject();
        for (Map.Entry<Long, Schedule.DayState> e : st.days.entrySet()) {
            String s = e.getValue().state;
            if (s != null && !s.isEmpty()) days.put(Schedule.dateStr(e.getKey()), s);
        }
        JSObject ret = new JSObject();
        ret.put("days", days);
        ret.put("configured", st.cfg.sinceMs > 0);
        call.resolve(ret);
    }

    /** The alarm button that opened the app (add-expense / add-income), once. */
    @PluginMethod
    public void takeAction(PluginCall call) {
        Store st = Store.load(getContext());
        JSObject ret = new JSObject();
        if (st.pendingAction != null && !st.pendingAction.isEmpty()) {
            ret.put("action", st.pendingAction);
            ret.put("date", st.pendingActionDate);
            st.pendingAction = "";
            st.pendingActionDate = "";
            st.save(Scheduler.today());
        }
        call.resolve(ret);
    }

    /** HIS-60: the phone's own alarm-tone picker. Resolves {uri, name} or {cancelled: true}. */
    @PluginMethod
    public void pickTone(PluginCall call) {
        startActivityForResult(call, pickerIntent(Store.load(getContext())), "toneResult");
    }

    /** The phone's alarm-tone list, with the saved tone selected (tested). */
    static Intent pickerIntent(Store st) {
        Intent i = new Intent(RingtoneManager.ACTION_RINGTONE_PICKER);
        i.putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_ALARM);
        i.putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, "Reminder tone");
        i.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true);
        i.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false);
        i.putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, Alarms.toneUri(st));
        return i;
    }

    @ActivityCallback
    private void toneResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        call.resolve(toneChoice(getContext(), result.getResultCode(), result.getData()));
    }

    /** What the picker returned: {uri, name}, {cancelled}, or {unreadable} (tested). */
    static JSObject toneChoice(Context ctx, int resultCode, Intent data) {
        JSObject ret = new JSObject();
        Uri uri = (resultCode == Activity.RESULT_OK && data != null)
            ? data.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI) : null;
        if (uri == null) {
            ret.put("cancelled", true);
        } else if (uri.equals(Settings.System.DEFAULT_ALARM_ALERT_URI)) {
            ret.put("uri", "");
            ret.put("name", "Default alarm");
        } else if (!Alarms.readable(ctx, uri)) {
            // Phone testing 09 Dec 2026: a tone the app cannot open made the alarm silent.
            ret.put("unreadable", true);
        } else {
            String name = "Phone tone";
            try {
                Ringtone r = RingtoneManager.getRingtone(ctx, uri);
                if (r != null) name = r.getTitle(ctx);
            } catch (RuntimeException ignored) {
                // keep the generic name
            }
            ret.put("uri", uri.toString());
            ret.put("name", name);
        }
        return ret;
    }

    /** Rings now with the saved tone (HIS-50: "the user can run a test alarm"). */
    @PluginMethod
    public void testAlarm(PluginCall call) {
        Context ctx = getContext();
        long today = Scheduler.today();
        Alarms.show(ctx, today, 0, false, true);
        Intent i = new Intent(ctx, AlarmActivity.class)
            .putExtra(Scheduler.EXTRA_DAY, today)
            .putExtra(Scheduler.EXTRA_INDEX, 0)
            .putExtra(Scheduler.EXTRA_TEST, true)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(i);
        call.resolve();
    }

    /** {notifications, exactAlarm, fullScreen, battery, dnd}: true = allowed. */
    @PluginMethod
    public void permissionStatus(PluginCall call) {
        Context ctx = getContext();
        JSObject ret = new JSObject();
        ret.put("notifications", NotificationManagerCompat.from(ctx).areNotificationsEnabled());
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        ret.put("exactAlarm", am == null || Scheduler.canExact(am));
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        ret.put("fullScreen", Build.VERSION.SDK_INT < 34 || nm == null || nm.canUseFullScreenIntent());
        boolean battery = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
            battery = pm == null || pm.isIgnoringBatteryOptimizations(ctx.getPackageName());
        }
        ret.put("battery", battery);
        ret.put("dnd", Build.VERSION.SDK_INT < Build.VERSION_CODES.M || nm == null
            || nm.isNotificationPolicyAccessGranted());
        call.resolve(ret);
    }

    /** {kind: notifications|exactAlarm|fullScreen|battery|dnd}: opens the matching setting. */
    @PluginMethod
    public void openSetting(PluginCall call) {
        Context ctx = getContext();
        String kind = call.getString("kind", "");
        Uri pkg = Uri.parse("package:" + ctx.getPackageName());
        Intent i = null;
        switch (kind) {
            case "notifications":
                if (Build.VERSION.SDK_INT >= 33
                    && ContextCompat.checkSelfPermission(ctx, NOTIF_PERM) != PackageManager.PERMISSION_GRANTED
                    && !askedNotifications(ctx)) {
                    ActivityCompat.requestPermissions(getActivity(), new String[] {NOTIF_PERM}, 7301);
                    call.resolve();
                    return;
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                        .putExtra(Settings.EXTRA_APP_PACKAGE, ctx.getPackageName());
                }
                break;
            case "exactAlarm":
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, pkg);
                }
                break;
            case "fullScreen":
                if (Build.VERSION.SDK_INT >= 34) {
                    i = new Intent("android.settings.MANAGE_APP_USE_FULL_SCREEN_INTENT", pkg);
                }
                break;
            case "battery":
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, pkg);
                }
                break;
            case "dnd":
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    i = new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS);
                }
                break;
            default:
                break;
        }
        if (i == null) i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            ctx.startActivity(i);
        } catch (ActivityNotFoundException e) {
            ctx.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }
        call.resolve();
    }

    /** Android shows the notification prompt only a couple of times: ask once, then open settings. */
    private static boolean askedNotifications(Context ctx) {
        SharedPreferences p = ctx.getSharedPreferences("hisab_alarm_perm", Context.MODE_PRIVATE);
        boolean asked = p.getBoolean("notif", false);
        if (!asked) p.edit().putBoolean("notif", true).apply();
        return asked;
    }
}
