// Adds the home-screen widget and its bridge to the generated Android project (run after `npx cap add android`).
import fs from 'node:fs'; import path from 'node:path';
const src = 'native/android', main = 'android/app/src/main', pkg = path.join(main, 'java/tz/uchumika/family');
fs.mkdirSync(pkg, { recursive: true });
for (const f of fs.readdirSync(path.join(src, 'java'))) fs.copyFileSync(path.join(src, 'java', f), path.join(pkg, f));
for (const d of ['layout', 'xml', 'drawable', 'values']) { fs.mkdirSync(path.join(main, 'res', d), { recursive: true });
  for (const f of fs.readdirSync(path.join(src, 'res', d))) fs.copyFileSync(path.join(src, 'res', d, f), path.join(main, 'res', d, f)); }
const mf = path.join(main, 'AndroidManifest.xml'); let m = fs.readFileSync(mf, 'utf8');
if (!m.includes('.NextWidget')) {
  m = m.replace('</application>', `    <receiver android:name=".NextWidget" android:exported="false" android:label="@string/uch_widget_label">
            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/widget_next_info" />
        </receiver>
    </application>`);
  fs.writeFileSync(mf, m);
}
console.log('Android widget added:', fs.readdirSync(pkg).join(', '));
