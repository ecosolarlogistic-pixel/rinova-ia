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
      try { localStorage.setItem(IKEY + id, JSON.stringify({ src: v.lite || v.src, w: v.w, h: v.h, name: v.name })); return true; } catch (e2) { return false; }
    }
  }
  window.RinovaAzotea = { img: function (p) { var r = p && p.energy && p.energy.roof; return r && r.id ? imgGet(r.id) : null; } };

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
  var draft = null, img = null, imgChanged = false, mode = 'ok', drag = null, dimsTouched = false;
  function projDims() { var r = E.result(); return { W: r.W, D: r.D }; }
  // Medidas de la azotea en el diálogo: las reales capturadas o, si no, la huella del proyecto
  function roofDims() { var pd = projDims(); return { W: draft && draft.W || pd.W, D: draft && draft.D || pd.D }; }
  // Con plano y sin medidas capturadas a mano: el fondo sale de la proporción del contorno marcado
  function autoDims() {
    if (!img || dimsTouched || !draft.frameSet) return;
    var pd = projDims(), W = draft.W || pd.W, fw = draft.frame.w * img.w, fh = draft.frame.h * img.h;
    draft.W = Math.round(W * 10) / 10; draft.D = Math.round(W * fh / fw * 10) / 10;
  }
  // Cambia el contorno sin mover lo ya dibujado sobre la foto: las zonas se guardan relativas al contorno, así que se recalculan
  function remap(fr, from, zones) {
    from = from || draft.frame; zones = zones || draft.zones;
    draft.zones = zones.map(function (z) {
      var x0 = from.x + z.x * from.w, y0 = from.y + z.y * from.h, x1 = x0 + z.w * from.w, y1 = y0 + z.h * from.h;
      // sin recortar: si el contorno crece, lo dibujado fuera vuelve a contar (el recorte se hace al calcular)
      return { x: (x0 - fr.x) / fr.w, y: (y0 - fr.y) / fr.h, w: (x1 - x0) / fr.w, h: (y1 - y0) / fr.h, t: z.t };
    });
    draft.frame = fr;
  }
  // Contorno propuesto en una foto (no se puede detectar solo): rectángulo centrado con la proporción del proyecto; se ajusta con las esquinas
  function defaultFrame() {
    var d = roofDims(), ar = d.W / d.D, iw = img.w, ih = img.h, w = iw * 0.6, h = w / ar;
    if (h > ih * 0.6) { h = ih * 0.6; w = h * ar; }
    return { x: (iw - w) / 2 / iw, y: (ih - h) / 2 / ih, w: w / iw, h: h / ih };
  }
  function dimsUI() { var d = roofDims(); if (document.activeElement !== $('#azW')) $('#azW').value = d.W.toFixed(1); if (document.activeElement !== $('#azD')) $('#azD').value = d.D.toFixed(1); }
  function newId() { return 'az' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function open() {
    var p = E.project(), rf = p.energy && p.energy.roof;
    draft = rf ? JSON.parse(JSON.stringify(rf)) : { id: null, name: '', rot: 0, frame: { x: 0, y: 0, w: 1, h: 1 }, zones: [], rack: 'normal' };
    draft.frameSet = true; dimsTouched = !!(rf && rf.W);
    img = draft.id ? imgGet(draft.id) : null; imgChanged = false;
    // plano guardado antes sin contorno marcado (toda la foto): se pide marcarlo
    var propose = img && !(rf && rf.W) && draft.frame.w >= 0.999 && draft.frame.h >= 0.999;
    $('#azRack').value = draft.rack === 'compacto' ? 'compacto' : 'normal';
    if (draft.id && !img) draft.id = null; // la imagen no está en este navegador: se conservan las zonas
    if (propose) remap(defaultFrame());
    setMode(propose || (img && !draft.zones.length) ? 'frame' : 'ok');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    draw();
  }
  function close() { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); }
  var HELP = {
    frame: '<b>Paso 1 · Contorno.</b> Mueve las 4 esquinas doradas al borde de la azotea (sin calle ni vecinos) o arrastra un rectángulo nuevo. Escribe su frente real en metros; el fondo se calcula solo. Los paneles se acomodan al momento.',
    ok: '<b>Paso 2 · Zona útil.</b> Dibuja las áreas libres donde sí van paneles (puedes marcar varias). Si no marcas ninguna, se usa toda la azotea con 0.80 m de margen.',
    no: '<b>Paso 3 · Obstáculos.</b> Marca domos, tragaluces, cubo de escalera, pérgolas, tinacos, equipos o zonas con sombra: ahí no se pone ningún panel, salvo que marques «Instalar paneles encima» (pérgola o techumbre).'
  };
  function setMode(m) {
    if (m === 'frame' && !img) m = 'ok';
    mode = m;
    Array.prototype.forEach.call($('#azMode').querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === m)); b.disabled = b.dataset.v === 'frame' && !img; });
    $('#azHelp').innerHTML = HELP[m];
  }
  // Sistema de coordenadas del dibujo: píxeles de la imagen, o la azotea a escala si no hay imagen
  function view() {
    var d = roofDims();
    if (img) { var fr = draft.frame; return { vw: img.w, vh: img.h, fx: fr.x * img.w, fy: fr.y * img.h, fw: fr.w * img.w, fh: fr.h * img.h, W: d.W, D: d.D }; }
    var s = 1000 / Math.max(d.W, d.D), pad = 60;
    return { vw: d.W * s + pad * 2, vh: d.D * s + pad * 2, fx: pad, fy: pad, fw: d.W * s, fh: d.D * s, W: d.W, D: d.D };
  }
  function roofForSim() {
    var o = { id: draft.id || (img ? 'tmp' : null), name: draft.name, rot: 0, frame: draft.frame, zones: draft.zones, rack: draft.rack };
    if ((img || dimsTouched) && draft.W && draft.D) { o.W = draft.W; o.D = draft.D; }
    return o;
  }
  function sim() {
    var p = E.project();
    return E.simulate({ energy: Object.assign({}, p.energy, { roof: roofForSim() }) }).energy;
  }
  function el(tag, at) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); return e; }
  function draw() {
    var v = view(), en = sim(), vb = [0, 0, v.vw, v.vh];
    // con el contorno marcado, se acerca a la azotea (en modo Contorno se ve la foto completa)
    if (img && draft.frameSet && mode !== 'frame' && (draft.frame.w < 0.95 || draft.frame.h < 0.95)) {
      var pad = Math.max(v.fw, v.fh) * 0.12; vb = [Math.max(0, v.fx - pad), Math.max(0, v.fy - pad), 0, 0];
      vb[2] = Math.min(v.vw, v.fx + v.fw + pad) - vb[0]; vb[3] = Math.min(v.vh, v.fy + v.fh + pad) - vb[1];
    }
    var u = Math.max(vb[2], vb[3]) / 600;
    svg.setAttribute('viewBox', vb.join(' '));
    svg.innerHTML = '';
    var defs = el('defs', {}); defs.innerHTML = '<pattern id="azHatch" width="' + 8 * u + '" height="' + 8 * u + '" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="' + 8 * u + '" height="' + 8 * u + '" fill="rgba(192,57,43,.18)"/><line x1="0" y1="0" x2="0" y2="' + 8 * u + '" stroke="#C0392B" stroke-width="' + 1.4 * u + '"/></pattern>'; svg.appendChild(defs);
    if (img) {
      svg.appendChild(el('image', { href: img.src, x: 0, y: 0, width: img.w, height: img.h, preserveAspectRatio: 'none' }));
      svg.appendChild(el('path', { d: 'M0 0H' + v.vw + 'V' + v.vh + 'H0Z M' + v.fx + ' ' + v.fy + 'v' + v.fh + 'h' + v.fw + 'v' + -v.fh + 'Z', fill: 'rgba(15,23,42,.38)', 'fill-rule': 'evenodd' }));
    } else svg.appendChild(el('rect', { x: v.fx, y: v.fy, width: v.fw, height: v.fh, fill: '#F4F5F7' }));
    var X = function (m) { return v.fx + m / v.W * v.fw; }, Y = function (m) { return v.fy + m / v.D * v.fh; };
    // paneles que caben (todos, en tenue) y los que usa el sistema
    var pd = projDims(), pending = img && !draft.frameSet;
    var all = pending ? [] : PR.pvLayoutRoof(Object.assign({}, E.project(), { energy: Object.assign({}, E.project().energy, { roof: roofForSim() }) }), pd.W, pd.D, 9999), used = en && en.layoutRoof ? en.layoutRoof.length : 0;
    all.forEach(function (q, k) { svg.appendChild(el('rect', { x: X(q.x), y: Y(q.y), width: q.w / v.W * v.fw, height: q.h / v.D * v.fh, fill: k < used ? '#1F3A66' : 'rgba(31,58,102,.25)', stroke: '#9FB4D6', 'stroke-width': 0.6 * u })); });
    draft.zones.forEach(function (z, k) {
      var a = { x: v.fx + z.x * v.fw, y: v.fy + z.y * v.fh, width: z.w * v.fw, height: z.h * v.fh };
      svg.appendChild(el('rect', Object.assign(a, z.t === 'no' ? { fill: 'url(#azHatch)', stroke: '#C0392B', 'stroke-width': 2 * u } : z.t === 'top' ? { fill: 'rgba(184,134,43,.12)', stroke: '#B8862B', 'stroke-width': 2.4 * u, 'stroke-dasharray': 3 * u + ' ' + 3 * u } : { fill: 'rgba(46,139,87,.14)', stroke: '#2E8B57', 'stroke-width': 2 * u, 'stroke-dasharray': 6 * u + ' ' + 4 * u })));
      var t = el('text', { x: a.x + 6 * u, y: a.y + 16 * u, 'font-size': 14 * u, 'font-weight': 700, fill: z.t === 'no' ? '#C0392B' : z.t === 'top' ? '#8A6418' : '#1E6B43', 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 3 * u }); t.textContent = (z.t === 'ok' ? 'Z' : 'O') + (k + 1); svg.appendChild(t);
    });
    if (pending) {
      var msg = el('text', { x: v.vw / 2, y: v.vh * 0.12, 'font-size': 22 * u, 'font-weight': 700, 'text-anchor': 'middle', fill: '#fff', 'paint-order': 'stroke', stroke: '#0F172A', 'stroke-width': 5 * u }); msg.textContent = 'Arrastra un rectángulo sobre la azotea';
      svg.appendChild(msg); dragRect(v, u); list(v); stats(v, 0, null); imgUI(); dimsUI(); return;
    }
    all.forEach(function (q, k) { if (q.top) svg.appendChild(el('rect', { x: X(q.x), y: Y(q.y), width: q.w / v.W * v.fw, height: q.h / v.D * v.fh, fill: k < used ? '#2B4C80' : 'rgba(43,76,128,.3)', stroke: '#E8C77A', 'stroke-width': 0.7 * u })); });
    svg.appendChild(el('rect', { x: v.fx, y: v.fy, width: v.fw, height: v.fh, fill: 'none', stroke: '#B8862B', 'stroke-width': 3 * u }));
    var t1 = el('text', { x: v.fx + v.fw / 2, y: Math.min(vb[1] + vb[3] - 4 * u, v.fy + v.fh + 18 * u), 'font-size': 15 * u, 'font-weight': 700, 'text-anchor': 'middle', fill: '#B8862B', 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 3 * u }); t1.textContent = 'Frente ' + nf1.format(v.W) + ' m (calle)'; svg.appendChild(t1);
    var cx = Math.max(vb[0] + 16 * u, v.fx - 8 * u), cy = v.fy + v.fh / 2, t2 = el('text', { x: cx, y: cy, 'font-size': 15 * u, 'font-weight': 700, 'text-anchor': 'middle', fill: '#B8862B', transform: 'rotate(-90 ' + cx + ' ' + cy + ')', 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 3 * u }); t2.textContent = 'Fondo ' + nf1.format(v.D) + ' m'; svg.appendChild(t2);
    if (img) corners(v).forEach(function (c) { svg.appendChild(el('circle', { cx: c[0], cy: c[1], r: 9 * u, fill: '#E5B64A', stroke: '#fff', 'stroke-width': 3 * u, style: 'cursor:nwse-resize' })); });
    lastU = u;
    planDraw(v, all, used);
    dragRect(v, u);
    list(v); stats(v, all.length, en); imgUI(); dimsUI();
  }
  // Plano limpio a escala debajo de la foto: azotea, zonas, obstáculos, pérgolas y el acomodo de paneles (se actualiza solo)
  function clipZ(z) { var x = Math.max(0, z.x), y = Math.max(0, z.y); return { x: x, y: y, w: Math.max(0, Math.min(1, z.x + z.w) - x), h: Math.max(0, Math.min(1, z.y + z.h) - y), t: z.t }; }
  function planDraw(v, all, used) {
    var P = $('#azPlan'); if (!P) return;
    var s = 760 / Math.max(v.W, v.D * 1.2), m = 46, W = v.W * s, D = v.D * s, o = [], f = function (n) { return Math.round(n * 10) / 10; };
    o.push('<rect x="' + m + '" y="' + m / 2 + '" width="' + f(W) + '" height="' + f(D) + '" fill="#F4F5F7" stroke="#18202B" stroke-width="3"/>');
    draft.zones.map(clipZ).forEach(function (z, k) {
      var a = 'x="' + f(m + z.x * W) + '" y="' + f(m / 2 + z.y * D) + '" width="' + f(z.w * W) + '" height="' + f(z.h * D) + '"';
      o.push(z.t === 'no' ? '<rect ' + a + ' fill="rgba(192,57,43,.14)" stroke="#C0392B" stroke-width="1.5"/>' : z.t === 'top' ? '<rect ' + a + ' fill="rgba(184,134,43,.12)" stroke="#B8862B" stroke-width="1.5" stroke-dasharray="4 3"/>' : '<rect ' + a + ' fill="rgba(46,139,87,.08)" stroke="#2E8B57" stroke-width="1.2" stroke-dasharray="6 4"/>');
    });
    all.forEach(function (q, k) { o.push('<rect x="' + f(m + q.x * s) + '" y="' + f(m / 2 + q.y * s) + '" width="' + f(q.w * s) + '" height="' + f(q.h * s) + '" fill="' + (k < used ? (q.top ? '#2B4C80' : '#1F3A66') : 'rgba(31,58,102,.18)') + '" stroke="' + (q.top ? '#E8C77A' : '#9FB4D6') + '" stroke-width=".6"/>'); });
    draft.zones.map(clipZ).forEach(function (z, k) { if (z.t === 'ok' || !z.w) return; o.push('<text x="' + f(m + z.x * W + 4) + '" y="' + f(m / 2 + z.y * D + 13) + '" font-size="12" font-weight="700" fill="' + (z.t === 'no' ? '#C0392B' : '#8A6418') + '" paint-order="stroke" stroke="#fff" stroke-width="3">O' + (k + 1) + (z.t === 'top' ? ' pérgola' : '') + '</text>'); });
    o.push('<g fill="#B8862B" font-size="13" font-weight="700"><text x="' + f(m + W / 2) + '" y="' + f(m / 2 + D + 20) + '" text-anchor="middle">Frente ' + nf1.format(v.W) + ' m (calle)</text><text x="' + (m - 10) + '" y="' + f(m / 2 + D / 2) + '" text-anchor="middle" transform="rotate(-90 ' + (m - 10) + ' ' + f(m / 2 + D / 2) + ')">Fondo ' + nf1.format(v.D) + ' m</text></g>');
    P.setAttribute('viewBox', '0 0 ' + f(W + m * 1.5) + ' ' + f(D + m * 1.2));
    P.innerHTML = o.join('');
    $('#azPlanSum').textContent = '· ' + Math.min(used, all.length) + ' paneles acomodados de ' + all.length + ' que caben';
  }
  function dragRect(v, u) { if (drag && drag.cur) { var r = norm(drag.a, drag.cur); svg.appendChild(el('rect', { x: r.x, y: r.y, width: r.w, height: r.h, fill: mode === 'no' ? 'rgba(192,57,43,.2)' : mode === 'ok' ? 'rgba(46,139,87,.2)' : 'rgba(184,134,43,.15)', stroke: mode === 'no' ? '#C0392B' : mode === 'ok' ? '#2E8B57' : '#B8862B', 'stroke-width': 2 * u, 'stroke-dasharray': 5 * u + ' ' + 3 * u })); } }
  function list(v) {
    $('#azList').innerHTML = draft.zones.map(function (z, k) {
      var c = clipZ(z), w = c.w * v.W, h = c.h * v.D, ob = z.t !== 'ok';
      return '<li><i style="background:' + (z.t === 'no' ? '#C0392B' : z.t === 'top' ? '#B8862B' : '#2E8B57') + '"></i><span>' + (z.t === 'ok' ? 'Zona útil Z' : z.t === 'top' ? 'Pérgola con paneles O' : 'Obstáculo O') + (k + 1) + ' · ' + nf1.format(w) + ' × ' + nf1.format(h) + ' m (' + nf1.format(w * h) + ' m²)' +
        (ob ? '<label class="az-top"><input type="checkbox" data-top="' + k + '"' + (z.t === 'top' ? ' checked' : '') + '> Instalar paneles encima (pérgola o techumbre)</label>' : '') + '</span><button type="button" data-del="' + k + '" aria-label="Quitar">×</button></li>';
    }).join('');
  }
  function stats(v, cap, en) {
    if (img && !draft.frameSet) { $('#azStats').innerHTML = '<b>Marca primero el contorno de la azotea</b> para calcular cuántos paneles caben.'; return; }
    var ok = draft.zones.map(clipZ).filter(function (z) { return z.t === 'ok' && z.w > 0; }), area = ok.length ? ok.reduce(function (s, z) { return s + z.w * v.W * z.h * v.D; }, 0) : v.W * v.D;
    var t = '<b>Azotea:</b> ' + nf1.format(v.W) + ' × ' + nf1.format(v.D) + ' m (' + nf1.format(v.W * v.D) + ' m²)<br><b>' + (ok.length ? 'Área útil marcada' : 'Área útil (toda la azotea)') + ':</b> ' + nf1.format(area) + ' m²<br><b>Caben ' + cap + ' paneles</b> (' + nf1.format(cap * PR.FV.panelW / 1000) + ' kWp)';
    if (en && en.kwp) t += '<br>El sistema ' + (en.exact ? 'que pediste' : 'calculado') + ' usa ' + en.panels + ' de ' + en.panelsWanted + (en.fits ? '' : ' · <b style="color:#C0392B">faltan ' + (en.panelsWanted - en.panels) + ' en total</b>' + (draft.rack !== 'compacto' ? ' (prueba el acomodo compacto)' : ''));
    if (en && en.kwp && en.capSinTop != null && en.capConTodo > en.capSinTop) {
      var W0 = en.panelsWanted, f = function (c) { return c >= W0 ? 'caben los ' + W0 : 'caben ' + c + ', faltan ' + (W0 - c) + ' en total'; };
      var nObs = draft.zones.filter(function (z) { return z.t === 'no'; }).length;
      t += '<div class="az-ask"><b>' + (nObs ? '¿Instalar también sobre la pérgola u obstáculos que lo permitan?' : 'Paneles sobre pérgola:') + '</b><br>Sin instalar encima: ' + f(en.capSinTop) + '.<br>Instalando sobre todos los obstáculos marcados: ' + f(en.capConTodo) + '.' + (nObs ? '<br><small>Marca «Instalar paneles encima» en el obstáculo que sea pérgola o techumbre; un domo o cubo de escalera déjalo sin marcar.</small>' : '') + '</div>';
    }
    if (!ok.length && draft.zones.length) t += '<br><small>Sin zonas útiles se usa toda la azotea menos los obstáculos.</small>';
    var pd = projDims();
    var diff = Math.abs(v.W / pd.W - 1) > 0.05 || Math.abs(v.D / pd.D - 1) > 0.05; $('#azFit').hidden = !diff;
    if (diff) t += '<br><small style="color:#6B7280">El 3D y las plantas usan la huella del proyecto (' + nf1.format(pd.W) + ' × ' + nf1.format(pd.D) + ' m) y el acomodo se ajusta a ella; la lámina FV-01 usa estas medidas reales. Usa «Ajustar el proyecto a estas medidas» para que todo coincida.</small>';
    $('#azStats').innerHTML = t;
  }
  function pt(e) { var m = svg.getScreenCTM(); if (!m) return { x: 0, y: 0 }; var q = svg.createSVGPoint(); q.x = e.clientX; q.y = e.clientY; q = q.matrixTransform(m.inverse()); return { x: q.x, y: q.y }; }
  function norm(a, b) { return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) }; }
  var raf = 0, lastU = 1;
  function corners(v) { return [[v.fx, v.fy], [v.fx + v.fw, v.fy], [v.fx + v.fw, v.fy + v.fh], [v.fx, v.fy + v.fh]]; }
  svg.addEventListener('pointerdown', function (e) {
    if (e.button > 0) return; e.preventDefault(); svg.setPointerCapture && svg.setPointerCapture(e.pointerId);
    var a = pt(e), k = -1;
    if (img) corners(view()).forEach(function (c, i) { if (Math.hypot(c[0] - a.x, c[1] - a.y) < 22 * lastU) k = i; });
    drag = k >= 0 ? { corner: k, a: a, cur: null, fr: Object.assign({}, draft.frame), zones: draft.zones.slice() } : { a: a, cur: null };
  });
  svg.addEventListener('pointermove', function (e) {
    if (!drag) return; drag.cur = pt(e);
    if (drag.corner != null) { // mueve la esquina: el contorno cambia y los paneles se reacomodan en vivo
      var f0 = drag.fr, x0 = f0.x, y0 = f0.y, x1 = f0.x + f0.w, y1 = f0.y + f0.h, px = Math.max(0, Math.min(1, drag.cur.x / img.w)), py = Math.max(0, Math.min(1, drag.cur.y / img.h)), k = drag.corner;
      if (k === 0 || k === 3) x0 = Math.min(px, x1 - 0.02); else x1 = Math.max(px, x0 + 0.02);
      if (k === 0 || k === 1) y0 = Math.min(py, y1 - 0.02); else y1 = Math.max(py, y0 + 0.02);
      remap({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, f0, drag.zones); autoDims();
    }
    if (!raf) raf = requestAnimationFrame(function () { raf = 0; draw(); });
  });
  function up(e) {
    if (!drag) return;
    var d = drag; drag = null; if (!d.cur) { draw(); return; }
    if (d.corner != null) { autoDims(); draw(); return; }
    var v = view(), r = norm(d.a, pt(e)), min = Math.max(v.vw, v.vh) * 0.015;
    if (r.w < min || r.h < min) { draw(); return; }
    if (mode === 'frame') {
      var x0 = Math.max(0, r.x), y0 = Math.max(0, r.y), x1 = Math.min(v.vw, r.x + r.w), y1 = Math.min(v.vh, r.y + r.h);
      remap({ x: x0 / v.vw, y: y0 / v.vh, w: (x1 - x0) / v.vw, h: (y1 - y0) / v.vh }); draft.frameSet = true;
      autoDims(); setMode('no');
      E.toast('Contorno marcado: ' + nf1.format(draft.W) + ' × ' + nf1.format(draft.D) + ' m. Corrige el frente o el fondo real si hace falta.');
    } else {
      var zx0 = (r.x - v.fx) / v.fw, zy0 = (r.y - v.fy) / v.fh, zx1 = (r.x + r.w - v.fx) / v.fw, zy1 = (r.y + r.h - v.fy) / v.fh;
      if (Math.min(1, zx1) - Math.max(0, zx0) > 0.01 && Math.min(1, zy1) - Math.max(0, zy0) > 0.01 && draft.zones.length < 40) draft.zones.push({ x: zx0, y: zy0, w: zx1 - zx0, h: zy1 - zy0, t: mode });
      else E.toast('Dibuja la zona dentro del contorno de la azotea.');
    }
    draw();
  }
  svg.addEventListener('pointerup', up);
  svg.addEventListener('pointercancel', function () { drag = null; draw(); });

  $('#azMode').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && !b.disabled) { setMode(b.dataset.v); draw(); } });
  $('#azList').addEventListener('click', function (e) { var b = e.target.closest('button[data-del]'); if (!b) return; draft.zones.splice(+b.dataset.del, 1); draw(); });
  $('#azList').addEventListener('change', function (e) { var c = e.target.closest('input[data-top]'); if (!c) return; var z = draft.zones[+c.dataset.top]; if (z) z.t = c.checked ? 'top' : 'no'; draw(); });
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
      draft.name = file.name; draft.frame = autoFrame(toCanvas(c, 1600)); draft.rot = 0;
      var found = draft.frame.w < 0.999 || draft.frame.h < 0.999;
      draft.zones = []; if (!found) draft.frame = defaultFrame(); draft.frameSet = true; autoDims();
      setMode(found ? 'ok' : 'frame'); draw();
      E.toast(found ? 'Plano cargado y contorno de la azotea detectado. Marca las zonas útiles y los obstáculos.' : 'Foto cargada. Mueve las esquinas doradas al borde de la azotea; los paneles se acomodan al momento.');
    }).catch(function () { imgUI(); E.toast(isPdf ? 'No se pudo leer el PDF. Prueba con una foto o captura del plano.' : 'No se pudo leer la imagen. Prueba con JPG o PNG.'); });
  });
  $('#azRot').addEventListener('click', function () {
    if (!img) return;
    rotate90(img.src).then(function (c) { img = pack(c, img.name); imgChanged = true; draft.rot = (draft.rot + 90) % 360; draft.zones = []; draft.frame = autoFrame(c); var fnd = draft.frame.w < 0.999 || draft.frame.h < 0.999; if (!fnd) draft.frame = defaultFrame(); draft.frameSet = true; autoDims(); setMode(fnd ? 'ok' : 'frame'); draw(); });
  });
  $('#azDelImg').addEventListener('click', function () { img = null; imgChanged = true; draft.frame = { x: 0, y: 0, w: 1, h: 1 }; draft.frameSet = true; draft.name = ''; if (!dimsTouched) { delete draft.W; delete draft.D; } setMode('ok'); draw(); });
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
    if (img && draft.frameSet && !draft.dTouched) { var fw = draft.frame.w * img.w, fh = draft.frame.h * img.h; draft.W = v; draft.D = Math.round(v * fh / fw * 10) / 10; dimsTouched = true; draw(); }
    else dimIn('W')(e);
  });
  $('#azD').addEventListener('input', function (e) { draft.dTouched = true; dimIn('D')(e); });
  $('#azRack').addEventListener('change', function (e) { draft.rack = e.target.value; draw(); });
  $('#azClose').addEventListener('click', close);
  $('#azGo').addEventListener('click', function () {
    if (img && !draft.frameSet) { setMode('frame'); E.toast('Primero arrastra un rectángulo sobre la azotea en la foto.'); return; }
    var p = E.project(), old = p.energy && p.energy.roof && p.energy.roof.id;
    if (imgChanged) {
      if (old) imgDel(old);
      draft.id = null;
      if (img) { var id = newId(); if (imgSet(id, img)) draft.id = id; else E.toast('El navegador no tiene espacio para guardar la imagen; se guardan solo las zonas.'); }
    }
    var real = (img || dimsTouched) && draft.W && draft.D;
    var roof = draft.id || draft.zones.length || real || draft.rack === 'compacto' ? { id: draft.id, name: draft.id ? draft.name : '', rot: draft.rot, frame: draft.frame, zones: draft.zones, rack: draft.rack } : null;
    if (roof && real) { roof.W = draft.W; roof.D = draft.D; }
    var en = Object.assign({}, p.energy); if (roof) en.roof = roof; else delete en.roof;
    p.energy = en;
    E.apply({}); E.refresh(); close();
    var r = E.result().energy;
    E.toast(r && r.kwp ? 'Azotea actualizada: caben ' + r.roofMax + ' paneles y el sistema usa ' + r.panels + '.' : 'Plano de azotea guardado.');
  });
  dlg.addEventListener('close', function () { drag = null; });
  window.addEventListener('resize', function () { if (dlg.open) draw(); });
  $('#btnAzotea').addEventListener('click', open);
})();
