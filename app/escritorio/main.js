/* RINOVAIA para Windows y Mac. La plataforma completa va dentro (carpeta web/) y se sirve con el mismo origen que el sitio,
   https://www.rinovaia.com, sin tocar la red: así abre igual con o sin internet y los servicios en línea la reconocen.
   Lo que no está en web/ (Supabase, mapas, asistentes) sigue por internet. */
'use strict';
const { app, BrowserWindow, Menu, dialog, ipcMain, net, protocol, session, shell } = require('electron');
const fs = require('fs'), path = require('path'), { Readable } = require('stream');
const ORIGEN = 'https://www.rinovaia.com', INICIO = ORIGEN + '/interno.html', WEB = path.join(__dirname, 'web');
const PRUEBA = process.env.RINOVAIA_PRUEBA || ''; // carpeta donde las pruebas automáticas dejan los archivos sin preguntar
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', ico: 'image/x-icon', woff2: 'font/woff2', webmanifest: 'application/manifest+json', mp4: 'video/mp4', mp3: 'audio/mpeg', vtt: 'text/vtt; charset=utf-8' };
let ventana = null;

function archivo(u) {
  let p; try { p = decodeURIComponent(u.pathname); } catch (e) { return null; }
  const f = path.join(WEB, p.endsWith('/') ? p + 'index.html' : p);
  if (!f.startsWith(WEB + path.sep)) return null;
  try { const s = fs.statSync(f); return s.isFile() ? { f, n: s.size } : null; } catch (e) { return null; }
}
function sirve(req, a) {
  const h = { 'content-type': MIME[path.extname(a.f).slice(1).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache', 'accept-ranges': 'bytes' };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!m || (!m[1] && !m[2])) { h['content-length'] = String(a.n); return new Response(req.method === 'HEAD' ? null : a.n > 2e6 ? Readable.toWeb(fs.createReadStream(a.f)) : fs.readFileSync(a.f), { headers: h }); }
  const de = m[1] ? +m[1] : Math.max(0, a.n - +m[2]), hasta = m[1] && m[2] ? Math.min(+m[2], a.n - 1) : a.n - 1;
  if (de > hasta) return new Response(null, { status: 416, headers: { 'content-range': 'bytes */' + a.n } });
  h['content-range'] = `bytes ${de}-${hasta}/${a.n}`; h['content-length'] = String(hasta - de + 1);
  return new Response(Readable.toWeb(fs.createReadStream(a.f, { start: de, end: hasta })), { status: 206, headers: h });
}
function propia(url) { try { return new URL(url).origin === ORIGEN; } catch (e) { return false; } }
function afuera(url) { if (/^(https?|mailto|tel):/i.test(url)) shell.openExternal(url); }

function abre(url) {
  const w = new BrowserWindow({
    width: 1366, height: 860, minWidth: 380, minHeight: 560, show: false, backgroundColor: '#0B0F17', title: 'RINOVAIA',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true }
  });
  w.once('ready-to-show', () => { w.maximize(); w.show(); });
  w.loadURL(url); return w;
}
app.on('web-contents-created', (_, wc) => {
  wc.on('will-navigate', (e) => { if (!propia(e.url)) { e.preventDefault(); afuera(e.url); } });
  wc.setWindowOpenHandler(({ url }) => { if (propia(url)) abre(url); else afuera(url); return { action: 'deny' }; });
  wc.on('will-attach-webview', (e) => e.preventDefault());
});

function menu() {
  const mac = process.platform === 'darwin', ir = (p) => () => { const w = BrowserWindow.getFocusedWindow() || ventana; if (w) w.loadURL(ORIGEN + '/' + p); };
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(mac ? [{ role: 'appMenu' }] : []),
    { label: 'Archivo', submenu: [{ label: 'Portal', accelerator: 'CmdOrCtrl+1', click: ir('interno.html') }, { label: 'Estudio de diseño', accelerator: 'CmdOrCtrl+2', click: ir('app.html') }, { label: 'Catálogo y presupuestos', accelerator: 'CmdOrCtrl+3', click: ir('catalogo.html') }, { type: 'separator' }, mac ? { role: 'close', label: 'Cerrar ventana' } : { role: 'quit', label: 'Salir' }] },
    { label: 'Edición', submenu: [{ role: 'undo', label: 'Deshacer' }, { role: 'redo', label: 'Rehacer' }, { type: 'separator' }, { role: 'cut', label: 'Cortar' }, { role: 'copy', label: 'Copiar' }, { role: 'paste', label: 'Pegar' }, { role: 'selectAll', label: 'Seleccionar todo' }] },
    { label: 'Ver', submenu: [{ role: 'reload', label: 'Recargar' }, { type: 'separator' }, { role: 'resetZoom', label: 'Tamaño normal' }, { role: 'zoomIn', label: 'Acercar' }, { role: 'zoomOut', label: 'Alejar' }, { type: 'separator' }, { role: 'togglefullscreen', label: 'Pantalla completa' }] }
  ]));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (ventana) { if (ventana.isMinimized()) ventana.restore(); ventana.focus(); } });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
  app.whenReady().then(() => {
    const s = session.defaultSession, so = { win32: 'windows', darwin: 'mac' }[process.platform] || 'linux';
    app.userAgentFallback = s.getUserAgent().replace(/ (rinovaia|Electron)\/\S+/gi, '') + ` RinovaiaApp/${app.getVersion()} (${so})`;
    protocol.handle('https', (req) => {
      const u = new URL(req.url), a = (req.method === 'GET' || req.method === 'HEAD') && u.origin === ORIGEN && archivo(u);
      return a ? sirve(req, a) : net.fetch(req, { bypassCustomProtocolHandlers: true });
    });
    const PERMISOS = ['media', 'geolocation', 'fullscreen', 'clipboard-sanitized-write', 'clipboard-read', 'persistent-storage'];
    s.setPermissionRequestHandler((wc, p, ok, d) => ok(PERMISOS.includes(p) && propia(d.requestingUrl || wc.getURL())));
    s.setPermissionCheckHandler((wc, p, o) => PERMISOS.includes(p) && propia(o));
    s.on('will-download', (_, it) => {
      if (PRUEBA) it.setSavePath(path.join(PRUEBA, it.getFilename()));
      else it.setSaveDialogOptions({ defaultPath: path.join(app.getPath('downloads'), it.getFilename()) });
    });
    // «Guardar PDF»: crea el archivo y lo abre; desde ahí también se imprime
    ipcMain.handle('imprime', async (e, titulo) => {
      if (!propia(e.senderFrame.url)) return false;
      const w = BrowserWindow.fromWebContents(e.sender), nombre = (titulo.replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'RINOVAIA') + '.pdf';
      try {
        const pdf = await e.sender.printToPDF({ printBackground: true, preferCSSPageSize: true });
        const r = PRUEBA ? { filePath: path.join(PRUEBA, nombre) } : await dialog.showSaveDialog(w, { title: 'Guardar PDF', defaultPath: path.join(app.getPath('documents'), nombre), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
        if (!r.filePath) return false;
        await fs.promises.writeFile(r.filePath, pdf);
        if (!PRUEBA) shell.openPath(r.filePath);
        return true;
      } catch (x) { dialog.showErrorBox('No se pudo guardar el PDF', x.message); return false; }
    });
    menu(); ventana = abre(INICIO); ventana.on('closed', () => { ventana = null; });
    app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) ventana = abre(INICIO); });
  });
}
