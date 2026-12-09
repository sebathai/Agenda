// Inserisce nel progetto Android i file delle sveglie, i permessi e la firma.
const fs = require('fs');
const path = require('path');

const pkg = 'it/evoluzioneelettrica/agenda';
const javaDir = path.join('android/app/src/main/java', pkg);
fs.mkdirSync(javaDir, { recursive: true });
for (const f of fs.readdirSync('native/java')) {
  fs.copyFileSync(path.join('native/java', f), path.join(javaDir, f));
}

// Permessi e componenti nel manifest
const mf = 'android/app/src/main/AndroidManifest.xml';
let m = fs.readFileSync(mf, 'utf8');
const perms = `
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.USE_EXACT_ALARM" />
    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" android:maxSdkVersion="32" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
    <uses-permission android:name="android.permission.USE_FULL_SCREEN_INTENT" />
    <uses-permission android:name="android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS" />
    <uses-permission android:name="android.permission.VIBRATE" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />
`;
const comps = `
        <receiver android:name=".AlarmReceiver" android:exported="false" />
        <receiver android:name=".ActionReceiver" android:exported="false" />
        <receiver android:name=".BootReceiver" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
                <action android:name="android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED" />
            </intent-filter>
        </receiver>
        <activity android:name=".AlarmActivity" android:exported="false" android:showWhenLocked="true" android:turnScreenOn="true" android:launchMode="singleTop" android:excludeFromRecents="true" android:taskAffinity="" android:theme="@android:style/Theme.Material.Light.NoActionBar" />
`;
if (!m.includes('USE_EXACT_ALARM')) {
  m = m.replace(/<application/, perms + '\n    <application');
  m = m.replace(/<\/application>/, comps + '    </application>');
  fs.writeFileSync(mf, m);
}

// Firma sempre uguale, così gli aggiornamenti si installano sopra la versione vecchia
const gf = 'android/app/build.gradle';
let g = fs.readFileSync(gf, 'utf8');
if (!g.includes('agenda.jks')) {
  g += `
android {
    signingConfigs {
        debug {
            storeFile file("\${rootDir}/../native/agenda.jks")
            storePassword "agenda-evoluzione"
            keyAlias "agenda"
            keyPassword "agenda-evoluzione"
        }
    }
}
`;
  fs.writeFileSync(gf, g);
}

// Nome dell'app
const sx = 'android/app/src/main/res/values/strings.xml';
if (fs.existsSync(sx)) {
  let s = fs.readFileSync(sx, 'utf8');
  s = s.replace(/<string name="app_name">[^<]*<\/string>/, '<string name="app_name">Agenda</string>')
       .replace(/<string name="title_activity_main">[^<]*<\/string>/, '<string name="title_activity_main">Agenda</string>');
  fs.writeFileSync(sx, s);
}
console.log('Progetto Android preparato');
