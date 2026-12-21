package it.evoluzioneelettrica.agenda;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        if (AlarmScheduler.ACTION_RING.equals(a)) {
            int id = i.getIntExtra("id", 1);
            Ringer.ring(c, id, i.getStringExtra("title"), i.getStringExtra("body"));
            AlarmStore.removeSnoozed(c, id);
            AlarmScheduler.refresh(c);
        } else if (AlarmScheduler.ACTION_REFRESH.equals(a)) {
            AlarmScheduler.refresh(c);
        }
    }
}
