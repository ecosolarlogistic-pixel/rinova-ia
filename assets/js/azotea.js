/* RINOVAIA — Plano de azotea para el sistema solar.
   El usuario sube su plano de azotea (foto, PDF o imagen de un plano) o dibuja sobre la azotea del proyecto:
   1. «Contorno»: el rectángulo del plano que es la azotea; equivale al frente × fondo construidos del proyecto.
   2. «Zona útil»: las áreas libres donde sí van paneles (una o varias).
   3. «Obstáculo»: tinacos, domos, cubo de escalera, equipos o sombras, donde no va ningún módulo.
   Las zonas se guardan en p.energy.roof en fracciones de la azotea (siguen valiendo si cambian las medidas) y
   el acomodo de módulos (PR.pvLayout) las usa: de ahí salen el número que cabe, la lámina FV-01, el 3D y el recorrido.
   La imagen del plano vive en el navegador bajo su propio id (no viaja dentro del proyecto). */
(function () {
  'use strict';
  var E = window.RinovaEstudio, PR = window.RinovaProyecto;
  if (!E || !PR) return;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var esc = E.esc, nf1 = E.nf1;
  var IKEY = 'rinova.estudio.v2.azotea.';
  var NS = 'http://www.w3.org/2000/svg';

  function imgGet(id) { try { return JSON.parse(localStorage.getItem(IKEY + id) || 'null'); } catch (e) { return null; } }
  function imgDel(id) { try { localStorage.removeItem(IKEY + id); } catch (e) { } }
  function imgSet(id, v) {
    try { localStorage.setItem(IKEY + id, JSON.stringify(v)); return true; }
    catch (e) { // sin espacio: guarda una versión más ligera
      try { localStorage.setItem(IKEY + id, JSON.stringify({ src: v.lite || v.src, w: v.w, h: v.h, name: v.name, rect: v.rect })); return true; } catch (e2) { return false; }
    }
  }
  var live = null;   // imagen del borrador (aún sin aplicar) para las láminas del visor
  window.RinovaAzotea = { img: function (p) { var r = p && p.energy && p.energy.roof; return r && r.id ? (r.id === '__live' ? live : imgGet(r.id)) : null; } };

  /* ---------- Carga del archivo (imagen o primera página del PDF) ---------- */
  function readAs(file, how) { return new Promise(function (ok, ko) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = ko; r[how](file); }); }
  function loadImg(src) { return new Promise(function (ok, ko) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = ko; i.src = src; }); }
  function toCanvas(img, max) { var k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); return c; }
  var pdfjs = null;
  function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (pdfjs) return pdfjs;
    pdfjs = new Promise(function (ok, ko) {
      var s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      s.onload = function () { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; ok(window.pdfjsLib); };
      s.onerror = function () { pdfjs = null; ko(new Error('pdf')); }; document.head.appendChild(s);
    });
    return pdfjs;
  }
  function pdfFirstPage(buf) {
    return loadPdfJs().then(function (lib) { return lib.getDocument({ data: buf }).promise; }).then(function (doc) { return doc.getPage(1); }).then(function (page) {
      var vp0 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: Math.min(4, 2000 / Math.max(vp0.width, vp0.height)) });
      var c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      return page.render({ canvasContext: g, viewport: vp }).promise.then(function () { return c; });
    });
  }
  // Lector de planos para otros módulos (calcar un terreno en Fraccionamientos): foto o PDF → canvas
  window.RinovaAzotea.leer = function (file) { return /pdf/i.test(file.type) || /\.pdf$/i.test(file.name) ? readAs(file, 'readAsArrayBuffer').then(pdfFirstPage) : readAs(file, 'readAsDataURL').then(loadImg).then(function (im) { return toCanvas(im, 2000); }); };
  // Contorno sugerido: en un dibujo (fondo claro) es el rectángulo que encierra el trazo; en una foto, toda la imagen
  function autoFrame(c) {
    var k = Math.min(1, 220 / Math.max(c.width, c.height)), w = Math.max(1, Math.round(c.width * k)), h = Math.max(1, Math.round(c.height * k));
    var t = document.createElement('canvas'); t.width = w; t.height = h; var g = t.getContext('2d'); g.drawImage(c, 0, 0, w, h);
    var d = g.getImageData(0, 0, w, h).data, light = 0, x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var i = (y * w + x) * 4, L = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      if (L > 200) light++; else if (L < 150) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
    }
    if (light / (w * h) < 0.6 || x1 < 0 || (x1 - x0) * (y1 - y0) < w * h * 0.12) return { x: 0, y: 0, w: 1, h: 1 };
    return { x: x0 / w, y: y0 / h, w: (x1 - x0 + 1) / w, h: (y1 - y0 + 1) / h };
  }
  function rotate90(src) {
    return loadImg(src).then(function (im) {
      var c = document.createElement('canvas'); c.width = im.height; c.height = im.width;
      var g = c.getContext('2d'); g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(im, 0, 0); return c;
    });
  }
  function pack(c, name) { return { src: toCanvas(c, 1600).toDataURL('image/jpeg', 0.82), lite: toCanvas(c, 900).toDataURL('image/jpeg', 0.7), w: Math.min(c.width, Math.round(c.width * Math.min(1, 1600 / Math.max(c.width, c.height)))), h: Math.min(c.height, Math.round(c.height * Math.min(1, 1600 / Math.max(c.width, c.height)))), name: name }; }

  /* ---------- Diálogo ---------- */
  var dlg = $('#dlgAzotea'), svg = $('#azSvg');
  if (!dlg || !svg) return;
  // El editor (box) vive en el diálogo; en Plantas / Presentar se traslada al área de planos (inline) sin ventana emergente
  var box = dlg.firstElementChild, inline = null;
  function isOpen() { return !!inline || dlg.open; }
  var draft = null, img = null, imgChanged = false, mode = 'ok', drag = null, dimsTouched = false;
  /* ---------- Contorno con 4 vértices libres (perspectiva) ----------
     draft.quad: vértices sobre la imagen en fracciones [fondo-izq, fondo-der, frente-der, frente-izq].
     Una homografía lleva la azotea (u, v en 0–1) a la foto y de regreso, así el acomodo se ve en perspectiva. */
  function sq2quad(P) {
    var x0 = P[0].x, y0 = P[0].y, x1 = P[1].x, y1 = P[1].y, x2 = P[2].x, y2 = P[2].y, x3 = P[3].x, y3 = P[3].y;
    var dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, g = 0, h = 0, den = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(sx) > 1e-9 || Math.abs(sy) > 1e-9) { g = (sx * dy2 - dx2 * sy) / den; h = (dx1 * sy - sx * dy1) / den; }
    return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
  }
  function inv3(m) {
    var a = m[0], b = m[1], c = m[2], d = m[3], e = m[4], f = m[5], g = m[6], h = m[7], i = m[8];
    var A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
    return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det, B / det, (a * i - c * g) / det, -(a * f - c * d) / det, C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
  }
  function apply3(m, x, y) { var w = m[6] * x + m[7] * y + m[8]; return { x: (m[0] * x + m[1] * y + m[2]) / w, y: (m[3] * x + m[4] * y + m[5]) / w }; }
  function quadPx() { return draft.quad.map(function (q) { return { x: q.x * img.w, y: q.y * img.h }; }); }
  function H() { return sq2quad(quadPx()); }
  function quadOfRect(r) { return [{ x: r.x, y: r.y }, { x: r.x + r.w, y: r.y }, { x: r.x + r.w, y: r.y + r.h }, { x: r.x, y: r.y + r.h }]; }
  function bboxOf(Q) { var xs = Q.map(function (q) { return q.x; }), ys = Q.map(function (q) { return q.y; }), x = Math.min.apply(null, xs), y = Math.min.apply(null, ys); return { x: x, y: y, w: Math.max.apply(null, xs) - x, h: Math.max.apply(null, ys) - y }; }
  function syncFrame() { if (draft.quad) draft.frame = bboxOf(draft.quad); }
  function zonePts(z) { return z.pts ? z.pts : quadOfRect(z); }
  function setPts(z, pts) { z.pts = pts; var b = bboxOf(pts); z.x = b.x; z.y = b.y; z.w = b.w; z.h = b.h; }
  // Medidas de la azotea en el diálogo: las reales capturadas o, si no, la huella del proyecto
  function projDims() { var r = E.result(); return { W: r.W, D: r.D }; }
  function roofDims() { var pd = projDims(); return { W: draft && draft.W || pd.W, D: draft && draft.D || pd.D }; }
  // Con plano y sin medidas capturadas a mano: el fondo sale de la proporción del contorno (promedio de lados opuestos)
  function autoDims() {
    if (!img || draft.dTouched) return;
    var P = quadPx(), L = function (a, b) { return Math.hypot(a.x - b.x, a.y - b.y); };
    var wpx = (L(P[0], P[1]) + L(P[3], P[2])) / 2, dpx = (L(P[0], P[3]) + L(P[1], P[2])) / 2, W = draft.W || projDims().W;
    draft.W = Math.round(W * 10) / 10; draft.D = Math.round(W * dpx / wpx * 10) / 10;
  }
  // Cambia el contorno sin mover lo ya dibujado sobre la foto: lo dibujado se lleva a la foto con el contorno anterior y regresa con el nuevo
  function remap(newQuad, oldQuad, zones) {
    oldQuad = oldQuad || draft.quad; zones = zones || draft.zones;
    var Ho = sq2quad(oldQuad.map(function (q) { return { x: q.x * img.w, y: q.y * img.h }; }));
    draft.quad = newQuad; syncFrame();
    var Hn = inv3(H());
    draft.zones = zones.map(function (z) { var o = { t: z.t }; setPts(o, zonePts(z).map(function (q) { var p = apply3(Ho, q.x, q.y); return apply3(Hn, p.x, p.y); })); return o; });
  }
  // Contorno propuesto en una foto: rectángulo centrado con la proporción del proyecto; cada vértice se mueve por separado
  function defaultQuad() {
    var d = roofDims(), ar = d.W / d.D, iw = img.w, ih = img.h, w = iw * 0.6, h = w / ar;
    if (h > ih * 0.6) { h = ih * 0.6; w = h * ar; }
    return quadOfRect({ x: (iw - w) / 2 / iw, y: (ih - h) / 2 / ih, w: w / iw, h: h / ih });
  }
  function dimsUI() { var d = roofDims(); if (document.activeElement !== $('#azW')) $('#azW').value = d.W.toFixed(1); if (document.activeElement !== $('#azD')) $('#azD').value = d.D.toFixed(1); }
  function newId() { return 'az' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function open(host, onClose) {
    if (inline) close();
    if (host && !(host instanceof Element)) host = null;
    var p = E.project(), rf = p.energy && p.energy.roof;
    draft = rf ? JSON.parse(JSON.stringify(rf)) : { id: null, name: '', rot: 0, frame: { x: 0, y: 0, w: 1, h: 1 }, zones: [], rack: 'normal' };
    draft.frameSet = true; draft.dTouched = !!(rf && rf.W); dimsTouched = !!(rf && rf.W);
    img = draft.id ? imgGet(draft.id) : null; imgChanged = false;
    $('#azRack').value = draft.rack === 'compacto' ? 'compacto' : 'normal';
    if (draft.id && !img) draft.id = null; // la imagen no está en este navegador: se conservan las zonas
    if (!draft.quad) draft.quad = quadOfRect(draft.frame);
    // plano guardado antes con toda la foto como contorno: se propone uno
    var propose = img && !(rf && rf.W) && draft.frame.w >= 0.999 && draft.frame.h >= 0.999;
    if (propose) remap(defaultQuad());
    setMode(propose || (img && !draft.zones.length) ? 'frame' : 'ok');
    if (host) {
      inline = { host: host, onClose: onClose };
      host.appendChild(box); host.hidden = false; box.classList.add('az-inline');
      wideUI();
    } else if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    draw();
  }
  // En el área de planos: una columna si el espacio es angosto
  function wideUI() { if (inline) box.classList.toggle('az-narrow', inline.host.clientWidth < 900); }
  function close() {
    drag = null;
    if (inline) {
      var o = inline; inline = null;
      box.classList.remove('az-inline', 'az-narrow'); dlg.appendChild(box); o.host.hidden = true;
      if (o.onClose) o.onClose();
      return;
    }
    if (dlg.close) dlg.close(); else dlg.removeAttribute('open');
  }
  var HELP = {
    frame: '<b>Paso 1 · Contorno.</b> Mueve cada una de las 4 esquinas doradas por separado hasta el borde de la azotea (sigue la perspectiva de la foto, sin calle ni vecinos). Escribe su frente real en metros; el fondo se calcula solo. Los paneles se acomodan al momento.',
    ok: '<b>Paso 2 · Área de paneles.</b> Es independiente del contorno: marca solo donde se instalarán los paneles. Se propone un área a 0.80 m del borde; mueve cada vértice (puntos verdes), arrastra un punto blanco para agregar vértices (doble clic en un vértice lo quita) o dibuja más áreas. Los paneles se acomodan solo dentro de ellas.',
    no: '<b>Paso 3 · Obstáculos.</b> Marca domos, tragaluces, cubo de escalera, pérgolas, tinacos, equipos o zonas con sombra y ajusta cada vértice con los puntos rojos (los puntos blancos agregan vértices): ahí no se pone ningún panel, salvo que marques «Instalar paneles encima» (pérgola o techumbre).',
    top: '<b>Paso 4 · Estructura elevada.</b> Para instalar paneles sobre un área restringida (obstáculo, cubo de escalera, equipos, estacionamiento): dibuja el área y ajusta sus vértices; se genera una estructura de acero con columnas a cada 4 m como máximo y los paneles van encima. Indica su altura libre en la lista (2 a 8 m).'
  };
  function setMode(m) {
    if (m === 'frame' && !img) m = 'ok';
    mode = m;
    // Área de paneles independiente del contorno: si no hay ninguna, se propone una a 0.80 m del borde para ajustarla
    if (m === 'ok' && draft && draft.frameSet && !draft.zones.some(function (z) { return z.t === 'ok'; })) {
      var d = roofDims(), mx = Math.min(0.2, 0.8 / d.W), my = Math.min(0.2, 0.8 / d.D), z = { t: 'ok' };
      setPts(z, [{ x: mx, y: my }, { x: 1 - mx, y: my }, { x: 1 - mx, y: 1 - my }, { x: mx, y: 1 - my }]); draft.zones.unshift(z);
    }
    Array.prototype.forEach.call($('#azMode').querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === m)); b.disabled = b.dataset.v === 'frame' && !img; });
    $('#azHelp').innerHTML = HELP[m];
  }
  // Sistema de coordenadas del dibujo: píxeles de la imagen (con homografía), o la azotea a escala si no hay imagen
  function view() {
    var d = roofDims(), v;
    if (img) {
      var Hm = H(), Hi = inv3(Hm), b = bboxOf(quadPx());
      v = { vw: img.w, vh: img.h, fx: b.x, fy: b.y, fw: b.w, fh: b.h, W: d.W, D: d.D, Q: quadPx(), toImg: function (u, w) { return apply3(Hm, u, w); }, toRoof: function (x, y) { return apply3(Hi, x, y); } };
    } else {
      var s = 1000 / Math.max(d.W, d.D), pad = 60, fw = d.W * s, fh = d.D * s;
      v = { vw: fw + pad * 2, vh: fh + pad * 2, fx: pad, fy: pad, fw: fw, fh: fh, W: d.W, D: d.D, toImg: function (u, w) { return { x: pad + u * fw, y: pad + w * fh }; }, toRoof: function (x, y) { return { x: (x - pad) / fw, y: (y - pad) / fh }; } };
      v.Q = [v.toImg(0, 0), v.toImg(1, 0), v.toImg(1, 1), v.toImg(0, 1)];
    }
    return v;
  }
  function roofForSim() {
    var o = { id: draft.id || (img ? 'tmp' : null), name: draft.name, rot: 0, frame: draft.frame, zones: draft.zones, rack: draft.rack };
    if (draft.carport && draft.carport.on) o.carport = draft.carport;
    if (img && draft.quad) o.quad = draft.quad;
    if ((img || dimsTouched) && draft.W && draft.D) { o.W = draft.W; o.D = draft.D; }
    return o;
  }
  function sim() {
    var p = E.project();
    return E.simulate({ energy: Object.assign({}, p.energy, { roof: roofForSim() }) }).energy;
  }
  function el(tag, at) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); return e; }
  function polyD(P) { return 'M' + P.map(function (q) { return q.x.toFixed(1) + ' ' + q.y.toFixed(1); }).join('L') + 'Z'; }
  function zoneColor(t) { return t === 'no' ? '#C0392B' : t === 'top' ? '#B8862B' : '#2E8B57'; }
  /* Carport: área con vértices libres (fracciones de la azotea). Si aún no tiene, se propone alrededor del bloque de paneles. */
  function cpOn() { return !!(draft && draft.carport && draft.carport.on); }
  function cpArea() {
    if (!cpOn()) return [];
    if (!draft.carport.pts || draft.carport.pts.length < 3) {
      var en = sim(), b = en && en.carport && en.carport.box, d = roofDims();
      var r = b ? { x0: Math.max(0, (b.x0 - 0.3) / d.W), y0: Math.max(0, (b.y0 - 0.3) / d.D), x1: Math.min(1, (b.x1 + 0.3) / d.W), y1: Math.min(1, (b.y1 + 0.3) / d.D) } : { x0: 0.1, y0: 0.1, x1: 0.9, y1: 0.9 };
      draft.carport.pts = [{ x: r.x0, y: r.y0 }, { x: r.x1, y: r.y0 }, { x: r.x1, y: r.y1 }, { x: r.x0, y: r.y1 }];
    }
    return draft.carport.pts;
  }
  function draw() {
    var v = view(), en = sim(), vb = [0, 0, v.vw, v.vh];
    // con el contorno marcado, se acerca a la azotea (en modo Contorno se ve la foto completa)
    if (img && mode !== 'frame' && (v.fw < v.vw * 0.95 || v.fh < v.vh * 0.95)) {
      var pad = Math.max(v.fw, v.fh) * 0.12; vb = [Math.max(0, v.fx - pad), Math.max(0, v.fy - pad), 0, 0];
      vb[2] = Math.min(v.vw, v.fx + v.fw + pad) - vb[0]; vb[3] = Math.min(v.vh, v.fy + v.fh + pad) - vb[1];
    }
    var u = Math.max(vb[2], vb[3]) / 600;
    svg.setAttribute('viewBox', vb.join(' '));
    svg.innerHTML = '';
    var defs = el('defs', {}); defs.innerHTML = '<pattern id="azHatch" width="' + 8 * u + '" height="' + 8 * u + '" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="' + 8 * u + '" height="' + 8 * u + '" fill="rgba(192,57,43,.18)"/><line x1="0" y1="0" x2="0" y2="' + 8 * u + '" stroke="#C0392B" stroke-width="' + 1.4 * u + '"/></pattern>'; svg.appendChild(defs);
    if (img) {
      svg.appendChild(el('image', { href: img.src, x: 0, y: 0, width: img.w, height: img.h, preserveAspectRatio: 'none' }));
      svg.appendChild(el('path', { d: 'M0 0H' + v.vw + 'V' + v.vh + 'H0Z ' + polyD(v.Q), fill: 'rgba(15,23,42,.38)', 'fill-rule': 'evenodd' }));
    } else svg.appendChild(el('path', { d: polyD(v.Q), fill: '#F4F5F7' }));
    var R = function (x, y) { return v.toImg(x / v.W, y / v.D); };
    // paneles que caben (todos, en tenue) y los que usa el sistema, en la perspectiva de la foto
    var pd = projDims();
    var all = PR.pvLayoutRoof(Object.assign({}, E.project(), { energy: Object.assign({}, E.project().energy, { roof: roofForSim() }) }), pd.W, pd.D, 9999), used = en && en.layoutRoof ? en.layoutRoof.length : 0, cap = all.length;
    // carport: se dibuja el bloque real (todos los paneles juntos), no la cuadrícula de capacidad
    var cpb = en && en.carport && en.carport.box;
    if (en && en.carport) { all = en.layoutRoof || []; used = all.length; }
    var panel = function (q, k) { return el('path', { d: polyD([R(q.x, q.y), R(q.x + q.w, q.y), R(q.x + q.w, q.y + q.h), R(q.x, q.y + q.h)]), fill: k < used ? (q.top ? '#2B4C80' : '#1F3A66') : 'rgba(31,58,102,.25)', stroke: q.top ? '#E8C77A' : '#9FB4D6', 'stroke-width': 0.6 * u }); };
    all.forEach(function (q, k) { if (!q.top) svg.appendChild(panel(q, k)); });
    draft.zones.forEach(function (z, k) {
      var P = zonePts(z).map(function (q) { return v.toImg(q.x, q.y); });
      svg.appendChild(el('path', Object.assign({ d: polyD(P) }, z.t === 'no' ? { fill: 'url(#azHatch)', stroke: '#C0392B', 'stroke-width': 2 * u } : z.t === 'top' ? { fill: 'rgba(184,134,43,.12)', stroke: '#B8862B', 'stroke-width': 2.4 * u, 'stroke-dasharray': 3 * u + ' ' + 3 * u } : { fill: 'rgba(46,139,87,.14)', stroke: '#2E8B57', 'stroke-width': 2 * u, 'stroke-dasharray': 6 * u + ' ' + 4 * u })));
      var t = el('text', { x: P[0].x + 6 * u, y: P[0].y + 16 * u, 'font-size': 14 * u, 'font-weight': 700, fill: z.t === 'no' ? '#C0392B' : z.t === 'top' ? '#8A6418' : '#1E6B43', 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 3 * u }); t.textContent = (z.t === 'ok' ? 'A' : z.t === 'top' ? 'E' : 'O') + (k + 1); svg.appendChild(t);
    });
    all.forEach(function (q, k) { if (q.top) svg.appendChild(panel(q, k)); });
    if (cpb) {
      svg.appendChild(el('path', { d: polyD([R(cpb.x0, cpb.y0), R(cpb.x1, cpb.y0), R(cpb.x1, cpb.y1), R(cpb.x0, cpb.y1)]), fill: 'none', stroke: '#E5B64A', 'stroke-width': 2.6 * u, 'stroke-dasharray': 7 * u + ' ' + 4 * u }));
      if (cpOn()) svg.appendChild(el('path', { d: polyD(cpArea().map(function (q) { return v.toImg(q.x, q.y); })), fill: 'rgba(229,182,74,.10)', stroke: '#B8862B', 'stroke-width': 1.6 * u, 'stroke-dasharray': 3 * u + ' ' + 3 * u }));
      var cpt = R(cpb.x0, cpb.y0), tc = el('text', { x: cpt.x + 4 * u, y: cpt.y - 6 * u, 'font-size': 13 * u, 'font-weight': 700, fill: '#8A6418', 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 3 * u }); tc.textContent = 'Carport ' + nf1.format(en.carport.h0) + ' → ' + nf1.format(en.carport.h1) + ' m'; svg.appendChild(tc);
    }
    svg.appendChild(el('path', { d: polyD(v.Q), fill: 'none', stroke: '#B8862B', 'stroke-width': 3 * u }));
    var mF = { x: (v.Q[2].x + v.Q[3].x) / 2, y: (v.Q[2].y + v.Q[3].y) / 2 }, mL = { x: (v.Q[0].x + v.Q[3].x) / 2, y: (v.Q[0].y + v.Q[3].y) / 2 };
    var t1 = el('text', { x: mF.x, y: Math.min(vb[1] + vb[3] - 4 * u, mF.y + 18 * u), 'font-size': 15 * u, 'font-weight': 700, 'text-anchor': 'middle', fill: '#B8862B', 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 3 * u }); t1.textContent = 'Frente ' + nf1.format(v.W) + ' m (calle)'; svg.appendChild(t1);
    var cx = Math.max(vb[0] + 16 * u, mL.x - 10 * u), cy = mL.y, t2 = el('text', { x: cx, y: cy, 'font-size': 15 * u, 'font-weight': 700, 'text-anchor': 'middle', fill: '#B8862B', transform: 'rotate(-90 ' + cx + ' ' + cy + ')', 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 3 * u }); t2.textContent = 'Fondo ' + nf1.format(v.D) + ' m'; svg.appendChild(t2);
    // vértices: los 4 del contorno (dorados) y los de cada zona u obstáculo, cada uno se mueve por separado
    draft.zones.forEach(function (z) {
      var P = zonePts(z);
      // punto medio de cada lado: al arrastrarlo se agrega un vértice (polígonos irregulares)
      P.forEach(function (q, i) { var n = P[(i + 1) % P.length], p = v.toImg((q.x + n.x) / 2, (q.y + n.y) / 2); svg.appendChild(el('circle', { cx: p.x, cy: p.y, r: 4 * u, fill: '#fff', stroke: zoneColor(z.t), 'stroke-width': 1.6 * u, style: 'cursor:copy' })); });
      P.forEach(function (q) { var p = v.toImg(q.x, q.y); svg.appendChild(el('circle', { cx: p.x, cy: p.y, r: 5.5 * u, fill: zoneColor(z.t), stroke: '#fff', 'stroke-width': 2 * u, style: 'cursor:move' })); });
    });
    // área del carport: vértices dorados cuadrados (se mueven por separado) y puntos medios para agregar vértices
    if (cpOn()) {
      var CA = cpArea();
      CA.forEach(function (q, i) { var n = CA[(i + 1) % CA.length], p = v.toImg((q.x + n.x) / 2, (q.y + n.y) / 2); svg.appendChild(el('circle', { cx: p.x, cy: p.y, r: 4 * u, fill: '#fff', stroke: '#B8862B', 'stroke-width': 1.6 * u, style: 'cursor:copy' })); });
      CA.forEach(function (q) { var p = v.toImg(q.x, q.y); svg.appendChild(el('rect', { x: p.x - 6 * u, y: p.y - 6 * u, width: 12 * u, height: 12 * u, rx: 2 * u, fill: '#E5B64A', stroke: '#fff', 'stroke-width': 2 * u, style: 'cursor:move' })); });
    }
    if (img) v.Q.forEach(function (c) { svg.appendChild(el('circle', { cx: c.x, cy: c.y, r: 9 * u, fill: '#E5B64A', stroke: '#fff', 'stroke-width': 3 * u, style: 'cursor:move' })); });
    lastU = u;
    planDraw(v, all, used, cap, cpb && en.carport);
    dragRect(v, u);
    list(v); stats(v, cap, en); imgUI(); dimsUI(); cpUI();
  }
  // Plano limpio a escala debajo de la foto: azotea, zonas, obstáculos, pérgolas y el acomodo de paneles (se actualiza solo)
  function clipZ(z) {
    var P = zonePts(z).map(function (q) { return { x: Math.max(0, Math.min(1, q.x)), y: Math.max(0, Math.min(1, q.y)) }; }), b = bboxOf(P), a = 0;
    for (var i = 0, j = P.length - 1; i < P.length; j = i++) a += (P[j].x + P[i].x) * (P[j].y - P[i].y);
    return { x: b.x, y: b.y, w: b.w, h: b.h, t: z.t, pts: P, a: Math.abs(a / 2) };
  }
  function planDraw(v, all, used, cap, cp) {
    var P = $('#azPlan'); if (!P) return;
    var s = 760 / Math.max(v.W, v.D * 1.2), m = 46, W = v.W * s, D = v.D * s, o = [], f = function (n) { return Math.round(n * 10) / 10; };
    o.push('<rect x="' + m + '" y="' + m / 2 + '" width="' + f(W) + '" height="' + f(D) + '" fill="#F4F5F7" stroke="#18202B" stroke-width="3"/>');
    draft.zones.map(clipZ).forEach(function (z, k) {
      var a = 'd="M' + z.pts.map(function (q) { return f(m + q.x * W) + ' ' + f(m / 2 + q.y * D); }).join('L') + 'Z"';
      o.push(z.t === 'no' ? '<path ' + a + ' fill="rgba(192,57,43,.14)" stroke="#C0392B" stroke-width="1.5"/>' : z.t === 'top' ? '<path ' + a + ' fill="rgba(184,134,43,.12)" stroke="#B8862B" stroke-width="1.5" stroke-dasharray="4 3"/>' : '<path ' + a + ' fill="rgba(46,139,87,.08)" stroke="#2E8B57" stroke-width="1.2" stroke-dasharray="6 4"/>');
    });
    all.forEach(function (q, k) { o.push('<rect x="' + f(m + q.x * s) + '" y="' + f(m / 2 + q.y * s) + '" width="' + f(q.w * s) + '" height="' + f(q.h * s) + '" fill="' + (k < used ? (q.top ? '#2B4C80' : '#1F3A66') : 'rgba(31,58,102,.18)') + '" stroke="' + (q.top ? '#E8C77A' : '#9FB4D6') + '" stroke-width=".6"/>'); });
    draft.zones.map(clipZ).forEach(function (z, k) { if (z.t === 'ok' || !z.w) return; o.push('<text x="' + f(m + z.x * W + 4) + '" y="' + f(m / 2 + z.y * D + 13) + '" font-size="12" font-weight="700" fill="' + (z.t === 'no' ? '#C0392B' : '#8A6418') + '" paint-order="stroke" stroke="#fff" stroke-width="3">' + (z.t === 'top' ? 'E' : 'O') + (k + 1) + (z.t === 'top' ? ' estructura ' + nf1.format(draft.zones[k].hz || 2.6) + ' m' : '') + '</text>'); });
    if (cp && cp.pts) o.push('<path d="M' + cp.pts.map(function (q) { return f(m + q.x * s) + ' ' + f(m / 2 + q.y * s); }).join('L') + 'Z" fill="rgba(229,182,74,.08)" stroke="#B8862B" stroke-width="1.2" stroke-dasharray="3 3"/>');
    if (cp) { var b = cp.box; o.push('<rect x="' + f(m + b.x0 * s) + '" y="' + f(m / 2 + b.y0 * s) + '" width="' + f((b.x1 - b.x0) * s) + '" height="' + f((b.y1 - b.y0) * s) + '" fill="none" stroke="#B8862B" stroke-width="2" stroke-dasharray="7 4"/><text x="' + f(m + b.x0 * s + 4) + '" y="' + f(m / 2 + b.y0 * s - 5) + '" font-size="12" font-weight="700" fill="#8A6418" paint-order="stroke" stroke="#fff" stroke-width="3">Carport ' + nf1.format(b.x1 - b.x0) + ' × ' + nf1.format(b.y1 - b.y0) + ' m · inicio ' + nf1.format(cp.h0) + ' m (frente) → fin ' + nf1.format(cp.h1) + ' m (fondo)</text>'); }
    o.push('<g fill="#B8862B" font-size="13" font-weight="700"><text x="' + f(m + W / 2) + '" y="' + f(m / 2 + D + 20) + '" text-anchor="middle">Frente ' + nf1.format(v.W) + ' m (calle)</text><text x="' + (m - 10) + '" y="' + f(m / 2 + D / 2) + '" text-anchor="middle" transform="rotate(-90 ' + (m - 10) + ' ' + f(m / 2 + D / 2) + ')">Fondo ' + nf1.format(v.D) + ' m</text></g>');
    P.setAttribute('viewBox', '0 0 ' + f(W + m * 1.5) + ' ' + f(D + m * 1.2));
    P.innerHTML = o.join('');
    $('#azPlanSum').textContent = '· ' + Math.min(used, cap) + ' paneles acomodados de ' + cap + ' que caben' + (cp ? ' · todos juntos en carport' : '');
  }
  function dragRect(v, u) { if (drag && drag.cur) { var r = norm(drag.a, drag.cur); svg.appendChild(el('rect', { x: r.x, y: r.y, width: r.w, height: r.h, fill: mode === 'no' ? 'rgba(192,57,43,.2)' : mode === 'ok' ? 'rgba(46,139,87,.2)' : 'rgba(184,134,43,.22)', stroke: mode === 'no' ? '#C0392B' : mode === 'ok' ? '#2E8B57' : '#B8862B', 'stroke-width': 2 * u, 'stroke-dasharray': 5 * u + ' ' + 3 * u })); } }
  function list(v) {
    $('#azList').innerHTML = draft.zones.map(function (z, k) {
      var c = clipZ(z), w = c.w * v.W, h = c.h * v.D, ob = z.t !== 'ok', area = c.a * v.W * v.D;
      return '<li><i style="background:' + (z.t === 'no' ? '#C0392B' : z.t === 'top' ? '#B8862B' : '#2E8B57') + '"></i><span>' + (z.t === 'ok' ? 'Área de paneles A' : z.t === 'top' ? 'Estructura elevada E' : 'Obstáculo O') + (k + 1) + ' · ' + nf1.format(w) + ' × ' + nf1.format(h) + ' m (' + nf1.format(area) + ' m²' + (zonePts(z).length > 4 ? ', ' + zonePts(z).length + ' vértices' : '') + ')' +
        (z.t === 'top' ? '<label class="az-hz">Altura libre <input type="number" min="2" max="8" step="0.1" inputmode="decimal" data-hz="' + k + '" value="' + (z.hz || 2.6) + '"> m</label>' : '') +
        (ob ? '<label class="az-top"><input type="checkbox" data-top="' + k + '"' + (z.t === 'top' ? ' checked' : '') + '> Instalar paneles encima (estructura elevada)</label>' : '') + '</span><button type="button" data-del="' + k + '" aria-label="Quitar">×</button></li>';
    }).join('');
  }
  function stats(v, cap, en) {
    if (img && !draft.frameSet) { $('#azStats').innerHTML = '<b>Marca primero el contorno de la azotea</b> para calcular cuántos paneles caben.'; return; }
    var ok = draft.zones.map(clipZ).filter(function (z) { return z.t === 'ok' && z.w > 0; }), area = ok.length ? ok.reduce(function (s, z) { return s + z.a * v.W * v.D; }, 0) : v.W * v.D;
    var t = '<b>Azotea:</b> ' + nf1.format(v.W) + ' × ' + nf1.format(v.D) + ' m (' + nf1.format(v.W * v.D) + ' m²)<br><b>' + (ok.length ? 'Área útil marcada' : 'Área útil (toda la azotea)') + ':</b> ' + nf1.format(area) + ' m²<br><b>Caben ' + cap + ' paneles</b> (' + nf1.format(cap * PR.FV.panelW / 1000) + ' kWp)';
    if (en && en.kwp) t += '<br>El sistema ' + (en.exact ? 'que pediste' : 'calculado') + ' usa ' + en.panels + ' de ' + en.panelsWanted + (en.fits ? '' : ' · <b style="color:#C0392B">faltan ' + (en.panelsWanted - en.panels) + ' en total</b>' + (draft.rack !== 'compacto' && !en.carport ? ' (prueba el acomodo compacto)' : ''));
    if (en && en.carport) t += '<br><b>Carport:</b> todos los paneles juntos sobre estructura de acero · inicio ' + nf1.format(en.carport.h0) + ' m (frente) → fin ' + nf1.format(en.carport.h1) + ' m (fondo)' + (en.carport.box ? ' · bloque de ' + nf1.format(en.carport.w) + ' × ' + nf1.format(en.carport.d) + ' m' : '') + '<br><small>Mueve los vértices dorados (cuadrados) para ajustar el área del carport; los paneles no se ponen sobre los obstáculos. Doble clic en un vértice lo quita; arrastra un punto blanco dorado para agregar uno.</small>';
    if (en && en.kwp && en.capSinTop != null && en.capConTodo > en.capSinTop) {
      var W0 = en.panelsWanted, f = function (c) { return c >= W0 ? 'caben los ' + W0 : 'caben ' + c + ', faltan ' + (W0 - c) + ' en total'; };
      var nObs = draft.zones.filter(function (z) { return z.t === 'no'; }).length;
      t += '<div class="az-ask"><b>' + (nObs ? '¿Generar estructuras elevadas para instalar también sobre los obstáculos?' : 'Paneles sobre estructura elevada:') + '</b><br>Sin instalar encima: ' + f(en.capSinTop) + '.<br>Con estructura elevada sobre todos los obstáculos: ' + f(en.capConTodo) + '.' + (nObs ? '<br><small>Marca «Instalar paneles encima» en cada obstáculo donde quieras la estructura, o dibújala con «Estructura elevada».</small>' : '') + '</div>';
    }
    if (!ok.length && draft.zones.length) t += '<br><small>Sin zonas útiles se usa toda la azotea menos los obstáculos.</small>';
    var pd = projDims();
    var diff = Math.abs(v.W / pd.W - 1) > 0.05 || Math.abs(v.D / pd.D - 1) > 0.05, sk = !!E.project().sk; $('#azFit').hidden = !diff;
    $('#azFitRow').hidden = !diff || sk;
    if (diff) $('#azFitTxt').textContent = 'Al guardar, ajustar el edificio a la azotea (' + nf1.format(v.W) + ' × ' + nf1.format(v.D) + ' m; hoy mide ' + nf1.format(pd.W) + ' × ' + nf1.format(pd.D) + ' m) para que el render 3D y las plantas coincidan con este acomodo.';
    if (diff) t += '<br><small style="color:#6B7280">El edificio del proyecto mide ' + nf1.format(pd.W) + ' × ' + nf1.format(pd.D) + ' m. Sin ajustarlo, el 3D muestra este acomodo a escala sobre esa azotea; la lámina FV-01 usa las medidas reales.</small>';
    $('#azStats').innerHTML = t;
  }
  function pt(e) { var m = svg.getScreenCTM(); if (!m) return { x: 0, y: 0 }; var q = svg.createSVGPoint(); q.x = e.clientX; q.y = e.clientY; q = q.matrixTransform(m.inverse()); return { x: q.x, y: q.y }; }
  function norm(a, b) { return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) }; }
  var raf = 0, lastU = 1;
  svg.addEventListener('pointerdown', function (e) {
    if (e.button > 0) return; e.preventDefault(); svg.setPointerCapture && svg.setPointerCapture(e.pointerId);
    var a = pt(e), v = view(), best = null, near = function (p, r, o) { var d = Math.hypot(p.x - a.x, p.y - a.y); if (d < r * lastU && (!best || d < best.d)) best = Object.assign({ d: d }, o); };
    if (img) v.Q.forEach(function (c, i) { near(c, 22, { quad: i }); });
    if (cpOn()) { var CA = cpArea(); CA.forEach(function (q, i) { near(v.toImg(q.x, q.y), 18, { cpv: i, d0: -1 }); }); CA.forEach(function (q, i) { var n = CA[(i + 1) % CA.length]; near(v.toImg((q.x + n.x) / 2, (q.y + n.y) / 2), 12, { cpm: i }); }); }
    var cpBest = best && (best.cpv != null || best.cpm != null) ? best : null;
    draft.zones.forEach(function (z, zi) {
      var P = zonePts(z);
      P.forEach(function (q, i) { near(v.toImg(q.x, q.y), 16, { zone: zi, vtx: i }); });
      P.forEach(function (q, i) { var n = P[(i + 1) % P.length]; near(v.toImg((q.x + n.x) / 2, (q.y + n.y) / 2), 12, { zone: zi, mid: i }); });
    });
    // el carport tiene prioridad sobre las zonas cuando sus puntos coinciden
    if (cpBest && best && best.cpv == null && best.cpm == null && cpBest.d <= best.d + 6 * lastU) best = cpBest;
    if (best && best.cpm != null) { var CP = draft.carport.pts, nn = CP[(best.cpm + 1) % CP.length]; if (CP.length < 16) { CP.splice(best.cpm + 1, 0, { x: (CP[best.cpm].x + nn.x) / 2, y: (CP[best.cpm].y + nn.y) / 2 }); best = { cpv: best.cpm + 1 }; } else best = null; }
    if (best && best.cpv != null) { drag = { cpv: best.cpv, a: a, cur: null }; return; }
    if (best && best.mid != null) { // agrega un vértice en ese lado y lo empieza a mover
      var zz = draft.zones[best.zone], PP = zonePts(zz).map(function (q) { return Object.assign({}, q); }), nx = PP[(best.mid + 1) % PP.length];
      if (PP.length < 16) { PP.splice(best.mid + 1, 0, { x: (PP[best.mid].x + nx.x) / 2, y: (PP[best.mid].y + nx.y) / 2 }); setPts(zz, PP); best = { zone: best.zone, vtx: best.mid + 1 }; } else best = null;
    }
    if (best && best.quad != null) drag = { quad: best.quad, a: a, cur: null, q0: draft.quad.map(function (q) { return Object.assign({}, q); }), zones: draft.zones.slice() };
    else if (best) drag = { zone: best.zone, vtx: best.vtx, a: a, cur: null };
    else drag = { a: a, cur: null };
  });
  svg.addEventListener('pointermove', function (e) {
    if (!drag) return; drag.cur = pt(e);
    if (drag.quad != null) { // vértice del contorno: se mueve solo ese y los paneles se reacomodan en vivo
      var nq = drag.q0.map(function (q) { return Object.assign({}, q); });
      nq[drag.quad] = { x: Math.max(0, Math.min(1, drag.cur.x / img.w)), y: Math.max(0, Math.min(1, drag.cur.y / img.h)) };
      remap(nq, drag.q0, drag.zones); autoDims();
    } else if (drag.cpv != null) { // vértice del área del carport
      var rc = view().toRoof(drag.cur.x, drag.cur.y); draft.carport.pts[drag.cpv] = { x: Math.max(0, Math.min(1, rc.x)), y: Math.max(0, Math.min(1, rc.y)) };
    } else if (drag.zone != null) { // vértice de una zona u obstáculo
      var z = draft.zones[drag.zone], r = view().toRoof(drag.cur.x, drag.cur.y), pts = zonePts(z).map(function (q) { return Object.assign({}, q); });
      pts[drag.vtx] = { x: Math.max(-0.2, Math.min(1.2, r.x)), y: Math.max(-0.2, Math.min(1.2, r.y)) }; setPts(z, pts);
    }
    if (!raf) raf = requestAnimationFrame(function () { raf = 0; draw(); });
  });
  function up(e) {
    if (!drag) return;
    var d = drag; drag = null; if (!d.cur) { draw(); return; }
    if (d.quad != null || d.zone != null || d.cpv != null) { draw(); return; }
    var v = view(), r = norm(d.a, pt(e)), min = Math.max(v.vw, v.vh) * 0.015;
    if (r.w < min || r.h < min) { draw(); return; }
    if (mode === 'frame') {
      var x0 = Math.max(0, r.x), y0 = Math.max(0, r.y), x1 = Math.min(v.vw, r.x + r.w), y1 = Math.min(v.vh, r.y + r.h);
      remap(quadOfRect({ x: x0 / v.vw, y: y0 / v.vh, w: (x1 - x0) / v.vw, h: (y1 - y0) / v.vh })); draft.frameSet = true;
      autoDims(); setMode('no');
      E.toast('Contorno marcado: ' + nf1.format(draft.W) + ' × ' + nf1.format(draft.D) + ' m. Ajusta cada esquina a la perspectiva y corrige el frente real si hace falta.');
    } else {
      // el rectángulo dibujado sobre la foto se lleva a la azotea con la perspectiva (queda como cuadrilátero con vértices editables)
      var P = quadOfRect(r).map(function (q) { return v.toRoof(q.x, q.y); }), b = bboxOf(P);
      if (Math.min(1, b.x + b.w) - Math.max(0, b.x) > 0.01 && Math.min(1, b.y + b.h) - Math.max(0, b.y) > 0.01 && draft.zones.length < 40) { var z = { t: mode }; setPts(z, P); draft.zones.push(z); }
      else E.toast('Dibuja la zona dentro del contorno de la azotea.');
    }
    draw();
  }
  svg.addEventListener('pointerup', up);
  // doble clic sobre un vértice de una zona: se quita (mínimo 3)
  svg.addEventListener('dblclick', function (e) {
    var a = pt(e), v = view(), hitZ = null;
    if (cpOn()) { var CA = cpArea(), hc = -1; CA.forEach(function (q, i) { var p = v.toImg(q.x, q.y); if (Math.hypot(p.x - a.x, p.y - a.y) < 14 * lastU) hc = i; }); if (hc >= 0) { if (CA.length > 3) { CA.splice(hc, 1); draw(); } return; } }
    draft.zones.forEach(function (z, zi) { zonePts(z).forEach(function (q, i) { var p = v.toImg(q.x, q.y); if (Math.hypot(p.x - a.x, p.y - a.y) < 14 * lastU) hitZ = [zi, i]; }); });
    if (!hitZ) return; var z = draft.zones[hitZ[0]], P = zonePts(z).slice(); if (P.length <= 3) return; P.splice(hitZ[1], 1); setPts(z, P); draw();
  });
  svg.addEventListener('pointercancel', function () { drag = null; draw(); });

  $('#azMode').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && !b.disabled) { setMode(b.dataset.v); draw(); } });
  $('#azList').addEventListener('click', function (e) { var b = e.target.closest('button[data-del]'); if (!b) return; draft.zones.splice(+b.dataset.del, 1); draw(); });
  $('#azList').addEventListener('change', function (e) {
    var hz = e.target.closest('input[data-hz]');
    if (hz) { var zh = draft.zones[+hz.dataset.hz], v = parseFloat(hz.value); if (zh && v >= 2 && v <= 8) zh.hz = Math.round(v * 10) / 10; draw(); return; }
    var c = e.target.closest('input[data-top]'); if (!c) return; var z = draft.zones[+c.dataset.top]; if (z) z.t = c.checked ? 'top' : 'no'; draw();
  });
  function imgUI() {
    $('#azImgActs').hidden = !img;
    $('#azUpTxt').textContent = img ? 'Cambiar plano' : 'Subir plano (foto, PDF o imagen)';
    $('#azName').textContent = img ? (draft.name || 'Plano de azotea') : 'Sin plano: dibuja sobre la azotea del proyecto';
  }
  $('#azFile').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0]; e.target.value = ''; if (!file) return;
    var isPdf = /pdf$/i.test(file.type) || /\.pdf$/i.test(file.name);
    if (!isPdf && !/^image\//.test(file.type) && !/\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name)) { E.toast('Sube una foto, una imagen o un PDF del plano de azotea.'); return; }
    $('#azUpTxt').textContent = 'Leyendo el plano…';
    var cp = isPdf ? readAs(file, 'readAsArrayBuffer').then(pdfFirstPage) : readAs(file, 'readAsDataURL').then(loadImg).then(function (im) { return toCanvas(im, 2000); });
    cp.then(function (c) {
      img = pack(c, file.name); imgChanged = true;
      draft.name = file.name; draft.rot = 0; draft.zones = []; draft.dTouched = false;
      var af = autoFrame(toCanvas(c, 1600)), found = af.w < 0.999 || af.h < 0.999;
      draft.quad = found ? quadOfRect(af) : defaultQuad(); syncFrame(); draft.frameSet = true; autoDims();
      setMode(found ? 'ok' : 'frame'); draw();
      E.toast(found ? 'Plano cargado y contorno de la azotea detectado. Marca las zonas útiles y los obstáculos.' : 'Foto cargada. Mueve cada esquina dorada al borde de la azotea; los paneles se acomodan al momento.');
    }).catch(function () { imgUI(); E.toast(isPdf ? 'No se pudo leer el PDF. Prueba con una foto o captura del plano.' : 'No se pudo leer la imagen. Prueba con JPG o PNG.'); });
  });
  $('#azRot').addEventListener('click', function () {
    if (!img) return;
    rotate90(img.src).then(function (c) { img = pack(c, img.name); imgChanged = true; draft.rot = (draft.rot + 90) % 360; draft.zones = []; var af = autoFrame(c), fnd = af.w < 0.999 || af.h < 0.999; draft.quad = fnd ? quadOfRect(af) : defaultQuad(); syncFrame(); draft.frameSet = true; autoDims(); setMode(fnd ? 'ok' : 'frame'); draw(); });
  });
  $('#azDelImg').addEventListener('click', function () { img = null; imgChanged = true; draft.frame = { x: 0, y: 0, w: 1, h: 1 }; draft.quad = quadOfRect(draft.frame); draft.zones = []; draft.frameSet = true; draft.name = ''; if (!dimsTouched) { delete draft.W; delete draft.D; } setMode('ok'); draw(); });
  $('#azReset').addEventListener('click', function () { draft.zones = []; if (!img) { delete draft.W; delete draft.D; dimsTouched = false; } draw(); E.toast('Se usará toda la azotea (con 0.80 m de margen perimetral).'); });
  $('#azCancel').addEventListener('click', close);
  // Ajusta frente y fondo del proyecto para que la huella del edificio sea la azotea real (el edificio ocupa 92 % del frente y 82 % del fondo)
  $('#azFit').addEventListener('click', function () {
    var d = roofDims(), p = E.project();
    if (p.sk) { E.toast('Este proyecto usa planos subidos: sus medidas salen de esos planos. Ajusta las cotas desde «Subir planos».'); return; }
    // primero se guardan las medidas reales en el proyecto para que la huella las tome
    var rf = Object.assign({}, roofForSim(), { W: d.W, D: d.D }); if (rf.id === 'tmp') rf.id = null;
    var keepId = p.energy && p.energy.roof && p.energy.roof.id;
    if (!imgChanged && keepId) rf.id = keepId;
    p.energy = Object.assign({}, p.energy, { roof: rf }); dimsTouched = true; draft.W = d.W; draft.D = d.D;
    E.apply({ fitRoof: true, front: Math.max(p.front, Math.ceil(d.W / 0.92 * 2) / 2), depth: Math.max(p.depth, Math.ceil(d.D / 0.82 * 2) / 2) });
    E.refresh();
    var pd = projDims();
    draw();
    E.toast(Math.abs(pd.W - d.W) < 0.3 && Math.abs(pd.D - d.D) < 0.3 ? 'Proyecto ajustado: el edificio mide ' + nf1.format(pd.W) + ' × ' + nf1.format(pd.D) + ' m, igual que la azotea.' : 'Proyecto ajustado hasta donde lo permite el terreno capturado: ' + nf1.format(pd.W) + ' × ' + nf1.format(pd.D) + ' m.');
  });
  function dimIn(k) { return function (e) { var v = parseFloat(e.target.value); if (!(v >= 2 && v <= 400)) return; if (!draft.W || !draft.D) { var d = roofDims(); draft.W = d.W; draft.D = d.D; } draft[k] = v; dimsTouched = true; draw(); }; }
  $('#azW').addEventListener('input', function (e) {
    // con plano y fondo aún automático: el fondo sigue la proporción del contorno
    var v = parseFloat(e.target.value); if (!(v >= 2 && v <= 400)) return;
    if (img && !draft.dTouched) { draft.W = v; autoDims(); dimsTouched = true; draw(); }
    else dimIn('W')(e);
  });
  $('#azD').addEventListener('input', function (e) { draft.dTouched = true; dimIn('D')(e); });
  $('#azRack').addEventListener('change', function (e) { draft.rack = e.target.value; draw(); });
  $('#azClose').addEventListener('click', close);
  // Foto «enderezada»: la azotea vista desde arriba a escala (sin perspectiva), para el fondo de la lámina FV-01
  function rectify() {
    if (!img) return Promise.resolve(null);
    return loadImg(img.src).then(function (im) {
      var src = document.createElement('canvas'); src.width = img.w; src.height = img.h; var sg = src.getContext('2d'); sg.drawImage(im, 0, 0, img.w, img.h);
      var sd = sg.getImageData(0, 0, img.w, img.h).data, d = roofDims(), cw = 900, ch = Math.max(60, Math.min(1400, Math.round(cw * d.D / d.W))), out = document.createElement('canvas'); out.width = cw; out.height = ch;
      var og = out.getContext('2d'), od = og.createImageData(cw, ch), Hm = H();
      for (var j = 0; j < ch; j++) for (var i = 0; i < cw; i++) {
        var q = apply3(Hm, (i + 0.5) / cw, (j + 0.5) / ch), sx = Math.max(0, Math.min(img.w - 1, q.x | 0)), sy = Math.max(0, Math.min(img.h - 1, q.y | 0)), a = (sy * img.w + sx) * 4, b = (j * cw + i) * 4;
        od.data[b] = sd[a]; od.data[b + 1] = sd[a + 1]; od.data[b + 2] = sd[a + 2]; od.data[b + 3] = 255;
      }
      og.putImageData(od, 0, 0); return out.toDataURL('image/jpeg', 0.75);
    }).catch(function () { return null; });
  }
  $('#azGo').addEventListener('click', function () {
    var btn = $('#azGo'); btn.disabled = true;
    rectify().then(function (rect) { btn.disabled = false; applyRoof(rect); });
  });
  function applyRoof(rect, keep) {
    var p = E.project(), old = p.energy && p.energy.roof && p.energy.roof.id;
    if (img) img.rect = rect || img.rect || null;
    if (imgChanged || img) {
      if (old && imgChanged) imgDel(old);
      var id = !imgChanged && old ? old : newId(); draft.id = null;
      if (img) { if (imgSet(id, img)) draft.id = id; else E.toast('El navegador no tiene espacio para guardar la imagen; se guardan solo las zonas.'); }
    }
    var real = (img || dimsTouched) && draft.W && draft.D;
    var cpOn = !!(draft.carport && draft.carport.on);
    var roof = draft.id || draft.zones.length || real || draft.rack === 'compacto' || cpOn ? { id: draft.id, name: draft.id ? draft.name : '', rot: draft.rot, frame: draft.frame, zones: draft.zones, rack: draft.rack } : null;
    if (roof && cpOn) { roof.carport = { on: true, h0: draft.carport.h0, h1: draft.carport.h1 }; if (draft.carport.pts) roof.carport.pts = draft.carport.pts.map(function (q) { return { x: q.x, y: q.y }; }); }
    if (roof && img && draft.quad) roof.quad = draft.quad;
    if (roof && real) { roof.W = draft.W; roof.D = draft.D; }
    var en = Object.assign({}, p.energy); if (roof) en.roof = roof; else delete en.roof;
    p.energy = en;
    // «Guardar cambios»: si la azotea mide distinto que el edificio y está marcada la casilla, el edificio toma sus medidas
    var fit = null;
    if (roof && real && !$('#azFitRow').hidden && $('#azFitOn').checked && !p.sk) {
      var d = roofDims(); fit = { fitRoof: true, front: Math.max(p.front, Math.ceil(d.W / 0.92 * 2) / 2), depth: Math.max(p.depth, Math.ceil(d.D / 0.82 * 2) / 2) };
    }
    E.apply(fit || {}); E.refresh();
    if (keep) { imgChanged = false; draw(); } else close();
    var r = E.result().energy, pd = projDims();
    if (keep) E.toast(r && r.carport ? 'Carport guardado: ' + r.panels + ' paneles juntos de ' + nf1.format(r.carport.h0) + ' a ' + nf1.format(r.carport.h1) + ' m. Ya se ve en planos (FV-01), Render 3D, Plantas 3D y recorrido virtual.' : 'Carport quitado: los paneles regresan al acomodo sobre la losa.');
    else E.toast(r && r.kwp ? 'Cambios guardados: ' + r.panels + ' paneles' + (r.fits ? '' : ' (faltan ' + (r.panelsWanted - r.panels) + ')') + (fit ? ' · edificio de ' + nf1.format(pd.W) + ' × ' + nf1.format(pd.D) + ' m' : '') + '. Ya se ven en el render 3D, FV-01 y FV-02.' : 'Plano de azotea guardado.');
    // queda pendiente de guardar y, con sesión iniciada, se guarda en la cuenta
    document.dispatchEvent(new CustomEvent('rinova:dirty'));
    if (window.RinovaNube && window.RinovaNube.save && window.RinovaNube.current && window.RinovaNube.current()) setTimeout(function () { window.RinovaNube.save(); }, 900);
  }
  /* ---------- Carport: ventana emergente que agrupa todos los paneles en un solo bloque elevado ----------
     Pide la altura donde comienza la base (frente) y donde termina (fondo); «Guardar» lo aplica al proyecto
     (planos FV-01/FV-02, Render 3D, Plantas 3D y recorrido) sin cerrar el plano de azotea. */
  var cpDlg = $('#dlgCarport');
  function cpUI() {
    var on = !!(draft && draft.carport && draft.carport.on), b = $('#azCp'); if (!b) return;
    b.setAttribute('aria-pressed', String(on));
    $('#azCpTxt').textContent = on ? 'Carport ' + nf1.format(draft.carport.h0) + ' → ' + nf1.format(draft.carport.h1) + ' m' : 'Carport';
  }
  function cpVals() {
    var h = function (id, d) { var v = parseFloat($(id).value); return v >= 2 && v <= 8 ? Math.round(v * 10) / 10 : d; };
    return { on: true, h0: h('#cpH0', 2.5), h1: h('#cpH1', 3.5) };
  }
  function cpPreview() {
    var c = cpVals(), p = E.project(); if (draft.carport && draft.carport.pts) c.pts = draft.carport.pts; var roof = Object.assign({}, roofForSim(), { carport: c });
    var en = E.simulate({ energy: Object.assign({}, p.energy, { roof: roof }) }).energy || {}, cp = en.carport, d = roofDims();
    var bad = ['#cpH0', '#cpH1'].filter(function (id) { var v = parseFloat($(id).value); return !(v >= 2 && v <= 8); });
    ['#cpH0', '#cpH1'].forEach(function (id) { $(id).setAttribute('aria-invalid', String(bad.indexOf(id) >= 0)); });
    // corte lateral: losa, columnas del frente y del fondo con sus alturas, y el plano de paneles inclinado
    var dep = cp && cp.box ? cp.d : d.D * 0.7, sx = 310 / Math.max(dep, 4), sy = 26, base = 190, x0 = 120, x1 = x0 + dep * sx, yF = base - c.h0 * sy, yB = base - c.h1 * sy, o = [];
    o.push('<rect x="20" y="' + base + '" width="520" height="14" fill="#D9D4C8"/><text x="30" y="' + (base + 30) + '" font-size="12" fill="#5A6475">Losa de azotea</text>');
    o.push('<g fill="#8E8A82"><rect x="' + (x1 - 6) + '" y="' + yF + '" width="8" height="' + (base - yF) + '"/><rect x="' + (x0 - 2) + '" y="' + yB + '" width="8" height="' + (base - yB) + '"/></g>');
    o.push('<line x1="' + (x1 + 4) + '" y1="' + (yF - 6) + '" x2="' + (x0 - 4) + '" y2="' + (yB - 6) + '" stroke="#1F3A66" stroke-width="9" stroke-linecap="round"/><line x1="' + (x1 + 4) + '" y1="' + (yF - 6) + '" x2="' + (x0 - 4) + '" y2="' + (yB - 6) + '" stroke="#9FB4D6" stroke-width="1" stroke-dasharray="14 3"/>');
    o.push('<g font-size="13" font-weight="700" fill="#8A6418"><text x="' + (x1 + 14) + '" y="' + ((yF + base) / 2) + '">Inicio ' + nf1.format(c.h0) + ' m</text><text x="' + (x1 + 14) + '" y="' + ((yF + base) / 2 + 16) + '" font-weight="400" font-size="11.5" fill="#5A6475">frente (calle)</text>' +
      '<text x="' + (x0 - 12) + '" y="' + ((yB + base) / 2) + '" text-anchor="end">Fin ' + nf1.format(c.h1) + ' m</text><text x="' + (x0 - 12) + '" y="' + ((yB + base) / 2 + 16) + '" text-anchor="end" font-weight="400" font-size="11.5" fill="#5A6475">fondo</text></g>');
    o.push('<text x="' + ((x0 + x1) / 2) + '" y="' + (base + 30) + '" text-anchor="middle" font-size="12" fill="#5A6475">' + nf1.format(dep) + ' m · inclinación ' + nf1.format(Math.abs(Math.atan2(c.h1 - c.h0, dep)) * 180 / Math.PI) + '°</text>');
    var svgS = $('#cpSide'); var top = Math.min(yF, yB) - 30; svgS.setAttribute('viewBox', '0 ' + top + ' 560 ' + (base + 44 - top)); svgS.innerHTML = o.join('');
    $('#cpSum').innerHTML = bad.length ? '<b style="color:#C0392B">Las alturas van de 2 a 8 m.</b>' : en.kwp && cp && cp.box ?
      'Se agrupan <b>' + en.panels + ' paneles</b> en un solo bloque de ' + cp.cols + ' columnas × ' + cp.rows + ' filas (' + nf1.format(cp.w) + ' × ' + nf1.format(cp.d) + ' m), dentro del área del carport y sin paneles sobre los obstáculos, con columnas de acero a cada 4 m como máximo. Después de guardar puedes mover los vértices dorados del área en el plano.' + (en.fits ? '' : ' <b style="color:#C0392B">Faltan ' + (en.panelsWanted - en.panels) + ' paneles: no caben en el área.</b>') :
      'Activa los paneles solares del proyecto para armar el carport.';
    $('#cpSave').disabled = !!bad.length;
  }
  function cpOpen() {
    if (!cpDlg) return;
    var c = draft && draft.carport && draft.carport.on ? draft.carport : { h0: 2.5, h1: 3.5 };
    $('#cpH0').value = c.h0.toFixed(1); $('#cpH1').value = c.h1.toFixed(1); $('#cpOff').hidden = !(draft && draft.carport && draft.carport.on);
    cpPreview();
    if (cpDlg.showModal) cpDlg.showModal(); else cpDlg.setAttribute('open', '');
  }
  function cpClose() { if (cpDlg.close) cpDlg.close(); else cpDlg.removeAttribute('open'); }
  function cpSave(on) {
    var keepPts = draft.carport && draft.carport.pts; draft.carport = on ? cpVals() : null; if (on && keepPts) draft.carport.pts = keepPts; if (on) cpArea(); cpClose(); draw();
    rectify().then(function (rect) { applyRoof(rect, true); });
  }
  if (cpDlg) {
    $('#azCp').addEventListener('click', cpOpen);
    ['#cpH0', '#cpH1'].forEach(function (id) { $(id).addEventListener('input', cpPreview); });
    $('#cpSave').addEventListener('click', function () { cpSave(true); });
    $('#cpOff').addEventListener('click', function () { cpSave(false); });
    $('#cpCancel').addEventListener('click', cpClose); $('#cpX').addEventListener('click', cpClose);
  }
  window.RinovaAzotea.open = open; window.RinovaAzotea.close = function () { if (isOpen()) close(); }; window.RinovaAzotea.isInline = function () { return !!inline; };
  /* ---------- Visor: pantalla completa, zoom, PDF y WhatsApp ----------
     Arma las láminas con lo que está marcado ahora (aunque aún no se aplique): plano de acomodo, FV-01 y FV-02. */
  function viewerCfg() {
    var V = window.RinovaPlanos, P = $('#azPlan'); if (!V || !P) return Promise.resolve(null);
    return rectify().then(function (rect) {
      var p = E.project(), roof = Object.assign({}, roofForSim());
      live = img ? Object.assign({}, img, { rect: rect || img.rect || null }) : null;
      if (img) roof.id = '__live';
      var en = Object.assign({}, p.energy, { roof: roof }), sp = Object.assign({}, p, { energy: en }), r = E.simulate({ energy: en }), e = r.energy || {};
      var vb = (P.getAttribute('viewBox') || '0 0 800 600').split(/[\s,]+/).map(Number), bw = V.VW - 120, bh = V.VH - V.TB - 90, d = roofDims();
      var sum = (e.kwp ? e.panels + ' módulos · ' + nf1.format(e.kwp) + ' kWp' : '') + (e.panelsWanted && !e.fits ? ' · faltan ' + (e.panelsWanted - e.panels) : '');
      var date = new Date().toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
      var acomodo = V.frame('<text x="60" y="44" font-size="15" font-weight="700" fill="#18202B">PLANO DE ACOMODO DE PANELES</text><text x="60" y="62" font-size="11.5" fill="#5A6475">' + esc(($('#azPlanSum').textContent || '').replace(/^·\s*/, '')) + ' · azotea ' + nf1.format(d.W) + ' × ' + nf1.format(d.D) + ' m</text>' +
        '<svg x="60" y="74" width="' + bw + '" height="' + (bh - 10) + '" viewBox="' + vb.join(' ') + '" preserveAspectRatio="xMidYMid meet">' + P.innerHTML + '</svg>',
        { code: 'FV-00', name: 'Plano de acomodo de paneles', sub: sum || 'Azotea', project: p.name, loc: r.city ? r.city.name : '', date: date });
      var pages = [{ name: 'Acomodo', svg: acomodo }];
      try {
        V.build(sp, r, {}).sheets.forEach(function (sh) { if (sh.code === 'FV-01' || sh.code === 'FV-02') pages.push({ name: sh.code === 'FV-01' ? 'FV-01 Azotea' : 'FV-02 Unifilar', svg: sh.render() }); });
      } catch (er) { }
      var slug = String(p.name || 'proyecto').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      return {
        title: 'Plano de azotea · ' + p.name, sub: sum, file: 'rinova-' + slug + '-azotea', pages: pages,
        wa: 'Te comparto el plano de azotea del proyecto "' + p.name + '"' + (e.kwp ? ': ' + e.panels + ' paneles solares (' + nf1.format(e.kwp) + ' kWp)' : '') + ' en una azotea de ' + nf1.format(d.W) + ' × ' + nf1.format(d.D) + ' m. Incluye acomodo, lámina FV-01 y diagrama unifilar FV-02. Hecho con RINOVAIA.'
      };
    });
  }
  function viewer(k, btn) {
    var VP = window.RinovaVisorPlano; if (!VP) return;
    if (btn) btn.disabled = true;
    viewerCfg().then(function (c) {
      if (btn) btn.disabled = false;
      if (!c) return;
      if (k === 'pdf') VP.download(c, btn); else if (k === 'wa') { VP.open(c); setTimeout(function () { var b = document.querySelector('.vp-dlg [data-vp="wa"]'); VP.share(c, b); }, 50); }
      else VP.open(c);
    }, function () { if (btn) btn.disabled = false; });
  }
  box.addEventListener('click', function (e) {
    var b = e.target.closest('[data-azv]'); if (b) { viewer(b.dataset.azv, b); return; }
    if (e.target.closest('#azPlan')) viewer('ver');
  });
  dlg.addEventListener('close', function () { drag = null; });
  window.addEventListener('resize', function () { if (isOpen()) { wideUI(); draw(); } });
  $('#btnAzotea').addEventListener('click', function () { open(); });
})();
