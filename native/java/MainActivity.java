package it.evoluzioneelettrica.agenda;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SvegliaPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
