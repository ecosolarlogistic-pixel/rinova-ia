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
  var draft = null, img = null, imgChanged = false, mode = 'ok', drag = null;
  function roofDims() { var r = E.result(); return { W: r.W, D: r.D }; }
  function newId() { return 'az' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function open() {
    var p = E.project(), rf = p.energy && p.energy.roof;
    draft = rf ? JSON.parse(JSON.stringify(rf)) : { id: null, name: '', rot: 0, frame: { x: 0, y: 0, w: 1, h: 1 }, zones: [] };
    img = draft.id ? imgGet(draft.id) : null; imgChanged = false;
    if (draft.id && !img) draft.id = null; // la imagen no está en este navegador: se conservan las zonas
    setMode(img ? (draft.zones.length ? 'ok' : 'frame') : 'ok');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    draw();
  }
  function close() { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); }
  var HELP = {
    frame: 'Arrastra un rectángulo sobre el borde de la azotea en tu plano. Ese rectángulo equivale a la azotea del proyecto ({W} × {D} m).',
    ok: 'Dibuja las áreas libres donde sí se pueden instalar paneles. Puedes marcar varias; los paneles se acomodan solo dentro de ellas.',
    no: 'Marca tinacos, domos, cubo de escalera, equipos o zonas con sombra: ahí no se pone ningún panel.'
  };
  function setMode(m) {
    if (m === 'frame' && !img) m = 'ok';
    mode = m;
    Array.prototype.forEach.call($('#azMode').querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === m)); b.disabled = b.dataset.v === 'frame' && !img; });
    var d = roofDims();
    $('#azHelp').textContent = HELP[m].replace('{W}', nf1.format(d.W)).replace('{D}', nf1.format(d.D));
  }
  // Sistema de coordenadas del dibujo: píxeles de la imagen, o la azotea a escala si no hay imagen
  function view() {
    var d = roofDims();
    if (img) { var fr = draft.frame; return { vw: img.w, vh: img.h, fx: fr.x * img.w, fy: fr.y * img.h, fw: fr.w * img.w, fh: fr.h * img.h, W: d.W, D: d.D }; }
    var s = 1000 / Math.max(d.W, d.D), pad = 60;
    return { vw: d.W * s + pad * 2, vh: d.D * s + pad * 2, fx: pad, fy: pad, fw: d.W * s, fh: d.D * s, W: d.W, D: d.D };
  }
  function roofForSim() { return { id: draft.id || (img ? 'tmp' : null), name: draft.name, rot: 0, frame: draft.frame, zones: draft.zones }; }
  function sim() {
    var p = E.project();
    return E.simulate({ energy: Object.assign({}, p.energy, { roof: roofForSim() }) }).energy;
  }
  function el(tag, at) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); return e; }
  function draw() {
    var v = view(), u = Math.max(v.vw, v.vh) / 600, en = sim();
    svg.setAttribute('viewBox', '0 0 ' + v.vw + ' ' + v.vh);
    svg.innerHTML = '';
    var defs = el('defs', {}); defs.innerHTML = '<pattern id="azHatch" width="' + 8 * u + '" height="' + 8 * u + '" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="' + 8 * u + '" height="' + 8 * u + '" fill="rgba(192,57,43,.18)"/><line x1="0" y1="0" x2="0" y2="' + 8 * u + '" stroke="#C0392B" stroke-width="' + 1.4 * u + '"/></pattern>'; svg.appendChild(defs);
    if (img) {
      svg.appendChild(el('image', { href: img.src, x: 0, y: 0, width: img.w, height: img.h, preserveAspectRatio: 'none' }));
      svg.appendChild(el('path', { d: 'M0 0H' + v.vw + 'V' + v.vh + 'H0Z M' + v.fx + ' ' + v.fy + 'v' + v.fh + 'h' + v.fw + 'v' + -v.fh + 'Z', fill: 'rgba(15,23,42,.38)', 'fill-rule': 'evenodd' }));
    } else svg.appendChild(el('rect', { x: v.fx, y: v.fy, width: v.fw, height: v.fh, fill: '#F4F5F7' }));
    var X = function (m) { return v.fx + m / v.W * v.fw; }, Y = function (m) { return v.fy + m / v.D * v.fh; };
    // paneles que caben (todos, en tenue) y los que usa el sistema
    var all = PR.pvLayout(Object.assign({}, E.project(), { energy: Object.assign({}, E.project().energy, { roof: roofForSim() }) }), v.W, v.D, 9999), used = en && en.layout ? en.layout.length : 0;
    all.forEach(function (q, k) { svg.appendChild(el('rect', { x: X(q.x), y: Y(q.y), width: q.w / v.W * v.fw, height: q.h / v.D * v.fh, fill: k < used ? '#1F3A66' : 'rgba(31,58,102,.25)', stroke: '#9FB4D6', 'stroke-width': 0.6 * u })); });
    draft.zones.forEach(function (z, k) {
      var a = { x: v.fx + z.x * v.fw, y: v.fy + z.y * v.fh, width: z.w * v.fw, height: z.h * v.fh };
      svg.appendChild(el('rect', Object.assign(a, z.t === 'no' ? { fill: 'url(#azHatch)', stroke: '#C0392B', 'stroke-width': 2 * u } : { fill: 'rgba(46,139,87,.14)', stroke: '#2E8B57', 'stroke-width': 2 * u, 'stroke-dasharray': 6 * u + ' ' + 4 * u })));
      var t = el('text', { x: a.x + 6 * u, y: a.y + 16 * u, 'font-size': 14 * u, 'font-weight': 700, fill: z.t === 'no' ? '#C0392B' : '#1E6B43', 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 3 * u }); t.textContent = (z.t === 'no' ? 'O' : 'Z') + (k + 1); svg.appendChild(t);
    });
    svg.appendChild(el('rect', { x: v.fx, y: v.fy, width: v.fw, height: v.fh, fill: 'none', stroke: '#B8862B', 'stroke-width': 3 * u }));
    var t1 = el('text', { x: v.fx + v.fw / 2, y: Math.min(v.vh - 4 * u, v.fy + v.fh + 18 * u), 'font-size': 15 * u, 'font-weight': 700, 'text-anchor': 'middle', fill: '#B8862B', 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 3 * u }); t1.textContent = 'Frente ' + nf1.format(v.W) + ' m (calle)'; svg.appendChild(t1);
    var cx = Math.max(16 * u, v.fx - 8 * u), cy = v.fy + v.fh / 2, t2 = el('text', { x: cx, y: cy, 'font-size': 15 * u, 'font-weight': 700, 'text-anchor': 'middle', fill: '#B8862B', transform: 'rotate(-90 ' + cx + ' ' + cy + ')', 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 3 * u }); t2.textContent = 'Fondo ' + nf1.format(v.D) + ' m'; svg.appendChild(t2);
    if (drag && drag.cur) { var r = norm(drag.a, drag.cur); svg.appendChild(el('rect', { x: r.x, y: r.y, width: r.w, height: r.h, fill: mode === 'no' ? 'rgba(192,57,43,.2)' : mode === 'ok' ? 'rgba(46,139,87,.2)' : 'rgba(184,134,43,.15)', stroke: mode === 'no' ? '#C0392B' : mode === 'ok' ? '#2E8B57' : '#B8862B', 'stroke-width': 2 * u, 'stroke-dasharray': 5 * u + ' ' + 3 * u })); }
    list(v); stats(v, all.length, en); imgUI();
  }
  function list(v) {
    $('#azList').innerHTML = draft.zones.map(function (z, k) {
      var w = z.w * v.W, h = z.h * v.D;
      return '<li><i style="background:' + (z.t === 'no' ? '#C0392B' : '#2E8B57') + '"></i><span>' + (z.t === 'no' ? 'Obstáculo O' : 'Zona útil Z') + (k + 1) + ' · ' + nf1.format(w) + ' × ' + nf1.format(h) + ' m (' + nf1.format(w * h) + ' m²)</span><button type="button" data-del="' + k + '" aria-label="Quitar">×</button></li>';
    }).join('');
  }
  function stats(v, cap, en) {
    var ok = draft.zones.filter(function (z) { return z.t === 'ok'; }), area = ok.length ? ok.reduce(function (s, z) { return s + z.w * v.W * z.h * v.D; }, 0) : v.W * v.D;
    var t = '<b>' + (ok.length ? 'Área útil marcada' : 'Toda la azotea') + ':</b> ' + nf1.format(area) + ' m²<br><b>Caben ' + cap + ' paneles</b> (' + nf1.format(cap * PR.FV.panelW / 1000) + ' kWp)';
    if (en && en.kwp) t += '<br>El sistema ' + (en.exact ? 'que pediste' : 'calculado') + ' usa ' + en.panels + ' de ' + en.panelsWanted + (en.fits ? '' : ' · <b style="color:#C0392B">faltan ' + (en.panelsWanted - en.panels) + '</b>');
    if (!ok.length && draft.zones.length) t += '<br><small>Sin zonas útiles se usa toda la azotea menos los obstáculos.</small>';
    if (img) { var ar = v.fw / v.fh, pr = v.W / v.D; if (Math.abs(Math.log(ar / pr)) > 0.25) t += '<br><small style="color:#9A5B00">El contorno marcado es de proporción ' + nf1.format(ar) + ':1 y la azotea del proyecto mide ' + nf1.format(v.W) + ' × ' + nf1.format(v.D) + ' m (' + nf1.format(pr) + ':1). Revisa el contorno o ajusta frente y fondo del proyecto para que las medidas coincidan.</small>'; }
    $('#azStats').innerHTML = t;
  }
  function pt(e) { var m = svg.getScreenCTM(); if (!m) return { x: 0, y: 0 }; var q = svg.createSVGPoint(); q.x = e.clientX; q.y = e.clientY; q = q.matrixTransform(m.inverse()); return { x: q.x, y: q.y }; }
  function norm(a, b) { return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) }; }
  var raf = 0;
  svg.addEventListener('pointerdown', function (e) { if (e.button > 0) return; e.preventDefault(); svg.setPointerCapture && svg.setPointerCapture(e.pointerId); drag = { a: pt(e), cur: null }; });
  svg.addEventListener('pointermove', function (e) { if (!drag) return; drag.cur = pt(e); if (!raf) raf = requestAnimationFrame(function () { raf = 0; draw(); }); });
  function up(e) {
    if (!drag) return;
    var d = drag; drag = null; if (!d.cur) { draw(); return; }
    var v = view(), r = norm(d.a, pt(e)), min = Math.max(v.vw, v.vh) * 0.015;
    if (r.w < min || r.h < min) { draw(); return; }
    if (mode === 'frame') {
      var x0 = Math.max(0, r.x), y0 = Math.max(0, r.y), x1 = Math.min(v.vw, r.x + r.w), y1 = Math.min(v.vh, r.y + r.h);
      draft.frame = { x: x0 / v.vw, y: y0 / v.vh, w: (x1 - x0) / v.vw, h: (y1 - y0) / v.vh };
      setMode('ok');
    } else {
      var zx0 = Math.max(0, (r.x - v.fx) / v.fw), zy0 = Math.max(0, (r.y - v.fy) / v.fh), zx1 = Math.min(1, (r.x + r.w - v.fx) / v.fw), zy1 = Math.min(1, (r.y + r.h - v.fy) / v.fh);
      if (zx1 - zx0 > 0.01 && zy1 - zy0 > 0.01 && draft.zones.length < 40) draft.zones.push({ x: zx0, y: zy0, w: zx1 - zx0, h: zy1 - zy0, t: mode });
      else E.toast('Dibuja la zona dentro del contorno de la azotea.');
    }
    draw();
  }
  svg.addEventListener('pointerup', up);
  svg.addEventListener('pointercancel', function () { drag = null; draw(); });

  $('#azMode').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && !b.disabled) setMode(b.dataset.v); });
  $('#azList').addEventListener('click', function (e) { var b = e.target.closest('button[data-del]'); if (!b) return; draft.zones.splice(+b.dataset.del, 1); draw(); });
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
      setMode(found ? 'ok' : 'frame'); draw();
      E.toast(found ? 'Plano cargado y contorno de la azotea detectado. Marca las zonas útiles y los obstáculos.' : 'Plano cargado. Arrastra sobre el borde de la azotea para marcar su contorno.');
    }).catch(function () { imgUI(); E.toast(isPdf ? 'No se pudo leer el PDF. Prueba con una foto o captura del plano.' : 'No se pudo leer la imagen. Prueba con JPG o PNG.'); });
  });
  $('#azRot').addEventListener('click', function () {
    if (!img) return;
    rotate90(img.src).then(function (c) { img = pack(c, img.name); imgChanged = true; draft.rot = (draft.rot + 90) % 360; draft.frame = autoFrame(c); setMode(draft.frame.w < 0.999 || draft.frame.h < 0.999 ? 'ok' : 'frame'); draw(); });
  });
  $('#azDelImg').addEventListener('click', function () { img = null; imgChanged = true; draft.frame = { x: 0, y: 0, w: 1, h: 1 }; draft.name = ''; setMode('ok'); draw(); });
  $('#azReset').addEventListener('click', function () { draft.zones = []; draw(); E.toast('Se usará toda la azotea (con 0.80 m de margen perimetral).'); });
  $('#azCancel').addEventListener('click', close);
  $('#azClose').addEventListener('click', close);
  $('#azGo').addEventListener('click', function () {
    var p = E.project(), old = p.energy && p.energy.roof && p.energy.roof.id;
    if (imgChanged) {
      if (old) imgDel(old);
      draft.id = null;
      if (img) { var id = newId(); if (imgSet(id, img)) draft.id = id; else E.toast('El navegador no tiene espacio para guardar la imagen; se guardan solo las zonas.'); }
    }
    var roof = draft.id || draft.zones.length ? { id: draft.id, name: draft.id ? draft.name : '', rot: draft.rot, frame: draft.frame, zones: draft.zones } : null;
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
