package it.evoluzioneelettrica.agenda;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

final class AlarmScheduler {
    static final String ACTION_RING = "it.evoluzioneelettrica.agenda.SVEGLIA";
    static final String ACTION_REFRESH = "it.evoluzioneelettrica.agenda.RIPROGRAMMA";

    private static final int REMINDER_DAYS = 21;
    // Android accetta al massimo 500 sveglie per app: le altre entrano con i controlli successivi
    private static final int MAX_ALARMS = 400;

    private static PendingIntent ringIntent(Context c, int id, String title, String body, int flags) {
        Intent i = new Intent(c, AlarmReceiver.class);
        i.setAction(ACTION_RING);
        i.putExtra("id", id);
        i.putExtra("title", title);
        i.putExtra("body", body);
        return PendingIntent.getBroadcast(c, id, i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    static void set(Context c, int id, long at, String title, String body) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = ringIntent(c, id, title, body, PendingIntent.FLAG_UPDATE_CURRENT);
        Intent open = new Intent(c, MainActivity.class);
        PendingIntent show = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        boolean exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
        if (exact) {
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, show), pi);
        } else {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        }
    }

    private static void cancel(Context c, int id) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = ringIntent(c, id, "", "", PendingIntent.FLAG_NO_CREATE);
        if (pi != null) { am.cancel(pi); pi.cancel(); }
    }

    /**
     * Riporta le sveglie del telefono in pari con quello che è salvato: appuntamenti,
     * sveglie posticipate e promemoria dei prossimi giorni. Non serve che l'app sia aperta.
     */
    static synchronized void refresh(Context c) {
        // Per prima cosa il prossimo controllo, così la catena non si interrompe mai
        scheduleNextRefresh(c);

        long now = System.currentTimeMillis();
        List<JSONObject> all = new ArrayList<>();
        Set<Integer> ids = new HashSet<>();
        addFuture(all, ids, AlarmStore.load(c), now);
        addFuture(all, ids, AlarmStore.snoozed(c), now);
        addFuture(all, ids, reminders(AlarmStore.reminder(c), now), now);
        Collections.sort(all, (a, b) -> Long.compare(a.optLong("at"), b.optLong("at")));
        if (all.size() > MAX_ALARMS) all = all.subList(0, MAX_ALARMS);

        Set<Integer> wanted = new HashSet<>();
        for (JSONObject o : all) wanted.add(o.optInt("id"));
        for (int id : AlarmStore.armed(c)) if (!wanted.contains(id)) cancel(c, id);
        AlarmStore.setArmed(c, wanted);
        for (JSONObject o : all) {
            set(c, o.optInt("id"), o.optLong("at"), o.optString("title", "Agenda"), o.optString("body", ""));
        }
    }

    private static void addFuture(List<JSONObject> out, Set<Integer> ids, JSONArray a, long now) {
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && o.optLong("at") > now && ids.add(o.optInt("id"))) out.add(o);
        }
    }

    private static JSONArray reminders(JSONObject rule, long now) {
        JSONArray out = new JSONArray();
        JSONArray times = rule == null ? null : rule.optJSONArray("times");
        JSONArray days = rule == null ? null : rule.optJSONArray("days");
        if (times == null || days == null) return out;
        Set<Integer> on = new HashSet<>();
        for (int i = 0; i < days.length(); i++) on.add(days.optInt(i, -1));
        for (int n = 0; n < REMINDER_DAYS; n++) {
            for (int i = 0; i < times.length(); i++) {
                JSONObject t = times.optJSONObject(i);
                if (t == null) continue;
                int h = t.optInt("h"), mi = t.optInt("mi");
                Calendar d = Calendar.getInstance();
                d.setTimeInMillis(now);
                d.set(Calendar.HOUR_OF_DAY, 12);
                d.add(Calendar.DAY_OF_MONTH, n);
                // nell'agenda domenica = 0, per Calendar domenica = 1
                if (!on.contains(d.get(Calendar.DAY_OF_WEEK) - 1)) continue;
                d.set(Calendar.HOUR_OF_DAY, h);
                d.set(Calendar.MINUTE, mi);
                d.set(Calendar.SECOND, 0);
                d.set(Calendar.MILLISECOND, 0);
                String key = String.format(Locale.ROOT, "d%04d-%02d-%02d%d:%d", d.get(Calendar.YEAR),
                        d.get(Calendar.MONTH) + 1, d.get(Calendar.DAY_OF_MONTH), h, mi);
                try {
                    out.put(new JSONObject().put("id", hashId(key)).put("at", d.getTimeInMillis())
                            .put("title", "Agenda").put("body", t.optString("body", "")));
                } catch (JSONException e) {
                    throw new IllegalStateException(e);
                }
            }
        }
        return out;
    }

    /** Stesso calcolo di hashId in src/main.js. */
    private static int hashId(String s) {
        int h = 7;
        for (int i = 0; i < s.length(); i++) h = h * 31 + s.charAt(i);
        return (int) (Math.abs((long) h) % 2000000000L) + 1;
    }

    private static void scheduleNextRefresh(Context c) {
        Calendar d = Calendar.getInstance();
        d.set(Calendar.HOUR_OF_DAY, 3);
        d.set(Calendar.MINUTE, 30);
        d.set(Calendar.SECOND, 0);
        d.set(Calendar.MILLISECOND, 0);
        if (d.getTimeInMillis() <= System.currentTimeMillis()) d.add(Calendar.DAY_OF_MONTH, 1);
        Intent i = new Intent(c, AlarmReceiver.class);
        i.setAction(ACTION_REFRESH);
        PendingIntent pi = PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, d.getTimeInMillis(), pi);
    }
}
