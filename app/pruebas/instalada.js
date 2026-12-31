/* Prueba la aplicación ya instalada, sin red desde el primer arranque. Se conecta por CDP a la aplicación abierta:
   node instalada.js http://127.0.0.1:9333 <carpeta de capturas> [carpeta donde se guardan archivos]   (Windows, Mac, Linux)
   node instalada.js android <carpeta de capturas>                                                     (emulador en modo avión) */
'use strict';
const { chromium, _android } = require('playwright'), fs = require('fs'), path = require('path');
const [, , DONDE, CAP, DESC] = process.argv, W = (ms) => new Promise((r) => setTimeout(r, ms)), B = 'https://www.rinovaia.com/';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok    ' : 'FALLA ') + m); if (!c) bad++; };
fs.mkdirSync(CAP, { recursive: true });
let p;
(async () => {
  let fin;
  if (DONDE === 'android') { const [d] = await _android.devices(); const v = await d.webView({ pkg: 'com.rinovaia.app' }); p = await v.page(); fin = () => d.close(); }
  else { let b; for (let i = 0; !b; i++) { try { b = await chromium.connectOverCDP(DONDE); } catch (e) { if (i > 40) throw e; await W(1000); } } for (let i = 0; !p && i < 40; i++) { p = b.contexts()[0].pages()[0]; if (!p) await W(500); } fin = () => b.close(); }
  p.setDefaultTimeout(30000); p.on('pageerror', (e) => ok(false, 'error de página: ' + e.message.slice(0, 200))); p.on('dialog', (d) => d.accept().catch(() => { }));
  const foto = (n) => p.screenshot({ path: path.join(CAP, n + '.png') }).catch((e) => console.log('  sin captura ' + n + ': ' + e.message.slice(0, 80)));
  const ir = async (u) => { await p.goto(B + u, { waitUntil: 'load' }); };
  // En la tablet se toca con el dedo (con el teclado abierto), no con ratón
  const toca = async (q) => {
    if (DONDE !== 'android') return p.click(q);
    const c = await p.context().newCDPSession(p), l = p.locator(q); await W(700); await l.scrollIntoViewIfNeeded(); await W(400); const b = await l.boundingBox();
    await c.send('Input.synthesizeTapGesture', { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2), duration: 60 }); await c.detach();
  };
  await p.waitForURL(/acceso\.html/); await p.waitForSelector('#btnSolo', { state: 'visible' });
  ok(await p.evaluate(() => fetch('https://evjoqaphylggvojthezj.supabase.co/auth/v1/health', { cache: 'no-store' }).then(() => false, () => true)), 'de verdad no hay red'); await foto('1-primer-arranque');
  await p.click('#btnSolo'); await p.waitForURL(/\/interno\.html/); await p.waitForSelector('#meName:has-text("Equipo local")'); ok(true, 'primer arranque: entra al portal sin cuenta y sin internet'); await foto('2-portal');
  // Obra con sus etapas
  await ir('interno.html#obras'); await p.reload(); await p.click('#btnNewObra'); await p.fill('#oName', 'Obra Sin Red'); await p.evaluate(() => { window.__ev = []; const t0 = Date.now(), d = (e) => __ev.push([Date.now() - t0, e.type, e.target.id || e.target.tagName || 'win', e.detail, innerHeight, e.clientX | 0, e.clientY | 0].join(' ')); ['pointerdown', 'pointerup', 'pointercancel', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click', 'submit', 'invalid', 'focusin'].forEach((n) => document.addEventListener(n, d, true)); addEventListener('resize', d); });
  await toca('#oSave'); await W(3000); console.log('DIAG', await p.evaluate(() => JSON.stringify([__ev, document.querySelector('#oName').value, [...document.querySelectorAll('#fObraD :invalid')].map((x) => x.id), document.querySelector('#dlgObra').open, JSON.stringify(document.querySelector('#oSave').getBoundingClientRect())])));
  if (DONDE === 'android' && await p.evaluate(() => document.querySelector('#dlgObra').open)) { await foto('0-diag'); await toca('#oSave'); await W(3000); console.log('DIAG2', await p.evaluate(() => JSON.stringify([__ev.slice(-14), document.querySelector('#dlgObra').open]))); }
  await p.waitForSelector('#obrasList >> text=Obra Sin Red'); ok(await p.locator('text=Limpieza y entrega').count() > 0, 'crea una obra con sus etapas'); await foto('3-obra');
  // Proyecto, planos, 3D
  await ir('app.html#nuevo'); await p.reload(); await p.waitForFunction(() => window.RinovaNube && window.RinovaEstudio); await W(1500);
  await p.evaluate(() => { RinovaEstudio.project().name = 'Casa Sin Red'; }); ok(await p.evaluate(() => RinovaNube.save()), 'guarda un proyecto nuevo'); await foto('4-estudio');
  const id = await p.evaluate(() => rinovaDB.from('projects').select('id,name').then((r) => (r.data.find((x) => x.name === 'Casa Sin Red') || {}).id)); ok(!!id, 'el proyecto está en el equipo');
  const v = await p.evaluate(() => Promise.all(['assets/js/vendor/three.min.js?v=0.160.1', 'assets/js/vendor/pdfjs/pdf.min.js', 'assets/js/vendor/pdfjs/pdf.worker.min.js', 'assets/js/vendor/leaflet/leaflet.js', 'assets/js/xlsx-lite.js'].map((u) => fetch(u).then((r) => r.ok, () => false)))); ok(v.every(Boolean), 'trae 3D, lector de PDF, mapa y Excel');
  const vid = await p.evaluate(() => new Promise((r) => { const m = document.createElement('video'), fin = () => r({ dur: m.duration, en: m.currentTime, listo: m.readyState, error: m.error && m.error.message }); m.muted = true; m.src = 'assets/capacitacion/boceto-720.mp4'; m.onloadedmetadata = () => { m.currentTime = m.duration * 0.8; }; m.onseeked = m.onerror = fin; setTimeout(fin, 20000); }));
  ok(!vid.error && vid.listo >= 2 && vid.en > vid.dur * 0.7, 'reproduce y adelanta el video de capacitación ' + JSON.stringify(vid));
  // Presupuesto con el catálogo incluido
  await ir('catalogo.html'); await p.waitForSelector('#tC tbody tr.row'); await foto('5-catalogo');
  const b = await p.evaluate(async (P) => { const d = rinovaDB, o = (r) => { if (r.error) throw r.error; return r.data; }; const c = o(await d.from('cat_conceptos').select('id,clave')), b = o(await d.from('budgets').insert({ project_id: P, nombre: 'Ppto' }).select().single()); await d.rpc('presupuesto_agregar_conceptos', { p_budget_id: b.id, p_conceptos: [c.find((x) => x.clave === 'CIM-007').id], p_cantidad: 100 }); return { n: c.length, t: o(await d.from('budgets').select('*').eq('id', b.id).single()) }; }, id);
  const pu = Math.round((28.24 + 10.13 + 0.32) * 1.12 * 1.015 * 1.1 * 100) / 100; ok(b.n === 91 && Math.abs(b.t.subtotal - pu * 100) < 0.01, 'catálogo de ' + b.n + ' conceptos y presupuesto calculado: ' + b.t.subtotal);
  // Archivos: Excel (descarga) y PDF
  if (DESC) {
    const baja = p.waitForEvent('download').then((d) => d.suggestedFilename(), () => ''); // Playwright se queda con la descarga antes que la aplicación
    await p.evaluate(() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['a,b\n1,2'])); a.download = 'prueba.csv'; a.click(); }); ok(await baja === 'prueba.csv', 'exporta archivos');
    ok(await p.evaluate(() => { document.title = 'Prueba PDF'; return window.print(); }), 'crea el PDF'); await W(1500);
    const pdf = path.join(DESC, 'Prueba PDF.pdf'); ok(fs.existsSync(pdf) && fs.readFileSync(pdf).subarray(0, 5).toString() === '%PDF-', 'el PDF quedó guardado');
  }
  if (DONDE === 'android') { await p.evaluate(() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['a,b\n1,2'])); a.download = 'prueba.csv'; a.click(); }); await W(2500); }
  // Navegar y volver a abrir el proyecto
  await ir('app.html?p=' + id); await p.waitForFunction(() => window.RinovaNube && RinovaNube.current()); ok(await p.evaluate(() => RinovaEstudio.project().name) === 'Casa Sin Red', 'vuelve a abrir el proyecto');
  await ir('interno.html#fuera'); await p.reload(); await p.waitForSelector('#fueraBox .card'); await foto('6-direccion');
  // Cerrar la sesión de la ventana y volver a entrar: lo hecho sigue ahí
  await p.evaluate(() => sessionStorage.clear()); await ir('interno.html'); await p.waitForURL(/\/acceso\.html/); await p.waitForSelector('#btnSolo', { state: 'visible' }); await p.click('#btnSolo'); await p.waitForURL(/\/interno\.html/);
  const q = await p.evaluate(() => Promise.all(['projects', 'obras', 'budgets'].map((t) => rinovaDB.from(t).select('*').then((r) => r.data.length)))); ok(q.join() === '1,1,1', 'al volver a entrar está todo: ' + q);
  console.log(bad ? bad + ' FALLAS' : 'TODO BIEN'); await Promise.race([fin(), W(3000)]); process.exit(bad ? 1 : 0);
})().catch(async (e) => {
  console.error(e);
  const lim = (x) => Promise.race([x, W(8000)]).catch((y) => y.message);
  if (p) { console.log('FALLA en', p.url(), await lim(p.evaluate(() => JSON.stringify({ toast: (document.querySelector('#toast') || {}).textContent, dialogo: (document.querySelector('dialog[open]') || {}).innerText, err: (document.querySelector('#oErr') || {}).textContent, activo: document.activeElement.id, guardando: (document.querySelector('#oSave') || {}).disabled, alto: innerHeight })))); await lim(p.screenshot({ path: path.join(CAP, '0-falla.png') })); }
  process.exit(1);
});
