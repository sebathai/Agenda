package it.evoluzioneelettrica.agenda;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class ActionReceiver extends BroadcastReceiver {
    static final String DISMISS = "it.evoluzioneelettrica.agenda.OK";
    static final String SNOOZE = "it.evoluzioneelettrica.agenda.POSTICIPA";

    @Override
    public void onReceive(Context c, Intent i) {
        handle(c, i.getAction(), i.getIntExtra("id", 1), i.getStringExtra("title"), i.getStringExtra("body"));
    }

    static void handle(Context c, String action, int id, String title, String body) {
        Ringer.stop(c, id);
        if (SNOOZE.equals(action)) {
            long at = System.currentTimeMillis() + AlarmStore.snooze(c) * 60000L;
            AlarmStore.addSnoozed(c, id, at, title == null ? "Agenda" : title, body == null ? "" : body);
            AlarmScheduler.refresh(c);
        }
    }
}
