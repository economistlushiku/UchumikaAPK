/* Uchumika Family App for Windows.
 * Built the same way as Uchumika Simulation: a small local web server (bundled node.exe) serves the same app the
 * phones use, and Microsoft Edge (or Chrome) shows it in its own app window. It signs in to the same Firebase
 * project, so phones and computers share one family database. desk.ps1 (hidden PowerShell) gives the tray icon,
 * the "Next activities" panel at the bottom right of the desktop and the reminder pop-ups. */
'use strict';
const os = require('os'); const fs = require('fs'); const path = require('path'); const net = require('net'); const http = require('http');
const { exec, spawn } = require('child_process');
process.title = 'Uchumika Family App';
const APP = 'Uchumika Family App';
const base = process.env.APPDATA || os.homedir();
const WWW = path.join(__dirname, 'www');
const MY_VERSION = (() => { try { return require(path.join(__dirname, 'package.json')).version; } catch (e) { return ''; } })();
const PANEL_ONLY = process.argv.includes('--panel');
const DIR = path.join(base, 'Uchumika'); try { fs.mkdirSync(DIR, { recursive: true }); } catch (e) { /* exists */ }
const DESK = path.join(DIR, 'desk.json');
const LOG = path.join(DIR, 'log.txt');
const _log = console.log; console.log = (...a) => { _log(...a); try { fs.appendFileSync(LOG, new Date().toISOString() + ' ' + a.join(' ') + '\n'); } catch (e) { /* no log */ } };
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2' };

function free(port) { return new Promise((res) => { const s = net.createServer(); s.once('error', () => res(false)); s.once('listening', () => s.close(() => res(true))); s.listen(port, '127.0.0.1'); }); }

function openWindow(url, extra) {
  if (process.platform !== 'win32') return exec('xdg-open "' + url + '" || open "' + url + '"', () => {});
  // An app window (no address bar) in Microsoft Edge or Chrome, with its own profile so the sign-in is kept;
  // the normal browser if neither starts.
  const prof = path.join(DIR, 'browser');
  const flags = ' --app="' + url + '" --user-data-dir="' + prof + '" ' + (extra || '') + ' --no-first-run --no-default-browser-check --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling,WebContentsForceDark,AutoDarkMode --blink-settings=forceDarkModeEnabled=false --force-color-profile=srgb';
  exec('start "" msedge' + flags, (e1) => { if (!e1) return; exec('start "" chrome' + flags, (e2) => { if (e2) exec('start "" "' + url + '"'); }); });
}
function openMain(port) { openWindow('http://localhost:' + port + '/?desktop=1', '--window-size=1120,780'); }
function serve(port) {
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://localhost');
    if (u.pathname === '/api/status') { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); return res.end(JSON.stringify({ app: APP, version: MY_VERSION })); }
    if (u.pathname === '/api/quit' && req.method === 'POST') { res.end('bye'); return setTimeout(() => process.exit(0), 200); }
    if (u.pathname === '/api/open' && req.method === 'POST') { res.end('ok'); return openMain(port); }
    if ((u.pathname === '/api/desk' || u.pathname === '/api/notify') && req.method === 'POST') {
      let body = ''; req.on('data', (c) => { body += c; if (body.length > 2e6) req.destroy(); });
      req.on('end', () => {
        let cur = {}; try { cur = JSON.parse(fs.readFileSync(DESK, 'utf8')); } catch (e) { /* first time */ }
        try {
          const j = JSON.parse(body || '{}');
          if (u.pathname === '/api/desk') cur = { ...j, instant: cur.instant || [] };
          else cur.instant = (cur.instant || []).concat([{ id: Date.now() + Math.random(), title: String(j.title || 'Uchumika Family App'), body: String(j.body || '') }]).slice(-10);
          fs.writeFileSync(DESK, JSON.stringify(cur));
        } catch (e) { /* bad data */ }
        res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"ok":true}');
      });
      return;
    }
    let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.normalize(path.join(WWW, p));
    if (!f.startsWith(WWW)) { res.writeHead(403); return res.end(); }
    fs.readFile(f, (err, buf) => {
      if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
      // no caching, so a new version is shown as soon as it is installed
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(buf);
    });
  });
  return new Promise((ok, bad) => { srv.once('error', bad); srv.listen(port, '127.0.0.1', ok); });
}

function startDesk(port) {
  if (process.platform !== 'win32') return;
  const ps = path.join(__dirname, 'desk.ps1'), ico = path.join(__dirname, 'uchumika.ico');
  const icon = fs.existsSync(ico) ? ico : path.join(__dirname, 'www', 'icons', 'icon-192.png');
  const run = () => {
    const ch = spawn('powershell', ['-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', ps, '-Data', DESK, '-Port', String(port), '-Icon', icon, '-Dir', DIR, '-Parent', String(process.pid)], { stdio: 'ignore', windowsHide: true });
    ch.on('exit', (code) => { console.log('Desktop panel closed (' + code + ')'); });
    process.on('exit', () => { try { ch.kill(); } catch (e) { /* gone */ } });
  };
  run();
}
(async () => {
  // The same address every time, so the sign-in and the offline copy of the family's data are kept.
  let port = Number(process.env.PORT) || 8095;
  for (let i = 0; i < 20 && !(await free(port)); i++) {
    try {
      const r = await fetch('http://localhost:' + port + '/api/status'); const j = await r.json();
      if (j && j.app === APP) {
        if (j.version === MY_VERSION) { console.log('Uchumika is already running. Opening its window...'); if (!PANEL_ONLY) openMain(port); setTimeout(() => process.exit(0), 2500); return; }
        console.log('Closing the older version of Uchumika...');
        try { await fetch('http://localhost:' + port + '/api/quit', { method: 'POST' }); } catch (e) { /* older versions cannot be asked */ }
        for (let k = 0; k < 20 && !(await free(port)); k++) await new Promise((r2) => setTimeout(r2, 250));
        if (await free(port)) break;
      }
    } catch (e) { /* another program uses this port */ }
    port++;
  }
  try { await serve(port); } catch (e) { console.log('Could not start Uchumika: ' + e.message); setTimeout(() => process.exit(1), 15000); return; }
  const line = '='.repeat(64);
  console.log('\n' + line + '\n  UCHUMIKA FAMILY APP  ' + MY_VERSION + '\n' + line);
  console.log('  The Uchumika window opens by itself. If it does not, open in Edge or Chrome:');
  console.log('      http://localhost:' + port + '/?desktop=1');
  console.log('\n  Sign in with the same email and password as on the phone.');
  console.log('  The tray icon (near the clock) has Open and Quit. The "Next activities" panel sits at the');
  console.log('  bottom right of the desktop, and reminders pop up 1 day, 12 hours and 1 hour before.' + '\n' + line + '\n');
  if (!PANEL_ONLY) setTimeout(() => openMain(port), 400);
  startDesk(port);
})();
