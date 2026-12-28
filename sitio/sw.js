/* RINOVAIA — service worker. Cada cambio de este archivo sube VERSION. */
const VERSION = 'rinovaia-v82';
// Debe coincidir con el ?v= de los HTML: la CDN de Hostinger guarda JS y CSS 30 días por URL.
const V = '?v=20261264';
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

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// La página puede pedir activar ya la versión nueva.
self.addEventListener('message', (e) => { if (e.data === 'skipWaiting') self.skipWaiting(); });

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
    e.respondWith(fetch(req).then((res) => {
      const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('offline.html'))));
    return;
  }
  // Recursos estáticos: caché primero
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
    return res;
  })));
});
