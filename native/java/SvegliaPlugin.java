package it.evoluzioneelettrica.agenda;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "Sveglia")
public class SvegliaPlugin extends Plugin {

    @PluginMethod
    public void schedule(PluginCall call) {
        Context ctx = getContext();
        try {
            JSArray arr = call.getArray("alarms", new JSArray());
            AlarmStore.setOptions(ctx, call.getInt("snooze", 10), call.getBoolean("vibra", false));
            AlarmScheduler.cancelAll(ctx);
            JSONArray keep = new JSONArray();
            for (int i = 0; i < arr.length(); i++) {
                JSONObject a = arr.getJSONObject(i);
                AlarmScheduler.set(ctx, a.getInt("id"), a.getLong("at"), a.optString("title", "Agenda"), a.optString("body", ""));
                keep.put(a);
            }
            AlarmStore.save(ctx, keep);
            call.resolve();
        } catch (Exception e) {
            call.reject("Errore sveglie: " + e.getMessage());
        }
    }

    @PluginMethod
    public void test(PluginCall call) {
        Context ctx = getContext();
        int secs = call.getInt("seconds", 10);
        AlarmStore.setVibra(ctx, call.getBoolean("vibra", false));
        AlarmScheduler.set(ctx, 999999, System.currentTimeMillis() + secs * 1000L, "Sveglia di prova", "Se la senti, è tutto a posto");
        call.resolve();
    }

    @PluginMethod
    public void status(PluginCall call) {
        Context ctx = getContext();
        JSObject r = new JSObject();
        r.put("notifications", NotificationManagerCompat.from(ctx).areNotificationsEnabled());
        boolean exact = true;
        if (Build.VERSION.SDK_INT >= 31) {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            exact = am.canScheduleExactAlarms();
        }
        r.put("exact", exact);
        boolean full = true;
        if (Build.VERSION.SDK_INT >= 34) {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            full = nm.canUseFullScreenIntent();
        }
        r.put("fullScreen", full);
        PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
        r.put("battery", pm.isIgnoringBatteryOptimizations(ctx.getPackageName()));
        call.resolve(r);
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        Context ctx = getContext();
        String which = call.getString("which", "app");
        Uri pkg = Uri.parse("package:" + ctx.getPackageName());
        Intent i;
        try {
            switch (which) {
                case "notifications":
                    if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                        ActivityCompat.requestPermissions(getActivity(), new String[]{Manifest.permission.POST_NOTIFICATIONS}, 4711);
                        call.resolve();
                        return;
                    }
                    i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                    i.putExtra(Settings.EXTRA_APP_PACKAGE, ctx.getPackageName());
                    break;
                case "exact":
                    i = Build.VERSION.SDK_INT >= 31 ? new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, pkg) : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg);
                    break;
                case "fullscreen":
                    i = Build.VERSION.SDK_INT >= 34 ? new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, pkg) : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg);
                    break;
                case "battery":
                    i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, pkg);
                    break;
                default:
                    i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg);
            }
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(i);
        } catch (Exception e) {
            Intent f = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg);
            f.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(f);
        }
        call.resolve();
    }
}
