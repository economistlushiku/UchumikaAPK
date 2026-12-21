// Uchumika for Windows — a desktop window around the same app the phones use.
// It signs in to the same Firebase project, so all devices share one family database.
const { app, BrowserWindow, protocol, net, shell, Menu, Tray, Notification, ipcMain, screen, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..', 'www');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();
app.setAppUserModelId('tz.uchumika.family');

let win, tray, panel, quitting = false;
let state = { next: [], reminders: [], labels: { title: 'Next activities', empty: 'Nothing coming up', open: 'Open Uchumika', widget: 'Show on desktop', startup: 'Start with Windows', quit: 'Quit', family: '' } };
const SET = path.join(app.getPath('userData'), 'desk.json');
let prefs = { panel: true };
try { prefs = { ...prefs, ...JSON.parse(fs.readFileSync(SET, 'utf8')) }; } catch (e) {}
const savePrefs = () => { try { fs.writeFileSync(SET, JSON.stringify(prefs)); } catch (e) {} };
const esc = (x) => String(x || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function showMain() { if (!win) createWindow(); win.show(); if (win.isMinimized()) win.restore(); win.focus(); }

/* ---- desktop panel: the next three activities, bottom-right of the screen ---- */
function panelHtml() {
  const L = state.labels, rows = state.next.slice(0, 3);
  return `<!doctype html><meta charset="utf-8"><style>
  html,body{margin:0;background:transparent;font:13px "Segoe UI",system-ui,sans-serif;-webkit-user-select:none;user-select:none;overflow:hidden}
  .w{margin:6px;background:rgba(11,93,99,.96);color:#fff;border-radius:14px;padding:12px 14px;box-shadow:0 4px 18px #0006;-webkit-app-region:drag;cursor:default}
  h1{margin:0 0 6px;font-size:12px;color:#e8ba48;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .r{padding:5px 0;border-top:1px solid #ffffff22}.r:first-of-type{border-top:0}
  b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}span{color:#cfe3e3;font-size:12px}.e{color:#cfe3e3}
  </style><div class="w"><h1>${esc(L.title)}${L.family ? ' · ' + esc(L.family) : ''}</h1>${rows.length ? rows.map((r) => `<div class="r"><b>${esc(r.title)}</b><span>${esc(r.when)}</span></div>`).join('') : `<div class="e">${esc(L.empty)}</div>`}</div>`;
}
function placePanel() { if (!panel) return; const a = screen.getPrimaryDisplay().workArea; const [w, h] = panel.getSize(); panel.setPosition(a.x + a.width - w - 12, a.y + a.height - h - 12); }
function drawPanel() {
  if (!prefs.panel) { if (panel) { panel.destroy(); panel = null; } return; }
  if (!panel) {
    panel = new BrowserWindow({ width: 300, height: 190, frame: false, transparent: true, resizable: false, skipTaskbar: true, focusable: false, show: false, alwaysOnTop: false, webPreferences: { sandbox: true, contextIsolation: true } });
    panel.once('ready-to-show', () => { placePanel(); panel.showInactive(); });
    panel.on('closed', () => { panel = null; });
  }
  panel.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(panelHtml()));
}

/* ---- tray menu ---- */
function drawTray() {
  if (!tray) { tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'icon.png')).resize({ width: 16, height: 16 })); tray.on('click', showMain); }
  const L = state.labels;
  tray.setToolTip('Uchumika' + (state.next[0] ? ' — ' + state.next[0].title + ' · ' + state.next[0].when : ''));
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: L.open, click: showMain },
    { type: 'separator' },
    { label: L.title, enabled: false },
    ...(state.next.length ? state.next.slice(0, 3).map((r) => ({ label: r.title + '  —  ' + r.when, click: showMain })) : [{ label: L.empty, enabled: false }]),
    { type: 'separator' },
    { label: L.widget, type: 'checkbox', checked: !!prefs.panel, click: (m) => { prefs.panel = m.checked; savePrefs(); drawPanel(); } },
    { label: L.startup, type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, click: (m) => app.setLoginItemSettings({ openAtLogin: m.checked, args: ['--hidden'] }) },
    { type: 'separator' },
    { label: L.quit, click: () => { quitting = true; app.quit(); } }
  ]));
}

/* ---- reminders: Windows notifications at the chosen times, even with the window closed ---- */
let timers = [];
function scheduleReminders() {
  timers.forEach(clearTimeout); timers = [];
  const now = Date.now();
  for (const r of state.reminders || []) {
    const wait = r.at - now;
    if (wait <= 0 || wait > 20 * 864e5) continue;
    timers.push(setTimeout(() => {
      if (!Notification.isSupported()) return;
      const n = new Notification({ title: r.title, body: r.body, icon: path.join(__dirname, 'icon.png') });
      n.on('click', showMain); n.show();
    }, wait));
  }
}
ipcMain.on('uch-update', (_e, data) => {
  if (!data || typeof data !== 'object') return;
  state = { next: Array.isArray(data.next) ? data.next.slice(0, 3) : [], reminders: Array.isArray(data.reminders) ? data.reminders.slice(0, 100) : [], labels: { ...state.labels, ...(data.labels || {}) } };
  drawTray(); drawPanel(); scheduleReminders();
});
function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 840, minWidth: 420, minHeight: 600,
    backgroundColor: '#000000', title: 'Uchumika', show: false,
    icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, spellcheck: true, preload: path.join(__dirname, 'preload.js') }
  });
  win.once('ready-to-show', () => { if (!process.argv.includes('--hidden')) win.show(); });
  // closing the window keeps Uchumika in the tray so reminders and the desktop panel keep working
  win.on('close', (e) => { if (!quitting) { e.preventDefault(); win.hide(); } });
  win.loadURL('app://uchumika/index.html');
  // links to other sites open in the normal browser
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
}

app.whenReady().then(() => {
  protocol.handle('app', (req) => {
    let p = decodeURIComponent(new URL(req.url).pathname);
    if (!p || p === '/') p = '/index.html';
    const file = path.normalize(path.join(ROOT, p));
    if (!file.startsWith(ROOT)) return new Response('Not allowed', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  Menu.setApplicationMenu(null);
  createWindow();
  drawTray(); drawPanel();
  screen.on('display-metrics-changed', placePanel);
  app.on('second-instance', showMain);
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => { /* stay in the tray */ });
