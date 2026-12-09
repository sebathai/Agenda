package it.evoluzioneelettrica.agenda;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;

final class AlarmStore {
    private static SharedPreferences p(Context c) { return c.getSharedPreferences("sveglie", Context.MODE_PRIVATE); }

    static void save(Context c, JSONArray a) { p(c).edit().putString("alarms", a.toString()).apply(); }

    static JSONArray load(Context c) {
        try { return new JSONArray(p(c).getString("alarms", "[]")); } catch (Exception e) { return new JSONArray(); }
    }

    static void setOptions(Context c, int snooze, boolean vibra) { p(c).edit().putInt("snooze", snooze).putBoolean("vibra", vibra).apply(); }
    static void setVibra(Context c, boolean vibra) { p(c).edit().putBoolean("vibra", vibra).apply(); }
    static int snooze(Context c) { return p(c).getInt("snooze", 10); }
    static boolean vibra(Context c) { return p(c).getBoolean("vibra", false); }
}
