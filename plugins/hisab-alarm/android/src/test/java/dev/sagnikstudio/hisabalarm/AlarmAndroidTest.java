package dev.sagnikstudio.hisabalarm;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.app.Activity;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Looper;
import android.provider.Settings;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.TextView;
import androidx.test.core.app.ApplicationProvider;
import com.getcapacitor.JSObject;
import java.io.File;
import java.io.FileOutputStream;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.TimeZone;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowAlarmManager;

/**
 * Sprint 6 checklist rows that need Android itself (HIS-50, 53, 56, 59, 60): the notification
 * that rings, the full-screen page and its buttons, re-arming after restart / time change, and
 * the tone. Runs on Robolectric (Android framework on the JVM) in CI.
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34)
public class AlarmAndroidTest {

    Context ctx;
    NotificationManager nm;
    AlarmManager am;
    TimeZone tz0;

    @Before
    public void setUp() {
        tz0 = TimeZone.getDefault();
        ctx = ApplicationProvider.getApplicationContext();
        nm = ctx.getSystemService(NotificationManager.class);
        am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        ShadowAlarmManager.setCanScheduleExactAlarms(true);
    }

    @After
    public void tearDown() { TimeZone.setDefault(tz0); }

    // ── helpers ──────────────────────────────────────────────────────────────

    Store store(int start) {
        Store st = Store.load(ctx);
        st.cfg.start = start;
        st.cfg.gap = 15;
        st.cfg.count = 10;
        st.cfg.sinceMs = System.currentTimeMillis() - 3 * 86_400_000L;
        st.save(Scheduler.today());
        return st;
    }

    Notification posted() {
        Notification n = shadowOf(nm).getNotification(Alarms.NOTIF_ID);
        assertNotNull("no reminder notification", n);
        return n;
    }

    NotificationChannel channelOf(Notification n) { return nm.getNotificationChannel(n.getChannelId()); }

    static List<String> buttons(View v, List<String> out) {
        if (v instanceof Button) out.add(((Button) v).getText().toString());
        if (v instanceof ViewGroup) {
            ViewGroup g = (ViewGroup) v;
            for (int i = 0; i < g.getChildCount(); i++) buttons(g.getChildAt(i), out);
        }
        return out;
    }

    static String texts(View v) {
        StringBuilder sb = new StringBuilder();
        if (v instanceof TextView && !(v instanceof Button)) sb.append(((TextView) v).getText()).append('|');
        if (v instanceof ViewGroup) {
            ViewGroup g = (ViewGroup) v;
            for (int i = 0; i < g.getChildCount(); i++) sb.append(texts(g.getChildAt(i)));
        }
        return sb.toString();
    }

    static Button button(View v, String label) {
        if (v instanceof Button && ((Button) v).getText().toString().equals(label)) return (Button) v;
        if (v instanceof ViewGroup) {
            ViewGroup g = (ViewGroup) v;
            for (int i = 0; i < g.getChildCount(); i++) {
                Button b = button(g.getChildAt(i), label);
                if (b != null) return b;
            }
        }
        return null;
    }

    ActivityController<AlarmActivity> page(long day, int index, boolean test) {
        Intent i = new Intent(ctx, AlarmActivity.class)
            .putExtra(Scheduler.EXTRA_DAY, day).putExtra(Scheduler.EXTRA_INDEX, index)
            .putExtra(Scheduler.EXTRA_TEST, test);
        return Robolectric.buildActivity(AlarmActivity.class, i).setup();
    }

    long nextAlarmAt() {
        ShadowAlarmManager.ScheduledAlarm a = shadowOf(am).peekNextScheduledAlarm();
        assertNotNull("no alarm armed", a);
        return a.getTriggerAtMs();
    }

    int localMinute(long ms) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(ms);
        return c.get(Calendar.HOUR_OF_DAY) * 60 + c.get(Calendar.MINUTE);
    }

    // ── HIS-50: it rings ─────────────────────────────────────────────────────

    @Test
    public void testAlarmRingsLoudOnTheAlarmStreamUntilActedOn_HIS50_1() {
        Alarms.show(ctx, Scheduler.today(), 0, false, true);
        Notification n = posted();
        assertEquals("Test alarm", n.extras.getString(Notification.EXTRA_TITLE));
        assertTrue("keeps ringing", (n.flags & Notification.FLAG_INSISTENT) != 0);
        assertEquals(Notification.CATEGORY_ALARM, n.category);
        NotificationChannel ch = channelOf(n);
        assertEquals(NotificationManager.IMPORTANCE_HIGH, ch.getImportance());
        assertEquals(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM), ch.getSound());
        assertEquals(AudioAttributes.USAGE_ALARM, ch.getAudioAttributes().getUsage());
    }

    @Test
    public void reminderOpensThePageOverTheLockScreenAndTurnsTheScreenOn_HIS50_2() {
        long d = Scheduler.today();
        Alarms.show(ctx, d, 0, false, false);
        Notification n = posted();
        assertNotNull("full-screen intent", n.fullScreenIntent);
        Intent target = shadowOf(n.fullScreenIntent).getSavedIntent();
        assertEquals(AlarmActivity.class.getName(), target.getComponent().getClassName());
        AlarmActivity a = page(d, 0, false).get();
        assertTrue(shadowOf(a).getShowWhenLocked());
        assertTrue(shadowOf(a).getTurnScreenOn());
    }

    @Test
    public void stopsByItselfAfterOneMinute_HIS50_3() {
        long d = Scheduler.today();
        Alarms.show(ctx, d, 0, false, false);
        assertEquals(Schedule.RING_MS, posted().getTimeoutAfter());
        AlarmActivity a = page(d, 0, false).get();
        assertFalse(a.isFinishing());
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(Schedule.RING_MS - 1000));
        assertFalse(a.isFinishing());
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(1500));
        assertTrue("page closes after 1 minute", a.isFinishing());
    }

    @Test
    public void appOpenGetsAHeadsUpBannerThatRings_HIS50_4() {
        Alarms.show(ctx, Scheduler.today(), 0, false, false);
        Notification n = posted();
        assertEquals(Notification.PRIORITY_MAX, n.priority);
        assertEquals(NotificationManager.IMPORTANCE_HIGH, channelOf(n).getImportance());
        assertNotNull(channelOf(n).getSound());
    }

    @Test
    public void onlyTheLastThreeVibrate_HIS50_5() {
        store(21 * 60);
        StringBuilder got = new StringBuilder();
        for (int i = 0; i < 10; i++) {
            Alarms.show(ctx, Scheduler.today(), i, false, false);
            got.append(channelOf(posted()).shouldVibrate() ? 'v' : '-');
        }
        assertEquals("-------vvv", got.toString());
    }

    @Test
    public void asksToRingThroughDoNotDisturb_HIS50_6() {
        Alarms.show(ctx, Scheduler.today(), 0, false, false);
        assertTrue(channelOf(posted()).canBypassDnd());
    }

    // ── HIS-53: buttons ──────────────────────────────────────────────────────

    @Test
    public void pageShowsTheFiveButtonsWhenTheDayHasNoEntries_HIS53_1() {
        store(21 * 60);
        AlarmActivity a = page(Scheduler.today(), 0, false).get();
        List<String> b = buttons(a.getWindow().getDecorView(), new ArrayList<>());
        assertEquals(List.of("Add expense", "Add income", "No transactions today", "Done for today", "Snooze 15 minutes"), b);
    }

    @Test
    public void withEntriesOnlyDoneIsShown_HIS53_4() {
        Store st = store(21 * 60);
        st.sumDate = Schedule.dateStr(Scheduler.today());
        st.sumCount = 2;
        st.save(Scheduler.today());
        AlarmActivity a = page(Scheduler.today(), 0, false).get();
        List<String> b = buttons(a.getWindow().getDecorView(), new ArrayList<>());
        assertFalse(b.contains("No transactions today"));
        assertTrue(b.contains("Done for today"));
    }

    @Test
    public void addExpenseOnThePageOpensTheAppAndStopsTheSound_HIS53_2() {
        long d = Scheduler.today();
        store(21 * 60);
        Alarms.show(ctx, d, 0, false, false);
        AlarmActivity a = page(d, 0, false).get();
        button(a.getWindow().getDecorView(), "Add expense").performClick();
        assertNull("sound stopped", shadowOf(nm).getNotification(Alarms.NOTIF_ID));
        assertEquals("add-expense", Store.load(ctx).pendingAction);
        assertTrue(a.isFinishing());
    }

    @Test
    public void notificationButtonsWorkWithoutOpeningThePage_HIS53_5() {
        long d = Scheduler.today();
        store(21 * 60);
        Alarms.show(ctx, d, 3, false, false);
        Notification n = posted();
        List<String> titles = new ArrayList<>();
        for (Notification.Action x : n.actions) titles.add(x.title.toString());
        assertEquals(List.of("Done for today", "Snooze 15 min", "Add expense"), titles);
        // Snooze from the banner: a broadcast, no screen
        Intent snooze = shadowOf(n.actions[1].actionIntent).getSavedIntent();
        assertTrue(shadowOf(n.actions[1].actionIntent).isBroadcastIntent());
        new ActionReceiver().onReceive(ctx, snooze);
        assertEquals(15, Schedule.get(Store.load(ctx).days, d).shift);
        assertNull(shadowOf(nm).getNotification(Alarms.NOTIF_ID));
        // Done from the banner
        Alarms.show(ctx, d, 4, false, false);
        Intent done = shadowOf(posted().actions[0].actionIntent).getSavedIntent();
        new ActionReceiver().onReceive(ctx, done);
        assertTrue(Schedule.get(Store.load(ctx).days, d).confirmed());
        // Add expense from the banner goes through the page (Android 12+ rule) and opens the app
        Alarms.show(ctx, d, 5, false, false);
        PendingIntent add = posted().actions[2].actionIntent;
        assertTrue(shadowOf(add).isActivityIntent());
        assertEquals("add-expense", shadowOf(add).getSavedIntent().getStringExtra(Alarms.EXTRA_ACTION));
    }

    @Test
    public void doneOnThePageEndsTheDay_HIS54_2() {
        long d = Scheduler.today();
        Store st = store(21 * 60);
        st.cfg.sinceMs = System.currentTimeMillis();   // no earlier Pending day with a morning reminder
        st.save(d);
        AlarmActivity a = page(d, 2, false).get();
        button(a.getWindow().getDecorView(), "Done for today").performClick();
        assertTrue(Schedule.get(Store.load(ctx).days, d).confirmed());
        // the next reminder armed is not today's evening any more
        ShadowAlarmManager.ScheduledAlarm next = shadowOf(am).peekNextScheduledAlarm();
        if (next != null) assertTrue(Scheduler.LOCAL.dayOf(next.getTriggerAtMs()) > d);
    }

    // ── HIS-56: text ─────────────────────────────────────────────────────────

    @Test
    public void reminderSaysNOfTenWithTodaysVisibleTotals_HIS56_1() {
        long d = Scheduler.today();
        Store st = store(21 * 60);
        st.sumDate = Schedule.dateStr(d);
        st.sumCount = 2;
        st.sumExpense = 25_000;
        st.sumIncome = 100_000;
        st.save(d);
        Alarms.show(ctx, d, 3, false, false);
        Notification n = posted();
        assertEquals("Day-end reminder 4 of 10", n.extras.getString(Notification.EXTRA_TITLE));
        assertEquals("2 entries · Spent ₹250 · Income ₹1,000", n.extras.getCharSequence(Notification.EXTRA_TEXT).toString());
        AlarmActivity a = page(d, 3, false).get();
        String t = texts(a.getWindow().getDecorView());
        assertTrue(t, t.contains("Day-end reminder 4 of 10"));
        assertTrue(t, t.contains("2 entries · Spent ₹250 · Income ₹1,000"));
    }

    // ── HIS-59: restart, time change, update ─────────────────────────────────

    int futureStart() {
        int now = localMinute(System.currentTimeMillis());
        return now < 20 * 60 ? now + 60 : 6 * 60;   // keep the run inside one day
    }

    @Test
    public void phoneRestartArmsTheNextReminder_HIS59_1() {
        int start = futureStart();
        store(start);
        assertNull(shadowOf(am).peekNextScheduledAlarm());
        new BootReceiver().onReceive(ctx, new Intent(Intent.ACTION_BOOT_COMPLETED));
        long at = nextAlarmAt();
        assertTrue(at > System.currentTimeMillis());
        assertEquals(start, localMinute(at));
    }

    @Test
    public void clockChangeRearms_HIS59_2() {
        store(futureStart());
        Scheduler.reschedule(ctx);
        long before = nextAlarmAt();
        new BootReceiver().onReceive(ctx, new Intent(Intent.ACTION_TIME_CHANGED));
        assertEquals(before, nextAlarmAt());
        assertEquals(localMinute(before), localMinute(nextAlarmAt()));
    }

    @Test
    public void timeZoneChangeKeepsTheLocalClockTime_HIS59_3() {
        TimeZone.setDefault(TimeZone.getTimeZone("Asia/Kolkata"));
        int start = futureStart();
        store(start);
        Scheduler.reschedule(ctx);
        assertEquals(start, localMinute(nextAlarmAt()));
        TimeZone.setDefault(TimeZone.getTimeZone("Asia/Dubai"));
        new BootReceiver().onReceive(ctx, new Intent(Intent.ACTION_TIMEZONE_CHANGED));
        long at = nextAlarmAt();
        if (at > System.currentTimeMillis()) assertTrue(localMinute(at) >= start);
        TimeZone.setDefault(TimeZone.getTimeZone("Asia/Kolkata"));
        new BootReceiver().onReceive(ctx, new Intent(Intent.ACTION_TIMEZONE_CHANGED));
        assertEquals(start, localMinute(nextAlarmAt()));
    }

    @Test
    public void appUpdateKeepsTheSchedule_HIS59_4() {
        int start = futureStart();
        store(start);
        new BootReceiver().onReceive(ctx, new Intent(Intent.ACTION_MY_PACKAGE_REPLACED));
        assertEquals(start, localMinute(nextAlarmAt()));
    }

    // ── HIS-60: tone ─────────────────────────────────────────────────────────

    @Test
    public void chooseToneOpensThePhonesAlarmToneList_HIS60_1() {
        Intent i = HisabAlarmPlugin.pickerIntent(Store.load(ctx));
        assertEquals(RingtoneManager.ACTION_RINGTONE_PICKER, i.getAction());
        assertEquals(RingtoneManager.TYPE_ALARM, i.getIntExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, -1));
        assertTrue(i.getBooleanExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, false));
        assertFalse(i.getBooleanExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, true));
    }

    @Test
    public void aChosenToneIsUsedByTheTestAndRealAlarm_HIS60_2() throws Exception {
        Robolectric.buildContentProvider(ToneProvider.class).create("test.tones");
        Uri tone = Uri.parse("content://test.tones/bell.ogg");
        JSObject r = HisabAlarmPlugin.toneChoice(ctx, Activity.RESULT_OK,
            new Intent().putExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI, tone));
        assertEquals(tone.toString(), r.getString("uri"));
        Store st = store(21 * 60);
        st.toneUri = r.getString("uri");
        st.toneName = r.getString("name");
        st.save(Scheduler.today());
        Alarms.show(ctx, Scheduler.today(), 0, false, true);
        assertEquals(tone, channelOf(posted()).getSound());
        Alarms.show(ctx, Scheduler.today(), 1, false, false);
        assertEquals(tone, channelOf(posted()).getSound());
    }

    @Test
    public void defaultMeansThePhonesDefaultAlarm_HIS60_3() {
        JSObject r = HisabAlarmPlugin.toneChoice(ctx, Activity.RESULT_OK,
            new Intent().putExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI, Settings.System.DEFAULT_ALARM_ALERT_URI));
        assertEquals("", r.getString("uri"));
        assertEquals("Default alarm", r.getString("name"));
        Store st = store(21 * 60);
        st.toneUri = "";
        st.save(Scheduler.today());
        Alarms.show(ctx, Scheduler.today(), 0, false, false);
        assertEquals(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM), channelOf(posted()).getSound());
        JSObject c = HisabAlarmPlugin.toneChoice(ctx, Activity.RESULT_CANCELED, null);
        assertTrue(c.getBool("cancelled"));
    }

    /** A tone on the phone that the app may open (like a picked alarm tone). */
    public static class ToneProvider extends android.content.ContentProvider {
        @Override public boolean onCreate() { return true; }
        @Override public android.os.ParcelFileDescriptor openFile(Uri uri, String mode) throws java.io.FileNotFoundException {
            try {
                File f = File.createTempFile("tone", ".ogg");
                try (FileOutputStream o = new FileOutputStream(f)) { o.write(new byte[] {1, 2, 3}); }
                return android.os.ParcelFileDescriptor.open(f, android.os.ParcelFileDescriptor.MODE_READ_ONLY);
            } catch (java.io.IOException e) { throw new java.io.FileNotFoundException(e.getMessage()); }
        }
        @Override public android.database.Cursor query(Uri u, String[] p, String s, String[] a, String o) { return null; }
        @Override public String getType(Uri u) { return "audio/ogg"; }
        @Override public Uri insert(Uri u, android.content.ContentValues v) { return null; }
        @Override public int delete(Uri u, String s, String[] a) { return 0; }
        @Override public int update(Uri u, android.content.ContentValues v, String s, String[] a) { return 0; }
    }
}
