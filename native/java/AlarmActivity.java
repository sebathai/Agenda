package it.evoluzioneelettrica.agenda;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class AlarmActivity extends Activity {
    private int id;
    private String title, body;

    @Override
    protected void onCreate(Bundle s) {
        super.onCreate(s);
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
            KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
            if (km != null) km.requestDismissKeyguard(this, null);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON | WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        read(getIntent());
        build();
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        read(i);
        build();
    }

    private void read(Intent i) {
        id = i.getIntExtra("id", 1);
        title = i.getStringExtra("title");
        body = i.getStringExtra("body");
        if (title == null) title = "Agenda";
        if (body == null) body = "";
    }

    private int dp(float v) { return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()); }

    private Button button(String text, int bg, int fg) {
        Button b = new Button(this);
        b.setText(text);
        b.setAllCaps(false);
        b.setTextSize(20);
        b.setTextColor(fg);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        GradientDrawable d = new GradientDrawable();
        d.setColor(bg);
        d.setCornerRadius(dp(14));
        b.setBackground(d);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(64));
        lp.topMargin = dp(14);
        b.setLayoutParams(lp);
        return b;
    }

    private void build() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setPadding(dp(28), dp(40), dp(28), dp(40));
        root.setBackgroundColor(Color.parseColor("#C8BFB3"));

        TextView clock = new TextView(this);
        clock.setText(new SimpleDateFormat("HH:mm", Locale.ITALY).format(new Date()));
        clock.setTextSize(64);
        clock.setTypeface(Typeface.DEFAULT_BOLD);
        clock.setTextColor(Color.parseColor("#151515"));
        clock.setGravity(Gravity.CENTER);
        root.addView(clock);

        TextView t = new TextView(this);
        t.setText(title);
        t.setTextSize(26);
        t.setTextColor(Color.parseColor("#D81F1F"));
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setGravity(Gravity.CENTER);
        t.setPadding(0, dp(16), 0, dp(8));
        root.addView(t);

        TextView m = new TextView(this);
        m.setText(body);
        m.setTextSize(22);
        m.setTextColor(Color.parseColor("#151515"));
        m.setGravity(Gravity.CENTER);
        m.setPadding(0, 0, 0, dp(30));
        root.addView(m);

        Button ok = button("Ok", Color.parseColor("#151515"), Color.WHITE);
        ok.setOnClickListener(v -> {
            ActionReceiver.handle(this, ActionReceiver.DISMISS, id, title, body);
            Intent open = new Intent(this, MainActivity.class);
            open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            startActivity(open);
            finish();
        });
        root.addView(ok);

        Button sn = button("Posticipa di " + AlarmStore.snooze(this) + " minuti", Color.parseColor("#FBFAF7"), Color.parseColor("#151515"));
        sn.setOnClickListener(v -> {
            ActionReceiver.handle(this, ActionReceiver.SNOOZE, id, title, body);
            finish();
        });
        root.addView(sn);

        setContentView(root);
    }
}
