package dev.sagnikstudio.hisabalarm;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;
import org.json.JSONException;
import org.json.JSONObject;

/** Reminder settings, per-day state and today's visible totals, kept on the phone. */
final class Store {

    private static final String PREFS = "hisab_alarm";
    private static final int KEEP_DAYS = 45;

    final Schedule.Config cfg = new Schedule.Config();
    final Map<Long, Schedule.DayState> days = new HashMap<>();
    String toneUri = "";
    String toneName = "Default alarm";
    /** Visible entries of one day (never hidden ones: the app sends visible figures only). */
    String sumDate = "";
    int sumCount = 0;
    long sumIncome = 0;
    long sumExpense = 0;
    /** An alarm button that needs the app (add-expense / add-income), taken by the app once. */
    String pendingAction = "";
    String pendingActionDate = "";

    private final SharedPreferences sp;

    private Store(Context ctx) {
        sp = ctx.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static synchronized Store load(Context ctx) {
        Store s = new Store(ctx);
        SharedPreferences p = s.sp;
        s.cfg.count = p.getInt("count", Schedule.MIN_COUNT);
        s.cfg.start = p.getInt("start", 21 * 60);
        s.cfg.gap = p.getInt("gap", 15);
        s.cfg.morning = p.getInt("morning", 9 * 60);
        s.cfg.sinceMs = p.getLong("since", 0);
        s.toneUri = p.getString("toneUri", "");
        s.toneName = p.getString("toneName", "Default alarm");
        s.sumDate = p.getString("sumDate", "");
        s.sumCount = p.getInt("sumCount", 0);
        s.sumIncome = p.getLong("sumIncome", 0);
        s.sumExpense = p.getLong("sumExpense", 0);
        s.pendingAction = p.getString("action", "");
        s.pendingActionDate = p.getString("actionDate", "");
        try {
            JSONObject o = new JSONObject(p.getString("days", "{}"));
            Iterator<String> it = o.keys();
            while (it.hasNext()) {
                String k = it.next();
                JSONObject d = o.getJSONObject(k);
                Schedule.DayState st = new Schedule.DayState();
                st.state = d.optString("st", "");
                st.shift = d.optInt("sh", 0);
                st.lastFired = d.optInt("lf", -1);
                st.morningDone = d.optBoolean("md", false);
                st.morningShift = d.optInt("ms", 0);
                s.days.put(Long.parseLong(k), st);
            }
        } catch (JSONException | NumberFormatException e) {
            s.days.clear();
        }
        return s;
    }

    synchronized void save(long today) {
        JSONObject o = new JSONObject();
        try {
            for (Map.Entry<Long, Schedule.DayState> e : days.entrySet()) {
                if (e.getKey() < today - KEEP_DAYS) continue;
                Schedule.DayState d = e.getValue();
                JSONObject j = new JSONObject();
                j.put("st", d.state);
                j.put("sh", d.shift);
                j.put("lf", d.lastFired);
                j.put("md", d.morningDone);
                j.put("ms", d.morningShift);
                o.put(Long.toString(e.getKey()), j);
            }
        } catch (JSONException ignored) {
            // values are plain numbers and strings
        }
        sp.edit()
            .putInt("count", cfg.count)
            .putInt("start", cfg.start)
            .putInt("gap", cfg.gap)
            .putInt("morning", cfg.morning)
            .putLong("since", cfg.sinceMs)
            .putString("toneUri", toneUri)
            .putString("toneName", toneName)
            .putString("sumDate", sumDate)
            .putInt("sumCount", sumCount)
            .putLong("sumIncome", sumIncome)
            .putLong("sumExpense", sumExpense)
            .putString("action", pendingAction)
            .putString("actionDate", pendingActionDate)
            .putString("days", o.toString())
            .commit();
    }

    /** Visible entry count for `date`, or 0 when the app has not sent that day's totals. */
    int entriesOn(String date) {
        return date.equals(sumDate) ? sumCount : 0;
    }
}
