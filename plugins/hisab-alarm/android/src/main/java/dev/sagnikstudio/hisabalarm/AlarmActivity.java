package dev.sagnikstudio.hisabalarm;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/**
 * Full-screen reminder page over the lock screen (HIS-50) with the five buttons (HIS-53):
 * Add expense, Add income, No transactions today, Done for today, Snooze 15 minutes.
 * Decision 06 Dec 2026: when the day already has entries, "No transactions today" acts as
 * "Done for today", so only Done is shown. Closes itself after 1 minute.
 */
public class AlarmActivity extends Activity {

    private static final int GREEN = 0xFF08765D;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable timeout = this::finish;

    private long day;
    private int index;
    private boolean morning;
    private boolean test;
    /** Plays the tone here when the notification cannot (see Alarms.notificationRings). */
    private MediaPlayer player;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        open(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        open(intent);
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacks(timeout);
        stopTone();
        super.onDestroy();
    }

    private void open(Intent i) {
        day = i.getLongExtra(Scheduler.EXTRA_DAY, Scheduler.today());
        index = i.getIntExtra(Scheduler.EXTRA_INDEX, 0);
        morning = i.getBooleanExtra(Scheduler.EXTRA_MORNING, false);
        test = i.getBooleanExtra(Scheduler.EXTRA_TEST, false);
        String action = i.getStringExtra(Alarms.EXTRA_ACTION);
        if (action != null) {                       // a notification button that opens the app
            Alarms.handle(this, action, day, index, morning, test);
            finish();
            return;
        }
        render();
        Store st = Store.load(this);
        if (!Alarms.notificationRings(this, Alarms.vibrates(st, index, morning, test))) startTone(Alarms.toneUri(st));
        handler.removeCallbacks(timeout);
        handler.postDelayed(timeout, Schedule.RING_MS);
    }

    private void startTone(Uri uri) {
        if (player != null) return;
        Uri[] tries = { uri, RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
            RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE) };
        for (Uri u : tries) {
            if (u == null) continue;
            MediaPlayer mp = new MediaPlayer();
            try {
                mp.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build());
                mp.setDataSource(this, u);
                mp.setLooping(true);
                mp.prepare();
                mp.start();
                player = mp;
                return;
            } catch (Exception e) {
                mp.release();                       // this tone cannot be played: try the next
            }
        }
    }

    private void stopTone() {
        if (player == null) return;
        try { player.stop(); } catch (IllegalStateException ignored) { /* not started */ }
        player.release();
        player = null;
    }

    private int dp(int v) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics());
    }

    private TextView text(String s, int sp, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextColor(Color.WHITE);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setGravity(Gravity.CENTER);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setPadding(0, dp(6), 0, dp(6));
        return t;
    }

    private Button button(String label, String action, boolean primary) {
        Button btn = new Button(this);
        btn.setText(label);
        btn.setAllCaps(false);
        btn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        btn.setTextColor(primary ? GREEN : Color.WHITE);
        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(dp(14));
        bg.setColor(primary ? Color.WHITE : 0x33FFFFFF);
        btn.setBackground(bg);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, dp(54));
        lp.topMargin = dp(10);
        btn.setLayoutParams(lp);
        btn.setOnClickListener((View v) -> {
            Alarms.handle(this, action, day, index, morning, test);
            finish();
        });
        return btn;
    }

    private void render() {
        Store st = Store.load(this);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setGravity(Gravity.CENTER_HORIZONTAL);
        col.setPadding(dp(24), dp(48), dp(24), dp(32));

        col.addView(text("HisabDoot", 16, false));
        col.addView(text(Alarms.title(st, day, index, morning, test), 28, true));
        if (!morning) col.addView(text(Schedule.dateStr(day), 15, false));
        col.addView(text(Alarms.summary(st, day, morning), 17, false));

        boolean hasEntries = !morning && st.entriesOn(Schedule.dateStr(day)) > 0;
        col.addView(button("Add expense", Alarms.A_ADD_EXPENSE, true));
        col.addView(button("Add income", Alarms.A_ADD_INCOME, true));
        if (!hasEntries) {
            col.addView(button(morning ? "No transactions that day" : "No transactions today",
                Alarms.A_NONE, false));
        }
        col.addView(button(morning ? "Entries are complete" : "Done for today", Alarms.A_DONE, false));
        col.addView(button("Snooze 15 minutes", Alarms.A_SNOOZE, false));
        if (test) col.addView(button("Close", Alarms.A_DISMISS, false));

        ScrollView sv = new ScrollView(this);
        sv.setFillViewport(true);
        sv.setBackgroundColor(GREEN);
        sv.addView(col);
        setContentView(sv);
    }
}
