const { app, BrowserWindow, Tray, Menu, ipcMain, screen } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

const WEB_ROOT = path.join(__dirname, 'web');
const ICON = path.join(__dirname, 'icon.ico');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.css': 'text/css; charset=utf-8'
};

let win = null;
let tray = null;
let server = null;
let port = 0;
let saveTimer = null;
let config = {
  x: null, y: null, width: 412, height: 700,
  mini: false, pinned: true
};

const configFile = () => path.join(app.getPath('userData'), 'widget-config.json');

function loadConfig() {
  try {
    const raw = JSON.parse(fs.readFileSync(configFile(), 'utf8'));
    config = Object.assign(config, raw);
  } catch (e) { /* 使用默认配置 */ }
}
function saveConfig() {
  try {
    fs.mkdirSync(path.dirname(configFile()), { recursive: true });
    fs.writeFileSync(configFile(), JSON.stringify(config));
  } catch (e) { /* 忽略写入失败 */ }
}
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveConfig, 400);
}

/* 本地静态服务：让页面拥有正常 origin，天气 API 的跨域请求才不会被拦截 */
function startServer() {
  return new Promise((resolve, reject) => {
    server = http.createServer((req, res) => {
      let rel = decodeURIComponent((req.url || '/').split('?')[0]);
      if (rel === '/' || rel === '') rel = '/index.html';
      const file = path.resolve(WEB_ROOT, '.' + rel);
      if (!file.startsWith(WEB_ROOT)) {
        res.writeHead(403); res.end('Forbidden'); return;
      }
      fs.readFile(file, (err, buf) => {
        if (err) { res.writeHead(404); res.end('Not found'); return; }
        res.writeHead(200, {
          'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
          'Cache-Control': 'no-store'
        });
        res.end(buf);
      });
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      port = server.address().port;
      resolve(port);
    });
  });
}

function buildContextMenu() {
  return Menu.buildFromTemplate([
    { label: '显示 / 隐藏鸭鸭', click: () => { if (win) { win.isVisible() ? win.hide() : win.show(); } } },
    { type: 'separator' },
    { label: config.mini ? '切换为完整模式' : '切换为迷你模式', click: () => toggleMini() },
    { label: config.pinned ? '✓ 始终置顶' : '始终置顶', click: () => togglePin() },
    { label: app.getLoginItemSettings().openAtLogin ? '✓ 开机自启' : '开机自启', click: () => setLogin(!app.getLoginItemSettings().openAtLogin) },
    { type: 'separator' },
    { label: '刷新天气', click: () => { if (win) win.webContents.reload(); } },
    { label: '退出', click: () => app.quit() }
  ]);
}

function refreshTrayMenu() {
  if (tray) tray.setContextMenu(buildContextMenu());
}

function togglePin() {
  config.pinned = !config.pinned;
  if (win) win.setAlwaysOnTop(config.pinned, 'screen-saver');
  saveConfig();
  refreshTrayMenu();
  if (win) win.webContents.send('widget-pin-changed', config.pinned);
}

function toggleMini() {
  config.mini = !config.mini;
  saveConfig();
  refreshTrayMenu();
  if (win) {
    win.webContents.send('widget-set-mini', config.mini);
    win.webContents.executeJavaScript(
      'document.body.classList.toggle("mini", ' + JSON.stringify(config.mini) + ');true'
    ).catch(() => {});
  }
}

function setLogin(v) {
  app.setLoginItemSettings({ openAtLogin: v, args: ['--hidden'] });
  refreshTrayMenu();
}

function createWindow() {
  const area = screen.getPrimaryDisplay().workArea;
  const x = config.x == null ? area.x + area.width - 440 : config.x;
  const y = config.y == null ? area.y + 24 : config.y;

  win = new BrowserWindow({
    x, y,
    width: config.width || 412,
    height: config.height || 700,
    transparent: true,
    frame: false,
    resizable: false,
    movable: true,
    alwaysOnTop: config.pinned !== false,
    skipTaskbar: true,
    hasShadow: false,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  if (config.pinned !== false) win.setAlwaysOnTop(true, 'screen-saver');
  win.webContents.session.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(permission === 'geolocation');
  });
  win.loadURL('http://127.0.0.1:' + port + '/index.html');
  win.once('ready-to-show', () => {
    win.show();
    win.webContents.send('widget-set-mini', !!config.mini);
    if (config.mini) {
      win.webContents.executeJavaScript('document.body.classList.add("mini");true').catch(() => {});
    }
  });
  win.on('closed', () => { win = null; });

  const rememberBounds = () => {
    if (!win || win.isDestroyed()) return;
    const b = win.getBounds();
    config.x = b.x; config.y = b.y;
    config.width = b.width; config.height = b.height;
    scheduleSave();
  };
  win.on('moved', rememberBounds);
  win.on('resized', rememberBounds);

  win.webContents.on('context-menu', () => buildContextMenu().popup());
}

function createTray() {
  const iconPath = fs.existsSync(ICON) ? ICON : path.join(WEB_ROOT, 'icon-192.png');
  tray = new Tray(iconPath);
  tray.setToolTip('天气鸭鸭 · 桌面天气挂件');
  tray.on('click', () => {
    if (!win) return;
    if (win.isVisible()) win.hide(); else { win.show(); win.focus(); }
  });
  refreshTrayMenu();
}

/* IPC */
ipcMain.on('widget-size', (_e, w, h) => {
  if (!win || win.isDestroyed()) return;
  console.log('[DUCK-SIZE] report=' + w + 'x' + h);
  const width = Math.max(240, Math.min(560, Math.round(w)));
  const height = Math.max(220, Math.min(900, Math.round(h)));
  const b = win.getBounds();
  if (Math.abs(b.width - width) > 1 || Math.abs(b.height - height) > 1) {
    console.log('[DUCK-SIZE] current=' + b.width + 'x' + b.height + ' -> set=' + width + 'x' + height);
    win.setContentSize(width, height, true);
  }
});
ipcMain.on('widget-mini', (_e, v) => {
  config.mini = !!v;
  saveConfig();
  refreshTrayMenu();
});
ipcMain.handle('widget-toggle-pin', () => { togglePin(); return config.pinned; });
ipcMain.handle('widget-get-pin', () => config.pinned);
ipcMain.on('widget-hide', () => { if (win) win.hide(); });
ipcMain.on('widget-quit', () => app.quit());
ipcMain.handle('widget-is-login', () => app.getLoginItemSettings().openAtLogin);
ipcMain.handle('widget-set-login', (_e, v) => { setLogin(!!v); return app.getLoginItemSettings().openAtLogin; });

/* 启动 */
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) { win.show(); win.focus(); }
  });

  app.whenReady().then(async () => {
    loadConfig();
    try {
      await startServer();
    } catch (e) {
      app.quit();
      return;
    }
    createWindow();
    createTray();
    if (process.argv.includes('--hidden') && win) win.hide();
  });
}

app.on('window-all-closed', () => { /* 托盘常驻，不退出 */ });
app.on('before-quit', () => { if (server) server.close(); });
