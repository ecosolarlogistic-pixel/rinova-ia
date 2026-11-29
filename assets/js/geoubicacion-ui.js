/* RINOVAIA — Ventana «Ubicación de la construcción» (para cualquier proyecto).
   Se abre desde Proyecto (junto a Estado y Ciudad) y desde «Fachada detallada desde una foto real».
   Formas de ubicar: GPS de la foto, buscar dirección o lugar, «Usar mi ubicación», pegar coordenadas o un enlace
   de Google Maps, o tocar el mapa. En el mapa también se marca hacia dónde mira la fachada.
   Al guardar: p.geo, estado y ciudad del catálogo (si está en México) y clima del último año. */
(function () {
  'use strict';
  var E = window.RinovaEstudio, G = window.RinovaGeo, PR = window.RinovaProyecto;
  if (!E || !G) return;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var esc = E.esc, dlg = null, map = null, pin = null, arrow = null, face = null, modo = 'pin', draft = null, fotoGps = null, layers = {};

  /* ---------- Leaflet bajo demanda (incluido en el sitio, sin CDN) ---------- */
  var lfp = null;
  function leaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (lfp) return lfp;
    lfp = new Promise(function (ok, ko) {
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'assets/js/vendor/leaflet/leaflet.css'; document.head.appendChild(l);
      var s = document.createElement('script'); s.src = 'assets/js/vendor/leaflet/leaflet.js';
      s.onload = function () { window.L ? ok(window.L) : ko(new Error('leaflet')); }; s.onerror = function () { lfp = null; ko(new Error('leaflet')); };
      document.head.appendChild(s);
    });
    return lfp;
  }

  function build() {
    dlg = document.createElement('dialog'); dlg.id = 'dlgGeo'; dlg.className = 'ex-dlg gx-dlg'; dlg.setAttribute('aria-labelledby', 'gxTitle');
    dlg.innerHTML =
      '<div class="ex-in">' +
      '<header class="ex-hd"><img src="assets/img/isotipo.svg" alt="" class="ex-iso" width="34" height="34">' +
      '<div class="ex-ttl"><p class="ex-eyebrow">Geoubicación</p><h3 id="gxTitle">Ubicación de la construcción</h3></div>' +
      '<button type="button" class="ex-x" data-gx-close aria-label="Cerrar">×</button></header>' +
      '<div class="gx-body">' +
      '<section class="gx-mapw" aria-label="Mapa">' +
      '<div class="gx-maptools"><div class="seg" role="group" aria-label="Qué marcar en el mapa" id="gxModo"><button type="button" data-v="pin" aria-pressed="true">Ubicar construcción</button><button type="button" data-v="rumbo" aria-pressed="false">Hacia dónde mira la fachada</button></div>' +
      '<div class="seg" role="group" aria-label="Tipo de mapa" id="gxCapa"><button type="button" data-v="sat" aria-pressed="true">Satélite</button><button type="button" data-v="calles" aria-pressed="false">Calles</button></div></div>' +
      '<div class="gx-map" id="gxMap"><p class="gx-maptxt" id="gxMapTxt">Cargando mapa…</p></div>' +
      '<p class="gx-tip" id="gxTip">Toca el mapa sobre la construcción para ubicarla. Después elige «Hacia dónde mira la fachada» y toca la calle frente a ella.</p>' +
      '</section>' +
      '<section class="gx-side">' +
      '<div class="gx-foto" id="gxFoto" hidden></div>' +
      '<form class="gx-search" id="gxSearch" role="search"><label class="sr" for="gxQ">Buscar dirección o lugar</label>' +
      '<input class="input" id="gxQ" type="search" placeholder="Dirección, lugar o coordenadas" autocomplete="off">' +
      '<button type="submit" class="btn btn-ink btn-sm">Buscar</button></form>' +
      '<ul class="gx-res" id="gxRes" aria-live="polite"></ul>' +
      '<button type="button" class="btn btn-ghost btn-sm gx-me" id="gxMe"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="7.5"/></svg>Usar mi ubicación actual</button>' +
      '<div class="field"><label for="gxCoord">Coordenadas (lat, long) o enlace de Google Maps</label><input class="input" id="gxCoord" placeholder="21.1229, -101.6810" autocomplete="off"></div>' +
      '<div class="gx-rumbo"><div class="field"><label for="gxDir">La fachada principal mira hacia</label><select class="input" id="gxDir"><option value="">Sin definir</option>' +
      ['Norte', 'Noreste', 'Este', 'Sureste', 'Sur', 'Suroeste', 'Oeste', 'Noroeste'].map(function (n, i) { return '<option value="' + i * 45 + '">' + n + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="gxDeg">Rumbo (°)</label><input class="input num" id="gxDeg" type="number" min="0" max="359" step="1" placeholder="—"></div></div>' +
      '<div class="gx-sum" id="gxSum" aria-live="polite"></div>' +
      '</section></div>' +
      '<footer class="ex-ft"><p>La búsqueda y el mapa usan OpenStreetMap; el clima, Open-Meteo. Tus fotos no se suben a ningún servidor.</p>' +
      '<span class="gx-acts"><button type="button" class="btn btn-text btn-sm" id="gxDel">Quitar ubicación</button><button type="button" class="btn btn-ghost btn-sm" data-gx-close>Cancelar</button><button type="button" class="btn btn-gold btn-sm" id="gxSave">Guardar ubicación</button></span></footer>' +
      '</div>';
    document.body.appendChild(dlg);
    dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('[data-gx-close]')) dlg.close(); });
    $('#gxSearch', dlg).addEventListener('submit', function (e) { e.preventDefault(); search(); });
    $('#gxRes', dlg).addEventListener('click', function (e) { var b = e.target.closest('[data-i]'); if (!b) return; var r = results[+b.dataset.i]; setPoint(r.lat, r.lng, 'busqueda', r.lugar, r.address); });
    $('#gxMe', dlg).addEventListener('click', locateMe);
    $('#gxCoord', dlg).addEventListener('change', function () { var v = this.value; if (shortLink(v)) { linkCorto(v); return; } var g = G.parse(v); if (g) setPoint(g.lat, g.lng, 'manual'); else if (v.trim()) E.toast('No reconocí esas coordenadas. Ejemplo: 21.1229, -101.6810'); });
    $('#gxDir', dlg).addEventListener('change', function () { setRumbo(this.value === '' ? null : +this.value); });
    $('#gxDeg', dlg).addEventListener('change', function () { setRumbo(this.value === '' ? null : G.norm360(+this.value)); });
    $('#gxModo', dlg).addEventListener('click', function (e) { var b = e.target.closest('[data-v]'); if (b) setModo(b.dataset.v); });
    $('#gxCapa', dlg).addEventListener('click', function (e) { var b = e.target.closest('[data-v]'); if (b) setCapa(b.dataset.v); });
    $('#gxSave', dlg).addEventListener('click', save);
    $('#gxDel', dlg).addEventListener('click', function () { remove(); dlg.close(); });
  }

  /* ---------- Mapa ---------- */
  function initMap() {
    return leaflet().then(function (L) {
      $('#gxMapTxt', dlg).hidden = true;
      if (map) { map.invalidateSize(); return; }
      map = L.map($('#gxMap', dlg), { zoomControl: true, attributionControl: true }).setView([23.6, -102.5], 5);
      layers.sat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Imágenes © Esri, Maxar, Earthstar Geographics' });
      layers.calles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© colaboradores de OpenStreetMap' });
      layers.sat.addTo(map);
      map.on('click', function (e) {
        if (modo === 'rumbo' && draft && G.valid(draft)) { setRumbo(bearing(draft, { lat: e.latlng.lat, lng: e.latlng.lng })); return; }
        setPoint(e.latlng.lat, e.latlng.lng, 'mapa');
      });
    }).catch(function () { $('#gxMapTxt', dlg).hidden = false; $('#gxMapTxt', dlg).textContent = 'No se pudo cargar el mapa (¿sin internet?). Puedes buscar, usar tu ubicación o escribir coordenadas.'; });
  }
  function setCapa(v) {
    dlg.querySelectorAll('#gxCapa button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.v === v); });
    if (!map) return; Object.keys(layers).forEach(function (k) { if (map.hasLayer(layers[k])) map.removeLayer(layers[k]); }); layers[v].addTo(map);
  }
  function setModo(v) {
    if (v === 'rumbo' && !(draft && G.valid(draft))) { E.toast('Primero ubica la construcción.'); v = 'pin'; }
    modo = v; dlg.querySelectorAll('#gxModo button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.v === v); });
    $('#gxTip', dlg).textContent = v === 'rumbo' ? 'Toca la calle o la plaza frente a la fachada principal: la flecha marca hacia dónde mira.' : 'Toca el mapa sobre la construcción para ubicarla. Puedes arrastrar el marcador para afinar.';
  }
  function bearing(a, b) {
    var p1 = a.lat * Math.PI / 180, p2 = b.lat * Math.PI / 180, dl = (b.lng - a.lng) * Math.PI / 180;
    return G.norm360(Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) * 180 / Math.PI);
  }
  function offset(g, deg, m) { var d = deg * Math.PI / 180; return [g.lat + m * Math.cos(d) / 111320, g.lng + m * Math.sin(d) / (111320 * Math.cos(g.lat * Math.PI / 180))]; }
  function drawMap(fly) {
    if (!map || !window.L || !draft || !G.valid(draft)) return;
    var L = window.L, ll = [draft.lat, draft.lng];
    if (!pin) {
      pin = L.marker(ll, { draggable: true, icon: L.divIcon({ className: 'gx-pin', html: '<span></span>', iconSize: [28, 28], iconAnchor: [14, 28] }), title: 'Construcción' }).addTo(map);
      pin.on('dragend', function () { var q = pin.getLatLng(); setPoint(q.lat, q.lng, 'mapa'); });
    } else pin.setLatLng(ll);
    if (arrow) { map.removeLayer(arrow); arrow = null; } if (face) { map.removeLayer(face); face = null; }
    if (draft.rumbo != null) {
      arrow = L.polyline([ll, offset(draft, draft.rumbo, 45)], { color: '#D4AF37', weight: 4 }).addTo(map);
      face = L.polyline([offset(draft, draft.rumbo - 90, 14), offset(draft, draft.rumbo + 90, 14)], { color: '#0B1F33', weight: 6 }).addTo(map);
    }
    if (fly) map.setView(ll, Math.max(map.getZoom(), 18));
  }

  /* ---------- Formas de ubicar ---------- */
  var results = [];
  // Enlaces cortos de Google Maps (maps.app.goo.gl): el navegador no puede abrirlos; los resuelve RINOVAIA AI en el servidor
  function shortLink(v) { return /^\s*https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/kgs)\//i.test(v || ''); }
  function linkCorto(v) {
    var ul = $('#gxRes', dlg); ul.innerHTML = '<li class="muted">Abriendo el enlace de Google Maps…</li>';
    var r = window.RinovaIA && window.RinovaIA.resolveMapLink;
    (r ? r(v.trim()) : Promise.reject(new Error('sin servidor'))).then(function (j) {
      if (!j || !G.valid(j)) throw new Error('sin coordenadas');
      ul.innerHTML = ''; setPoint(j.lat, j.lng, 'enlace');
    }).catch(function () { ul.innerHTML = '<li class="muted">No se pudo abrir el enlace corto. Ábrelo en Google Maps, mantén presionado el lugar y copia las coordenadas (o el enlace largo) aquí.</li>'; });
  }
  function search() {
    var q = $('#gxQ', dlg).value.trim(); if (!q) return;
    if (shortLink(q)) { linkCorto(q); return; }
    var ul = $('#gxRes', dlg); ul.innerHTML = '<li class="muted">Buscando…</li>';
    G.buscar(q).then(function (r) {
      results = r;
      if (!r.length) { ul.innerHTML = '<li class="muted">Sin resultados. Prueba con calle, colonia y ciudad.</li>'; return; }
      if (r.length === 1 && r[0].tipo === 'coordenadas') { ul.innerHTML = ''; setPoint(r[0].lat, r[0].lng, 'manual'); return; }
      ul.innerHTML = r.map(function (x, i) { return '<li><button type="button" data-i="' + i + '">' + esc(x.lugar) + '</button></li>'; }).join('');
    }).catch(function () { ul.innerHTML = '<li class="muted">No se pudo buscar en este momento. Escribe coordenadas o toca el mapa.</li>'; });
  }
  function locateMe() {
    if (!navigator.geolocation) { E.toast('Tu navegador no permite obtener la ubicación.'); return; }
    var b = $('#gxMe', dlg); b.disabled = true;
    navigator.geolocation.getCurrentPosition(function (pos) {
      b.disabled = false;
      setPoint(pos.coords.latitude, pos.coords.longitude, 'dispositivo', null, null, { precision: Math.round(pos.coords.accuracy || 0), alt: pos.coords.altitude });
      if (pos.coords.heading != null && isFinite(pos.coords.heading) && draft.rumbo == null) E.toast('Ubicación del dispositivo ±' + Math.round(pos.coords.accuracy) + ' m.');
    }, function (err) {
      b.disabled = false;
      E.toast(err && err.code === 1 ? 'Permite el acceso a la ubicación en tu navegador para usar esta opción.' : 'No se pudo obtener tu ubicación. Intenta de nuevo o búscala.');
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }
  var seq = 0;
  function setPoint(lat, lng, fuente, lugar, address, extra) {
    draft = Object.assign({}, draft || {}, { lat: lat, lng: lng, fuente: fuente, lugar: lugar || '', address: address || null }, extra || {});
    if (!(extra && extra.alt != null)) delete draft.alt;
    delete draft.clima;
    $('#gxCoord', dlg).value = lat.toFixed(6) + ', ' + lng.toFixed(6);
    $('#gxRes', dlg).innerHTML = '';
    drawMap(true); summary();
    var my = ++seq;
    if (!lugar || !address) G.inversa(lat, lng).then(function (r) { if (my !== seq) return; draft.lugar = r.lugar; draft.address = r.address; summary(); }).catch(function () { });
    G.clima(lat, lng).then(function (c) { if (my !== seq) return; draft.clima = c; summary(); }).catch(function () { });
  }
  function setRumbo(v) {
    if (!draft) draft = {};
    draft.rumbo = v == null || !isFinite(v) ? null : Math.round(G.norm360(v));
    if (draft.rumbo != null && draft.fuente && draft.rumboFuente !== 'foto') draft.rumboFuente = 'manual';
    syncRumbo(); drawMap(false); summary();
  }
  function syncRumbo() {
    var r = draft && draft.rumbo; $('#gxDeg', dlg).value = r == null ? '' : r;
    $('#gxDir', dlg).value = r == null ? '' : String(Math.round(r / 45) % 8 * 45);
  }
  function summary() {
    var el = $('#gxSum', dlg);
    if (!draft || !G.valid(draft)) { el.innerHTML = '<p class="muted">Aún sin ubicación.</p>'; return; }
    var m = G.matchLoc(draft.address, draft.lat), loc = m ? PR.loc(m.state, m.city) : null, a = draft.rumbo != null ? G.asoleamiento(draft.lat, draft.rumbo) : null;
    el.innerHTML = '<p><b>' + esc(draft.lugar || 'Ubicación marcada') + '</b><br><small>' + G.fmt(draft) + (draft.precision ? ' · ±' + draft.precision + ' m' : '') + ' · ' + fuenteTxt(draft.fuente) + '</small></p>' +
      (loc ? '<p class="gx-chip">Se usará ' + esc(loc.name) + (m.exacta ? '' : ' (ciudad más cercana del catálogo)') + ' · zona sísmica ' + esc(loc.zone.toLowerCase()) + '</p>' : draft.address && draft.address.country_code && draft.address.country_code !== 'mx' ? '<p class="gx-chip">Fuera de México: se usa la latitud exacta; la normativa sigue la ciudad elegida en el proyecto.</p>' : '') +
      (a ? '<p class="gx-chip">Fachada hacia el ' + G.dirName(draft.rumbo).toLowerCase() + ' (' + draft.rumbo + '°) · ' + fmtH(a.dias[0].horas) + ' de sol en junio, ' + fmtH(a.dias[2].horas) + ' en diciembre</p>' : '<p class="muted"><small>Agrega hacia dónde mira la fachada para calcular su asoleamiento.</small></p>') +
      (draft.clima ? '<p class="gx-chip">' + esc(draft.clima.tipo) + ' · media ' + draft.clima.media + ' °C · ' + draft.clima.lluvia + ' mm/año' + (draft.clima.alt != null ? ' · ' + draft.clima.alt + ' msnm' : '') + '</p>' : '');
  }
  function fmtH(h) { return (Math.round(h * 10) / 10).toLocaleString('es-MX') + ' h'; }
  function fuenteTxt(f) { return { foto: 'GPS de la foto', busqueda: 'búsqueda', dispositivo: 'ubicación del dispositivo', mapa: 'marcada en el mapa', manual: 'coordenadas', enlace: 'enlace de Google Maps' }[f] || 'ubicación'; }

  /* ---------- Guardar en el proyecto ---------- */
  function commitGeo(g, quiet) {
    var p = E.project();
    p.geo = { lat: +g.lat.toFixed(6), lng: +g.lng.toFixed(6), alt: g.alt != null ? Math.round(g.alt) : (g.clima && g.clima.alt != null ? g.clima.alt : null), rumbo: g.rumbo != null ? g.rumbo : null, rumboFuente: g.rumboFuente || null,
      fuente: g.fuente || 'manual', lugar: g.lugar || '', precision: g.precision || null, clima: g.clima || null, at: Date.now() };
    var m = G.matchLoc(g.address, g.lat), extra = {};
    if (m) { extra.state = m.state; extra.city = m.city; p.geo.ciudadExacta = m.exacta; }
    E.apply(extra); E.refresh();
    document.dispatchEvent(new CustomEvent('rinova:geo', { detail: p.geo }));
    if (!quiet) E.toast('Ubicación guardada' + (m ? ': ' + PR.loc(m.state, m.city).name : '') + '. Sol, clima y planos usan la ubicación exacta.');
    // completa clima y dirección si aún no llegaban
    if (!p.geo.clima) G.clima(p.geo.lat, p.geo.lng).then(function (c) { var q = E.project(); if (q.geo && q.geo.at === p.geo.at) { q.geo.clima = c; if (q.geo.alt == null) q.geo.alt = c.alt; E.refresh(); document.dispatchEvent(new CustomEvent('rinova:geo', { detail: q.geo })); } }).catch(function () { });
    if (!p.geo.lugar || !g.address) G.inversa(p.geo.lat, p.geo.lng).then(function (r) {
      var q = E.project(); if (!(q.geo && q.geo.at === p.geo.at)) return;
      q.geo.lugar = q.geo.lugar || r.lugar; var mm = !m && G.matchLoc(r.address, q.geo.lat);
      if (mm) { q.geo.ciudadExacta = mm.exacta; E.apply({ state: mm.state, city: mm.city }); }
      E.refresh(); document.dispatchEvent(new CustomEvent('rinova:geo', { detail: q.geo }));
    }).catch(function () { });
  }
  function save() {
    if (!draft || !G.valid(draft)) { E.toast('Ubica la construcción: busca, usa tu ubicación, pega coordenadas o toca el mapa.'); return; }
    commitGeo(draft); dlg.close();
  }
  function remove() { delete E.project().geo; E.refresh(); document.dispatchEvent(new CustomEvent('rinova:geo', { detail: null })); E.toast('Ubicación exacta retirada: se usa la ciudad del proyecto.'); }

  /* Abre la ventana. o.foto = lectura EXIF de la última foto (lat, lng, camaraRumbo…) */
  function open(o) {
    o = o || {};
    if (!dlg) build();
    var g = E.project().geo;
    draft = g ? Object.assign({}, g) : null; fotoGps = o.foto || fotoGps; results = []; seq++;
    $('#gxRes', dlg).innerHTML = ''; $('#gxQ', dlg).value = ''; $('#gxCoord', dlg).value = draft ? draft.lat.toFixed(6) + ', ' + draft.lng.toFixed(6) : '';
    $('#gxDel', dlg).hidden = !g;
    var f = $('#gxFoto', dlg);
    if (fotoGps && G.valid(fotoGps)) {
      f.hidden = false;
      f.innerHTML = '<p><b>La foto trae GPS</b><br><small>' + G.fmt(fotoGps) + (fotoGps.camaraRumbo != null ? ' · cámara apuntando al ' + G.dirName(fotoGps.camaraRumbo).toLowerCase() : '') + '</small></p><button type="button" class="btn btn-gold btn-sm" id="gxUseFoto">Usar</button>';
      $('#gxUseFoto', dlg).onclick = function () { usarFoto(fotoGps, false); };
    } else if (o.fotoSinGps) {
      f.hidden = false; f.innerHTML = '<p><small>La foto no trae GPS (las fotos de WhatsApp o descargadas de internet lo pierden). Ubica la construcción con la búsqueda o el mapa.</small></p>';
    } else f.hidden = true;
    syncRumbo(); setModo('pin'); summary();
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    initMap().then(function () { if (map) { map.invalidateSize(); if (draft && G.valid(draft)) drawMap(true); else { var c = PR.loc(E.project().state, E.project().city); map.setView([c.lat, -102.5], 5); } } });
    setTimeout(function () { if (map) map.invalidateSize(); }, 250);
  }
  // GPS de la foto: la construcción queda frente a la cámara, así que la fachada mira en sentido contrario a la toma
  function usarFoto(x, quiet) {
    var g = { lat: x.lat, lng: x.lng, alt: x.alt, fuente: 'foto' };
    if (x.camaraRumbo != null) { g.rumbo = Math.round(G.norm360(x.camaraRumbo + 180)); g.rumboFuente = 'foto'; }
    else { var old = E.project().geo; if (old && old.rumbo != null) { g.rumbo = old.rumbo; g.rumboFuente = old.rumboFuente; } }
    if (dlg && dlg.open) { draft = Object.assign({}, draft || {}, g); syncRumbo(); setPoint(g.lat, g.lng, 'foto', null, null, { alt: g.alt }); return; }
    commitGeo(g, quiet);
  }

  /* ---------- Resumen en Proyecto (junto a Estado y Ciudad) ---------- */
  function formUI() {
    var b = $('#pGeoBtn'), t = $('#pGeoTxt'); if (!b) return;
    var g = E.project().geo;
    b.lastChild.textContent = g ? 'Cambiar ubicación' : 'Ubicación exacta';
    t.textContent = g ? (g.lugar ? g.lugar.split(',').slice(0, 3).join(',') + ' · ' : '') + G.fmt(g) + (g.rumbo != null ? ' · fachada al ' + G.dirName(g.rumbo).toLowerCase() : '') : 'Opcional: GPS de una foto, dirección, tu ubicación o el mapa.';
  }
  var pb = $('#pGeoBtn'); if (pb) pb.addEventListener('click', function () { open(); });
  document.addEventListener('rinova:change', formUI);
  document.addEventListener('rinova:geo', formUI);
  formUI();

  window.RinovaGeoUI = { open: open, usarFoto: usarFoto, commit: commitGeo, remove: remove };
})();
