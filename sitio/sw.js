/* RINOVAIA — service worker. Cada cambio de este archivo sube VERSION. */
const VERSION = 'rinovaia-v86';
// Debe coincidir con el ?v= de los HTML: la CDN de Hostinger guarda JS y CSS 30 días por URL.
const V = '?v=20261268';
const PRECACHE = [
  './', 'index.html', 'app.html', 'distribuidores.html', 'instalar.html', 'offline.html',
  'manifest.webmanifest', 'favicon.ico',
  'assets/css/rinova.css' + V, 'assets/css/boceto.css' + V, 'assets/css/fracc.css' + V, 'assets/js/facade.js' + V, 'assets/js/proyecto.js' + V, 'assets/js/planos.js' + V, 'assets/js/estudio.js' + V, 'assets/js/svg-multiformato.js' + V, 'assets/js/exportar-plano.js' + V, 'assets/js/lectura-plano.js' + V, 'assets/js/croquis.js' + V, 'assets/js/fachada.js' + V, 'assets/js/fachada-ui.js' + V, 'assets/js/fachada-detalle.js' + V, 'assets/js/fachada-detalle-ui.js' + V, 'assets/js/geoubicacion.js' + V, 'assets/js/geoubicacion-ui.js' + V, 'assets/js/visor-pantalla.js' + V, 'assets/js/modelo-foto.js' + V, 'assets/js/render3d.js' + V, 'assets/js/recorrido.js' + V, 'assets/js/recorrido-ui.js' + V, 'assets/js/planta3d.js' + V, 'assets/js/espacios.js' + V, 'assets/js/planos-pantalla.js' + V, 'assets/js/visor-plano.js' + V, 'assets/js/presentar.js' + V, 'assets/js/boceto-motor.js' + V, 'assets/js/boceto-muebles.js' + V, 'assets/js/boceto-video.js' + V, 'assets/js/boceto.js' + V, 'assets/js/ficha.js' + V, 'assets/js/boceto-app.js' + V, 'assets/js/fracc-app.js' + V, 'assets/js/fracc-motor.js' + V, 'assets/js/fracc-plano.js' + V, 'assets/js/fracc-3d.js' + V, 'assets/js/fracc-video.js' + V, 'assets/js/fracc.js' + V, 'assets/js/fracc-ejemplo.js' + V, 'assets/js/vendor/clipper.js' + V, 'assets/js/azotea.js' + V, 'assets/js/azotea3d.js' + V,
  'assets/js/plataforma.js' + V, 'pwa.js' + V,
  'assets/fonts/montserrat.woff2', 'assets/fonts/inter.woff2',
  'assets/img/logo-mark.svg', 'assets/img/isotipo.svg', 'assets/img/logo-circular.svg', 'assets/img/hero-residencia.svg',
  'assets/img/app/icon-96.png', 'assets/img/app/icon-192.png', 'assets/img/app/icon-512.png',
  'assets/img/app/maskable-192.png', 'assets/img/app/maskable-512.png', 'assets/img/app/apple-180.png'
];

// Aplicación fuera de línea (portal › Dirección): solo en los dispositivos donde se activó se guarda TODO el programa.
// La marca es una caché vacía; cada versión nueva vuelve a guardar el paquete completo antes de reemplazar a la anterior.
const MARCA = 'rinovaia-fuera-de-linea';
const PAGINAS = ['acceso.html', 'interno.html', 'app.html', 'catalogo.html', 'distribuidores.html', 'instalar.html'];
const APARTE = [ // lo que las páginas cargan solo cuando se usa
  'assets/js/vendor/three.min.js?v=0.160.1', 'assets/js/vendor/leaflet/leaflet.js', 'assets/js/vendor/leaflet/leaflet.css',
  'assets/js/vendor/pdfjs/pdf.min.js', 'assets/js/vendor/pdfjs/pdf.worker.min.js', 'assets/js/xlsx-lite.js',
  'assets/img/isotipo-plata.svg', 'assets/img/isotipo-blanco.svg', 'assets/img/isotipo-claro.svg', 'assets/img/isotipo-negro.svg', 'assets/manual/portada.jpg', 'assets/datos/catalogo-base.json'
];
async function paquete(aviso) {
  const c = await caches.open(VERSION), lista = new Set(PRECACHE.concat(APARTE));
  for (const p of PAGINAS) {
    const r = await fetch(p, { cache: 'reload' });
    if (!r.ok) throw new Error(p);
    const html = await r.clone().text();
    await c.put(p, r);
    // Los archivos que pide cada página, con su misma versión (las pantallas de inicio de iOS las guarda el sistema)
    for (const m of html.matchAll(/(?:src|href)="((?:assets\/|pwa\.js|manifest)[^"#]+?\.?(?:js|css|svg|png|jpg|webp|woff2|webmanifest)(?:\?[^"]*)?)"/g)) if (!/\/splash-/.test(m[1])) lista.add(m[1]);
  }
  const todo = [...lista].filter((u) => !PAGINAS.includes(u)); let n = 0; const de = todo.length;
  const uno = async () => {
    while (todo.length) {
      const u = todo.shift();
      if (!(await c.match(u))) { const r = await fetch(u); if (!r.ok) throw new Error(u); await c.put(u, r); }
      n++; if (aviso) aviso(n, de);
    }
  };
  await Promise.all([uno(), uno(), uno(), uno()]);
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(PRECACHE)).then(() => caches.has(MARCA)).then((si) => si && paquete()).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== MARCA).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// La página puede pedir activar ya la versión nueva.
self.addEventListener('message', (e) => {
  if (e.data === 'skipWaiting') self.skipWaiting();
  if (e.data && e.data.t === 'paquete') {
    const p = e.ports[0];
    e.waitUntil(paquete((n, de) => p.postMessage({ n, de })).then(() => caches.open(MARCA)).then(() => p.postMessage({ listo: true }), (x) => p.postMessage({ error: x.message })));
  }
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // API y Supabase siempre en vivo
  // Video y audio (manual de uso, video Nosotros) van directo a la red: piden por rangos (Range) y no se guardan en caché
  if (req.headers.has('range') || /\.(mp4|mp3|webm)$/i.test(url.pathname)) return;

  const isPage = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  if (isPage) {
    // Páginas: red primero, caché si no hay internet
    const guardada = () => caches.match(req, { ignoreSearch: true });
    const red = fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    });
    // Con señal muy mala no se queda en blanco: a los 6 s abre la copia, si hay
    const lenta = new Promise((ok) => setTimeout(ok, 6000)).then(guardada).then((r) => r || red);
    e.respondWith(Promise.race([red, lenta]).catch(() => guardada().then((r) => r || caches.match('offline.html'))));
    return;
  }
  // Recursos estáticos: caché primero
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
    return res;
  }).catch(async (x) => (await caches.match(req, { ignoreSearch: true })) || Promise.reject(x))));
});
