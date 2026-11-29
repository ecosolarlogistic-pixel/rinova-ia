/* RINOVAIA — Geoubicación del proyecto.
   Sirve para cualquier proyecto: ubica la construcción con el GPS de la foto (EXIF), buscando una dirección,
   con la ubicación del dispositivo, pegando coordenadas o un enlace de Google Maps, o marcándola en el mapa.
   También guarda hacia dónde mira la fachada (rumbo, 0° = norte) para calcular su asoleamiento.
   Con la ubicación el Estudio usa la latitud exacta (sol, render, energía), elige estado y ciudad, consulta el clima
   del último año y se la pasa a RINOVAIA AI para que la lectura de la foto sea más acertada.
   Datos: p.geo = { lat, lng, alt, rumbo, fuente, lugar, estado, ciudad, clima, at }.
   Servicios externos (solo cuando el usuario ubica): OpenStreetMap Nominatim (búsqueda), teselas de OpenStreetMap
   y Esri (mapa), Open-Meteo (clima). Las fotos nunca salen del navegador por este módulo. */
(function (global) {
  'use strict';
  var D2R = Math.PI / 180;
  var NOMINATIM = 'https://nominatim.openstreetmap.org/';
  var DIRS = ['Norte', 'Noreste', 'Este', 'Sureste', 'Sur', 'Suroeste', 'Oeste', 'Noroeste'];
  var DIRS_C = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];

  function norm360(a) { a = a % 360; return a < 0 ? a + 360 : a; }
  function dirName(a) { return DIRS[Math.round(norm360(a) / 45) % 8]; }
  function dirShort(a) { return DIRS_C[Math.round(norm360(a) / 45) % 8]; }
  function valid(g) { return !!g && isFinite(g.lat) && isFinite(g.lng) && Math.abs(g.lat) <= 90 && Math.abs(g.lng) <= 180; }
  function fmt(g) { return Math.abs(g.lat).toFixed(5) + '° ' + (g.lat >= 0 ? 'N' : 'S') + ', ' + Math.abs(g.lng).toFixed(5) + '° ' + (g.lng >= 0 ? 'E' : 'O'); }

  /* ---------- GPS de la foto (EXIF de JPEG) ---------- */
  function exif(buf) {
    try {
      var v = new DataView(buf);
      if (v.byteLength < 12 || v.getUint16(0) !== 0xFFD8) return null;
      var o = 2;
      while (o + 4 < v.byteLength) {
        var m = v.getUint16(o); if ((m & 0xFF00) !== 0xFF00) return null;
        var len = v.getUint16(o + 2);
        if (m === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) return tiff(v, o + 10);
        if (m === 0xFFDA) return null;
        o += 2 + len;
      }
    } catch (e) { }
    return null;
  }
  function tiff(v, t) {
    var le = v.getUint16(t) === 0x4949;
    function u16(p) { return v.getUint16(p, le); } function u32(p) { return v.getUint32(p, le); }
    var SZ = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
    function read(type, cnt, p) {
      if (type === 2) { var s = ''; for (var i = 0; i < cnt && p + i < v.byteLength; i++) { var c = v.getUint8(p + i); if (!c) break; s += String.fromCharCode(c); } return s; }
      var out = [];
      for (var j = 0; j < Math.min(cnt, 16); j++) {
        if (type === 3) out.push(u16(p + j * 2));
        else if (type === 4) out.push(u32(p + j * 4));
        else if (type === 5 || type === 10) { var a = type === 10 ? v.getInt32(p + j * 8, le) : u32(p + j * 8), b = type === 10 ? v.getInt32(p + j * 8 + 4, le) : u32(p + j * 8 + 4); out.push(b ? a / b : 0); }
        else out.push(v.getUint8(p + j));
      }
      return cnt === 1 ? out[0] : out;
    }
    function ifd(p) {
      var n = u16(p), r = {};
      for (var i = 0; i < n; i++) {
        var e = p + 2 + i * 12, tag = u16(e), type = u16(e + 2), cnt = u32(e + 4), size = (SZ[type] || 1) * cnt;
        var dp = size > 4 ? t + u32(e + 8) : e + 8;
        if (dp + Math.min(size, 128) <= v.byteLength) r[tag] = read(type, cnt, dp);
      }
      return r;
    }
    var i0 = ifd(t + u32(t + 4)), res = {};
    if (i0[0x8769]) { var ex = ifd(t + i0[0x8769]); if (ex[0x9003]) res.fecha = ex[0x9003]; }
    if (!res.fecha && i0[0x0132]) res.fecha = i0[0x0132];
    if (i0[0x010F] || i0[0x0110]) res.camara = ((i0[0x010F] || '') + ' ' + (i0[0x0110] || '')).trim();
    if (i0[0x8825]) {
      var g = ifd(t + i0[0x8825]);
      var dms = function (a) { return Array.isArray(a) ? a[0] + (a[1] || 0) / 60 + (a[2] || 0) / 3600 : +a; };
      if (g[2] && g[4]) {
        res.lat = dms(g[2]) * (/S/i.test(g[1]) ? -1 : 1);
        res.lng = dms(g[4]) * (/W/i.test(g[3]) ? -1 : 1);
        if (!valid(res) || (res.lat === 0 && res.lng === 0)) { delete res.lat; delete res.lng; }
      }
      if (g[6] != null && isFinite(g[6])) res.alt = g[6] * (g[5] === 1 ? -1 : 1);
      if (g[17] != null && isFinite(g[17])) { res.camaraRumbo = norm360(g[17]); res.rumboRef = g[16] === 'M' ? 'magnético' : 'verdadero'; }
    }
    return res;
  }
  function fromFile(file) {
    return new Promise(function (ok) {
      if (!file || !file.slice) return ok(null);
      var r = new FileReader();
      r.onload = function () { ok(exif(r.result)); };
      r.onerror = function () { ok(null); };
      r.readAsArrayBuffer(file.slice(0, 256 * 1024));
    });
  }

  /* ---------- Coordenadas escritas o pegadas: «21.12, -101.68», grados-minutos-segundos o enlace de Google Maps ---------- */
  function parse(txt) {
    var s = String(txt || '').trim(); if (!s) return null;
    var m = s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || s.match(/[?&](?:q|ll|query|destination)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/i);
    if (m) return chk(+m[1], +m[2]);
    var re = /(\d+(?:\.\d+)?)\s*[°º]\s*(?:(\d+(?:\.\d+)?)\s*['′]\s*)?(?:(\d+(?:\.\d+)?)\s*(?:["″]|''))?\s*([NSEWO])/gi, parts = [], k;
    while ((k = re.exec(s))) parts.push({ v: (+k[1] + (+k[2] || 0) / 60 + (+k[3] || 0) / 3600) * (/[SWO]/i.test(k[4]) ? -1 : 1), ns: /[NS]/i.test(k[4]) });
    if (parts.length === 2) { var la = parts[0].ns ? parts[0] : parts[1], lo = parts[0].ns ? parts[1] : parts[0]; return chk(la.v, lo.v); }
    var n = s.replace(/[()]/g, ' ').match(/-?\d+(?:\.\d+)?/g);
    if (n && n.length === 2 && /\./.test(s)) return chk(+n[0], +n[1]);
    return null;
  }
  function chk(lat, lng) { var g = { lat: lat, lng: lng }; return valid(g) ? g : null; }

  /* ---------- Sol: posición y asoleamiento de la fachada (hora solar) ---------- */
  function sun(lat, doy, h) {
    var decl = 23.44 * Math.sin(2 * Math.PI * (284 + doy) / 365) * D2R, H = (h - 12) * 15 * D2R, phi = lat * D2R;
    var sEl = Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(H);
    var el = Math.asin(Math.max(-1, Math.min(1, sEl)));
    var az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(decl) * Math.cos(phi)) / D2R + 180;
    return { el: el / D2R, az: norm360(az) };
  }
  var DIAS = [{ k: 'jun', n: 'Junio (solsticio)', doy: 172, c: '#C99A2E' }, { k: 'eq', n: 'Marzo y septiembre', doy: 80, c: '#7C8794' }, { k: 'dic', n: 'Diciembre (solsticio)', doy: 355, c: '#1F3A5F' }];
  function hhmm(h) { var m = Math.round(h * 60); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); }
  function asoleamiento(lat, rumbo) {
    var dias = DIAS.map(function (d) {
      var on = 0, first = null, last = null, pm = 0, maxInc = 0, tot = 0;
      for (var h = 4; h <= 20; h += 1 / 12) {
        var s = sun(lat, d.doy, h); if (s.el <= 0) continue;
        tot += 1 / 12;
        var inc = Math.cos(s.el * D2R) * Math.cos((s.az - rumbo) * D2R);
        if (inc > 0.02) { on += 1 / 12; if (first == null) first = h; last = h; if (h > 13) pm += 1 / 12; maxInc = Math.max(maxInc, inc); }
      }
      return { k: d.k, n: d.n, c: d.c, horas: on, desde: first, hasta: last, tarde: pm, sol: tot, inc: maxInc };
    });
    var prom = (dias[0].horas + 2 * dias[1].horas + dias[2].horas) / 4, tarde = (dias[0].tarde + 2 * dias[1].tarde + dias[2].tarde) / 4;
    var ecuador = lat >= 0 ? 180 : 0, rel = Math.abs(((rumbo - ecuador + 540) % 360) - 180); // 0 = mira al ecuador
    var recs = [], nivel;
    if (prom < 2.2) { nivel = 'bajo'; recs.push('Recibe poco sol directo: luz pareja y fresca, buena para ventanales amplios y talleres.', 'Cuida humedad y musgo en cantera y aplanados; usa selladores transpirables.'); }
    else if (tarde / Math.max(prom, 0.1) > 0.6) { nivel = 'alto'; recs.push('Sol de tarde: es la fachada más caliente. Protege con parteluces verticales, celosías, vegetación o vidrio de control solar.', 'Usa colores claros y materiales de alta inercia (cantera, block macizo) para retrasar el calor.'); }
    else if (tarde / Math.max(prom, 0.1) < 0.35 && prom >= 2.2) { nivel = 'medio'; recs.push('Sol de mañana, el más suave: aprovecha la luz; en verano bastan parteluces verticales delgados o persianas.'); }
    else { nivel = rel < 60 ? 'medio' : 'alto'; }
    if (rel < 60) {
      var vuelo = Math.tan(Math.abs(lat) * D2R);
      recs.push('Mira hacia el ecuador: el sol pega alto al mediodía. Un alero o volado de ' + (Math.round(Math.max(0.25, vuelo) * 100) / 100) + ' m por cada metro de altura de ventana la protege en los equinoccios y deja entrar el sol de invierno.');
    }
    if (Math.abs(lat) < 23.44 && rel > 120) recs.push('Al estar entre los trópicos, en verano el sol también le pega temprano y al atardecer: prevé protección ligera.');
    return { dias: dias, promedio: prom, tarde: tarde, nivel: nivel, recs: recs, rumbo: norm360(rumbo), lat: lat };
  }

  /* Gráfica solar polar (cenit al centro, norte arriba) con la fachada y la mitad de cielo que la ilumina */
  function sunpath(lat, rumbo, o) {
    o = Object.assign({ size: 280, id: 'sp' }, o || {});
    var S = o.size, c = S / 2, R = S / 2 - 26, f = function (n) { return Math.round(n * 10) / 10; };
    function P(el, az) { var r = R * (90 - el) / 90; return [c + r * Math.sin(az * D2R), c - r * Math.cos(az * D2R)]; }
    var out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + S + ' ' + S + '" width="' + S + '" height="' + S + '" role="img" aria-label="Recorrido del sol y orientación de la fachada">'];
    out.push('<circle cx="' + c + '" cy="' + c + '" r="' + R + '" fill="#F7F8FA" stroke="#C9D1DC"/>');
    if (rumbo != null) { // mitad del cielo frente a la fachada
      var a1 = (rumbo - 90) * D2R, a2 = (rumbo + 90) * D2R;
      out.push('<path d="M' + f(c + R * Math.sin(a1)) + ' ' + f(c - R * Math.cos(a1)) + ' A' + R + ' ' + R + ' 0 0 1 ' + f(c + R * Math.sin(a2)) + ' ' + f(c - R * Math.cos(a2)) + ' Z" fill="#D4AF37" fill-opacity=".14"/>');
    }
    [30, 60].forEach(function (e) { out.push('<circle cx="' + c + '" cy="' + c + '" r="' + f(R * (90 - e) / 90) + '" fill="none" stroke="#DDE2EA" stroke-dasharray="3 3"/><text x="' + (c + 3) + '" y="' + f(c - R * (90 - e) / 90 - 3) + '" font-size="8" fill="#8A94A3">' + e + '°</text>'); });
    out.push('<line x1="' + c + '" y1="' + (c - R) + '" x2="' + c + '" y2="' + (c + R) + '" stroke="#E3E7ED"/><line x1="' + (c - R) + '" y1="' + c + '" x2="' + (c + R) + '" y2="' + c + '" stroke="#E3E7ED"/>');
    [['N', 0], ['E', 90], ['S', 180], ['O', 270]].forEach(function (d) { var q = P(-14, d[1]); out.push('<text x="' + f(q[0]) + '" y="' + f(q[1] + 4) + '" text-anchor="middle" font-size="11" font-weight="700" fill="' + (d[0] === 'N' ? '#B23A2E' : '#5B6676') + '">' + d[0] + '</text>'); });
    DIAS.forEach(function (d) {
      var seg = [], segs = [];
      for (var h = 4; h <= 20.01; h += 0.25) {
        var s = sun(lat, d.doy, h);
        if (s.el < 0) { if (seg.length) { segs.push(seg); seg = []; } continue; }
        var lit = rumbo == null || Math.cos((s.az - rumbo) * D2R) > 0.02;
        seg.push({ p: P(s.el, s.az), lit: lit, h: h });
      }
      if (seg.length) segs.push(seg);
      segs.forEach(function (sg) {
        for (var i = 1; i < sg.length; i++) out.push('<line x1="' + f(sg[i - 1].p[0]) + '" y1="' + f(sg[i - 1].p[1]) + '" x2="' + f(sg[i].p[0]) + '" y2="' + f(sg[i].p[1]) + '" stroke="' + d.c + '" stroke-width="' + (sg[i].lit ? 2.6 : 1.2) + '"' + (sg[i].lit ? '' : ' stroke-dasharray="3 3" stroke-opacity=".7"') + ' stroke-linecap="round"/>');
        sg.forEach(function (q) { if (Math.abs(q.h % 3) < 0.01 && d.k === 'jun') out.push('<circle cx="' + f(q.p[0]) + '" cy="' + f(q.p[1]) + '" r="2.4" fill="' + d.c + '"/><text x="' + f(q.p[0]) + '" y="' + f(q.p[1] - 5) + '" text-anchor="middle" font-size="8" fill="#5B6676">' + q.h + 'h</text>'); });
      });
    });
    if (rumbo != null) { // fachada como línea y flecha hacia donde mira
      var t1 = (rumbo - 90) * D2R, L = R * 0.42, ax = c + R * 0.62 * Math.sin(rumbo * D2R), ay = c - R * 0.62 * Math.cos(rumbo * D2R);
      out.push('<line x1="' + f(c - L * Math.sin(t1)) + '" y1="' + f(c + L * Math.cos(t1)) + '" x2="' + f(c + L * Math.sin(t1)) + '" y2="' + f(c - L * Math.cos(t1)) + '" stroke="#0B1F33" stroke-width="5" stroke-linecap="round"/>');
      out.push('<line x1="' + c + '" y1="' + c + '" x2="' + f(ax) + '" y2="' + f(ay) + '" stroke="#0B1F33" stroke-width="1.6" marker-end="url(#' + o.id + 'a)"/>');
      out.push('<defs><marker id="' + o.id + 'a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#0B1F33"/></marker></defs>');
      out.push('<text x="' + f(c + R * 0.75 * Math.sin(rumbo * D2R)) + '" y="' + f(c - R * 0.75 * Math.cos(rumbo * D2R) + 3) + '" text-anchor="middle" font-size="9" font-weight="700" fill="#0B1F33">Fachada</text>');
    }
    out.push('</svg>');
    return out.join('');
  }

  /* ---------- Servicios en línea ---------- */
  function getJSON(url, ms) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null, t = setTimeout(function () { if (ctrl) ctrl.abort(); }, ms || 12000);
    return fetch(url, { signal: ctrl ? ctrl.signal : undefined, headers: { 'Accept-Language': 'es' } })
      .then(function (r) { clearTimeout(t); if (!r.ok) throw new Error('http ' + r.status); return r.json(); });
  }
  function buscar(q) {
    var direct = parse(q); if (direct) return Promise.resolve([{ lat: direct.lat, lng: direct.lng, lugar: fmt(direct), tipo: 'coordenadas' }]);
    return getJSON(NOMINATIM + 'search?format=jsonv2&addressdetails=1&limit=6&accept-language=es&q=' + encodeURIComponent(q)).then(function (a) {
      return (a || []).map(function (x) { return { lat: +x.lat, lng: +x.lon, lugar: x.display_name, tipo: x.type, address: x.address || {} }; }).filter(valid);
    });
  }
  function inversa(lat, lng) {
    return getJSON(NOMINATIM + 'reverse?format=jsonv2&zoom=16&addressdetails=1&accept-language=es&lat=' + lat + '&lon=' + lng).then(function (x) {
      return { lugar: x.display_name || '', address: x.address || {} };
    });
  }
  // Clima real del último año completo (Open-Meteo, reanálisis ERA5): temperaturas, lluvia y altitud
  function clima(lat, lng) {
    var y = new Date().getFullYear() - 1;
    var url = 'https://archive-api.open-meteo.com/v1/archive?latitude=' + lat.toFixed(4) + '&longitude=' + lng.toFixed(4) + '&start_date=' + y + '-01-01&end_date=' + y + '-12-31&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto';
    return getJSON(url, 20000).then(function (j) {
      var d = j.daily || {}, mx = d.temperature_2m_max || [], mn = d.temperature_2m_min || [], pr = d.precipitation_sum || [];
      if (!mx.length) throw new Error('sin datos');
      var mon = {}; (d.time || []).forEach(function (t, i) { var m = +t.slice(5, 7); (mon[m] = mon[m] || { x: [], n: [] }); if (mx[i] != null) mon[m].x.push(mx[i]); if (mn[i] != null) mon[m].n.push(mn[i]); });
      var avg = function (a) { return a.length ? a.reduce(function (s, v) { return s + v; }, 0) / a.length : NaN; };
      var mxM = Object.keys(mon).map(function (k) { return avg(mon[k].x); }), mnM = Object.keys(mon).map(function (k) { return avg(mon[k].n); });
      var media = (avg(mx.filter(isFinite)) + avg(mn.filter(isFinite))) / 2, lluvia = pr.reduce(function (s, v) { return s + (v || 0); }, 0);
      var c = { anio: y, media: r1(media), maxCalida: r1(Math.max.apply(null, mxM)), minFria: r1(Math.min.apply(null, mnM)), lluvia: Math.round(lluvia), alt: j.elevation != null ? Math.round(j.elevation) : null };
      c.tipo = (c.media >= 24 ? 'Cálido' : c.media >= 18 ? 'Semicálido' : c.media >= 12 ? 'Templado' : 'Frío') + (c.lluvia < 400 ? ' seco' : c.lluvia < 800 ? ' semiseco' : c.lluvia > 1500 ? ' húmedo' : ' subhúmedo');
      c.recs = recsClima(c);
      return c;
    });
  }
  function r1(v) { return Math.round(v * 10) / 10; }
  function recsClima(c) {
    var r = [];
    if (c.maxCalida >= 32) r.push('Máximas de ' + c.maxCalida + ' °C: muros de alta inercia o con aislante, ventilación cruzada y azotea con impermeabilizante reflectivo.');
    if (c.minFria <= 5) r.push('Mínimas de ' + c.minFria + ' °C: vidrio doble en recámaras y sellado de vanos; aprovecha el sol de invierno.');
    if (c.lluvia >= 1000) r.push(c.lluvia + ' mm de lluvia al año: pendientes de azotea ≥ 2 %, goterones en cornisas y repisones, y bajantes amplias.');
    else if (c.lluvia < 500) r.push('Clima seco (' + c.lluvia + ' mm): capta y almacena agua de lluvia; los aplanados de cal y cantera duran más.');
    if (c.alt != null && c.alt >= 1500) r.push('A ' + c.alt + ' m de altitud la radiación es intensa: protege acabados y vidrios del sol directo.');
    return r;
  }

  /* ---------- Huella del edificio en el mapa (OpenStreetMap vía Overpass) para revisar medidas ----------
     Devuelve el edificio que contiene el punto (o el más cercano a ≤ 60 m) con su rectángulo mínimo:
     frente (lado que mira al rumbo de la fachada) y fondo en metros, altura y niveles si el mapa los trae. */
  var OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
  function huella(lat, lng, rumbo) {
    var q = '[out:json][timeout:20];(way(around:60,' + lat + ',' + lng + ')[building];relation(around:60,' + lat + ',' + lng + ')[building];);out geom tags;';
    function tryAt(i) {
      return fetch(OVERPASS[i], { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'content-type': 'application/x-www-form-urlencoded' } })
        .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
        .catch(function (e) { if (i + 1 < OVERPASS.length) return tryAt(i + 1); throw e; });
    }
    return tryAt(0).then(function (j) { return elegirHuella(j.elements || [], lat, lng, rumbo); });
  }
  function elegirHuella(els, lat, lng, rumbo) {
    var k = 111320, kx = k * Math.cos(lat * D2R);
    function xy(p) { return [(p.lon - lng) * kx, (p.lat - lat) * k]; }
    function inside(P) { var c = false; for (var i = 0, j = P.length - 1; i < P.length; j = i++) { var a = P[i], b = P[j]; if ((a[1] > 0) !== (b[1] > 0) && 0 < (b[0] - a[0]) * (0 - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
    function dist(P) { var m = Infinity; P.forEach(function (p) { m = Math.min(m, Math.hypot(p[0], p[1])); }); return m; }
    var cands = [];
    els.forEach(function (e) {
      var ring = e.geometry || (e.members || []).filter(function (m) { return m.role === 'outer' && m.geometry; }).reduce(function (a, m) { return a.concat(m.geometry); }, []);
      if (!ring || ring.length < 3) return;
      var P = ring.map(xy), area = 0;
      for (var i = 0, j = P.length - 1; i < P.length; j = i++) area += (P[j][0] + P[i][0]) * (P[j][1] - P[i][1]);
      cands.push({ P: P, area: Math.abs(area / 2), tags: e.tags || {}, inside: inside(P), d: dist(P), id: e.type + '/' + e.id });
    });
    if (!cands.length) return null;
    cands.sort(function (a, b) { return (b.inside - a.inside) || (a.inside ? b.area - a.area : a.d - b.d); });
    var c = cands[0], r = minRect(c.P);
    var out = { id: c.id, area: Math.round(c.area), nombre: c.tags.name || '', tipo: c.tags.building || '', exacta: c.inside, poly: c.P.map(function (p) { return [lat + p[1] / k, lng + p[0] / kx]; }) };
    var hT = parseFloat(String(c.tags.height || '').replace(',', '.')), lv = parseInt(c.tags['building:levels'], 10);
    if (isFinite(hT)) out.altura = hT; if (isFinite(lv)) out.niveles = lv;
    // lado A con ángulo r.ang (rumbo del lado), lado B perpendicular. El frente es el lado perpendicular al rumbo de la fachada.
    var a = r.w, b = r.h, angA = norm360(90 - r.ang * 180 / Math.PI);
    if (rumbo != null) {
      var dA = Math.abs(((angA - rumbo + 540) % 360) - 180); dA = Math.min(dA, 180 - dA); // 0 = lado A paralelo al rumbo
      out.frente = dA > 45 ? a : b; out.fondo = dA > 45 ? b : a; out.porRumbo = true;
    } else { out.frente = Math.min(a, b); out.fondo = Math.max(a, b); out.porRumbo = false; }
    out.frente = Math.round(out.frente * 10) / 10; out.fondo = Math.round(out.fondo * 10) / 10;
    out.rumboLados = [angA, norm360(angA + 90)];
    return out;
  }
  // Rectángulo de área mínima (calibradores rotatorios sobre la envolvente convexa)
  function minRect(P) {
    var pts = P.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    function cr(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    var lo = [], up = [];
    pts.forEach(function (p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); });
    pts.slice().reverse().forEach(function (p) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); });
    var H = lo.slice(0, -1).concat(up.slice(0, -1)), best = null;
    for (var i = 0; i < H.length; i++) {
      var q = H[(i + 1) % H.length], ang = Math.atan2(q[1] - H[i][1], q[0] - H[i][0]), c = Math.cos(-ang), s = Math.sin(-ang);
      var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      H.forEach(function (p) { var x = p[0] * c - p[1] * s, y = p[0] * s + p[1] * c; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
      var A = (x1 - x0) * (y1 - y0); if (!best || A < best.A) best = { A: A, w: x1 - x0, h: y1 - y0, ang: ang };
    }
    return best || { w: 0, h: 0, ang: 0 };
  }

  /* ---------- Estado y ciudad del catálogo a partir de la dirección ---------- */
  function key(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function matchLoc(address, lat) {
    var PR = global.RinovaProyecto; if (!PR || !address) return null;
    var cc = (address.country_code || '').toLowerCase(); if (cc && cc !== 'mx') return null;
    var st = key(address.state), E = PR.ESTADOS, sk = null;
    if (st === 'mexico' || st === 'estado de mexico') sk = 'mex';
    Object.keys(E).forEach(function (k) { if (!sk && key(E[k].n) === st) sk = k; });
    if (!sk) Object.keys(E).forEach(function (k) { if (!sk && st && (st.indexOf(key(E[k].n)) >= 0 || key(E[k].n).indexOf(st) >= 0)) sk = k; });
    if (!sk) return null;
    var names = [address.city, address.town, address.municipality, address.city_district, address.borough, address.county, address.village].filter(Boolean).map(key);
    var ci = null;
    E[sk].cities.forEach(function (c) { if (!ci && names.some(function (n) { return n === key(c.n); })) ci = c; });
    E[sk].cities.forEach(function (c) { if (!ci && names.some(function (n) { return n.indexOf(key(c.n)) >= 0 || key(c.n).indexOf(n) >= 0; })) ci = c; });
    var exacta = !!ci;
    if (!ci) ci = E[sk].cities.slice().sort(function (a, b) { return Math.abs(a.lat - lat) - Math.abs(b.lat - lat); })[0];
    return { state: sk, city: ci.id, exacta: exacta };
  }

  /* ---------- Para la IA: texto corto con ubicación y orientación ---------- */
  function paraIA(g) {
    if (!valid(g)) return null;
    return { lat: +g.lat.toFixed(6), lng: +g.lng.toFixed(6), lugar: g.lugar || '', rumbo_fachada: g.rumbo != null ? Math.round(g.rumbo) : null, altitud_m: g.alt != null ? Math.round(g.alt) : (g.clima && g.clima.alt != null ? g.clima.alt : null), fuente: g.fuente || '' };
  }

  global.RinovaGeo = {
    exif: exif, fromFile: fromFile, parse: parse, valid: valid, fmt: fmt, sun: sun, asoleamiento: asoleamiento, sunpath: sunpath,
    buscar: buscar, inversa: inversa, clima: clima, huella: huella, elegirHuella: elegirHuella, matchLoc: matchLoc, paraIA: paraIA, dirName: dirName, dirShort: dirShort, norm360: norm360, hhmm: hhmm, DIAS: DIAS
  };
})(window);
