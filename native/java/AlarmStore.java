package it.evoluzioneelettrica.agenda;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.Collection;
import java.util.HashSet;
import java.util.Set;

final class AlarmStore {
    private static SharedPreferences p(Context c) { return c.getSharedPreferences("sveglie", Context.MODE_PRIVATE); }

    private static JSONArray array(Context c, String key) {
        try { return new JSONArray(p(c).getString(key, "[]")); } catch (JSONException e) { return new JSONArray(); }
    }

    /** Appuntamenti e regola del promemoria (null = spento), come li manda l'agenda. */
    static void save(Context c, JSONArray alarms, JSONObject reminder) {
        p(c).edit().putString("alarms", alarms.toString())
                .putString("reminder", reminder == null ? null : reminder.toString()).apply();
    }

    static JSONArray load(Context c) { return array(c, "alarms"); }

    static JSONObject reminder(Context c) {
        String s = p(c).getString("reminder", null);
        try { return s == null ? null : new JSONObject(s); } catch (JSONException e) { return null; }
    }

    /** Sveglie già consegnate ad Android. Le versioni vecchie salvavano solo l'elenco "alarms". */
    static Set<Integer> armed(Context c) {
        boolean old = !p(c).contains("armed");
        JSONArray a = array(c, old ? "alarms" : "armed");
        Set<Integer> ids = new HashSet<>();
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            ids.add(o != null ? o.optInt("id") : a.optInt(i));
        }
        return ids;
    }

    static void setArmed(Context c, Collection<Integer> ids) {
        p(c).edit().putString("armed", new JSONArray(ids).toString()).apply();
    }

    static JSONArray snoozed(Context c) { return array(c, "snoozed"); }

    static synchronized void addSnoozed(Context c, int id, long at, String title, String body) {
        JSONArray a = without(snoozed(c), id);
        try {
            a.put(new JSONObject().put("id", id).put("at", at).put("title", title).put("body", body));
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
        p(c).edit().putString("snoozed", a.toString()).apply();
    }

    static synchronized void removeSnoozed(Context c, int id) {
        p(c).edit().putString("snoozed", without(snoozed(c), id).toString()).apply();
    }

    private static JSONArray without(JSONArray a, int id) {
        JSONArray out = new JSONArray();
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && o.optInt("id") != id) out.put(o);
        }
        return out;
    }

    static void setOptions(Context c, int snooze, boolean vibra) { p(c).edit().putInt("snooze", snooze).putBoolean("vibra", vibra).apply(); }
    static void setVibra(Context c, boolean vibra) { p(c).edit().putBoolean("vibra", vibra).apply(); }
    static int snooze(Context c) { return p(c).getInt("snooze", 10); }
    static boolean vibra(Context c) { return p(c).getBoolean("vibra", false); }
}
