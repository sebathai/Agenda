package it.evoluzioneelettrica.agenda;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        if (!AlarmScheduler.ACTION_RING.equals(i.getAction())) return;
        Ringer.ring(c, i.getIntExtra("id", 1), i.getStringExtra("title"), i.getStringExtra("body"));
    }
}
