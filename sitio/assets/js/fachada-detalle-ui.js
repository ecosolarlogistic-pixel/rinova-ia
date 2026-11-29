/* RINOVAIA — Planos → Mejorar fachada → «Fachada detallada desde una foto real».
   Sube la foto de una construcción existente, la lee (navegador y, si está activa, RINOVAIA AI), dibuja el alzado
   detallado con cotas y permite corregirlo. «Desarrollar planos con esta fachada» ajusta el tipo de inmueble,
   frente, fondo, niveles y crujías del proyecto y agrega la lámina A-FD al juego de planos.
   La lectura se guarda en el proyecto (p.fd) y la foto en el navegador. */
(function () {
  'use strict';
  var E = window.RinovaEstudio, FD = window.RinovaFachadaDetalle, PR = window.RinovaProyecto;
  if (!E || !FD || !document.getElementById('fdBox')) return;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var esc = E.esc, modo = 'color', busy = false;
  var PKEY = 'rinova.estudio.v2.fdFoto', foto = null;
  try { foto = JSON.parse(localStorage.getItem(PKEY) || 'null'); } catch (e) { }
  function saveFoto(v) {
    foto = v;
    try { if (v) localStorage.setItem(PKEY, JSON.stringify(v)); else localStorage.removeItem(PKEY); }
    catch (e) { if (v && v.thumb) { try { v.img = v.thumb; localStorage.setItem(PKEY, JSON.stringify(v)); } catch (e2) { } } }
  }
  function proj() { return E.project(); }
  function fd() { var p = proj(); return p.fd ? (p.fd = FD.normalize(p.fd)) : null; }
  function commit() { E.refresh(); render(); }

  /* ---------- Carga y lectura ---------- */
  function readAs(file) { return new Promise(function (ok, ko) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = ko; r.readAsDataURL(file); }); }
  function loadImg(src) { return new Promise(function (ok, ko) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ko(new Error('img')); }; i.src = src; }); }
  function toCanvas(img, max) { var k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); return c; }
  function handle(file) {
    if (!file || busy) return;
    if (!/^image\//.test(file.type) && !/\.(jpe?g|png|webp|heic)$/i.test(file.name)) { E.toast('Sube la foto de la construcción en JPG, PNG o WEBP.'); return; }
    if (file.size > 25 * 1024 * 1024) { E.toast('La foto pesa más de 25 MB. Prueba con una más ligera.'); return; }
    busy = true; setBusy('Leyendo la construcción…');
    readAs(file).then(loadImg).then(function (img) {
      var big = toCanvas(img, 1800);
      var p = proj(), hint = { tipo: p.type === 'iglesia' || p.type === 'hotel' ? p.type : null };
      var lec = FD.fromCanvas(big, hint);
      lec.nombre = file.name; lec.on = true;
      p.fd = lec;
      saveFoto({ name: file.name, img: toCanvas(img, 1400).toDataURL('image/jpeg', 0.82), thumb: toCanvas(img, 480).toDataURL('image/jpeg', 0.7), at: Date.now() });
      $('#fdEdit').open = false;
      commit();
      E.toast('Fachada detallada generada desde la foto. Revisa medidas y elementos.');
      var ai = window.RinovaIA && window.RinovaIA.readFacadeDetail;
      if (!ai) return;
      setBusy('RINOVAIA AI está afinando la lectura…');
      return ai({ tipo: 'imagen', media_type: 'image/jpeg', datos: foto.img.split(',')[1], nombre: file.name }).then(function (j) {
        var r = FD.fromAI(j.lectura || j); if (!r) return;
        r.nombre = file.name; proj().fd = r; commit();
        E.toast('RINOVAIA AI leyó la construcción: ' + r.cuerpos.length + ' cuerpos, estilo ' + FD.ESTILOS[r.estilo].n.toLowerCase());
      }).catch(function () { /* sin IA activa: se queda la lectura del navegador */ });
    }).catch(function () { E.toast('No se pudo leer la imagen. Prueba con otra foto en JPG.'); })
      .then(function () { busy = false; setBusy(null); });
  }
  function setBusy(t) {
    var b = $('#fdUpBtn span'); if (!b) return;
    $('#fdUpBtn').classList.toggle('is-busy', !!t);
    b.textContent = t || (fd() ? 'Cambiar foto' : 'Subir foto de construcción');
  }
  $('#fdUp').addEventListener('change', function (e) { handle(e.target.files[0]); e.target.value = ''; });
  $('#fdBox').addEventListener('dragover', function (e) { e.preventDefault(); });
  $('#fdBox').addEventListener('drop', function (e) { e.preventDefault(); if (e.dataTransfer.files[0]) handle(e.dataTransfer.files[0]); });

  /* ---------- Vista ---------- */
  function render() {
    var f = fd(); $('#fdBody').hidden = !f; setBusy(busy ? $('#fdUpBtn span').textContent : null);
    if (!f) return;
    var out = FD.svg(f, { modo: modo, cotas: $('#fdCotas').checked, id: 'fdv' });
    $('#fdDraw').innerHTML = out.svg;
    $('#fdImg').src = foto ? foto.img : ''; $('#fdImg').alt = foto ? 'Foto de referencia: ' + foto.name : '';
    $('.fd-photo').hidden = !foto;
    $('#fdLegend').innerHTML = out.marks.map(function (m, i) { return '<li><span class="n">' + (i + 1) + '</span>' + esc(m) + '</li>'; }).join('');
    $('#fdDesc').innerHTML = (f.descripcion ? esc(f.descripcion) + ' ' : '') + '<small class="muted">Lectura: ' + esc(f.by) + ' · ' + FD.ESTILOS[f.estilo].n + ' · frente ' + E.nf1.format(f.ancho) + ' m · altura ' + E.nf1.format(out.alto) + ' m.</small>' +
      (f.notas.length ? '<br><small>' + f.notas.map(esc).join(' · ') + '</small>' : '');
    $$('#fdModo button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.v === modo); });
    if (!$('#fdEdit').contains(document.activeElement)) edit(f);
  }
  $('#fdModo').addEventListener('click', function (e) { var b = e.target.closest('button[data-v]'); if (!b) return; modo = b.dataset.v; render(); });
  $('#fdCotas').addEventListener('change', render);
  document.addEventListener('rinova:pv', function (e) { if (e.detail === 'fachada') render(); });
  document.addEventListener('rinova:change', function () { if (!$('#fdBox').closest('.pv').hidden) render(); });

  /* ---------- Corregir la lectura ---------- */
  function sel(id, val, obj, lab, attr) { return '<div class="field"><label for="' + id + '">' + lab + '</label><select class="input" id="' + id + '" ' + attr + '>' + Object.keys(obj).map(function (k) { return '<option value="' + k + '"' + (k === val ? ' selected' : '') + '>' + esc(obj[k].n || obj[k]) + '</option>'; }).join('') + '</select></div>'; }
  function numf(id, val, lab, attr, step) { return '<div class="field"><label for="' + id + '">' + lab + '</label><input class="input num" type="number" id="' + id + '" value="' + (Math.round(val * 100) / 100) + '" step="' + (step || 0.1) + '" ' + attr + '></div>'; }
  var TIPOS = { iglesia: 'Iglesia', hotel: 'Hotel', comercial: 'Centro comercial', deptos: 'Departamentos', casa: 'Casa', bodega: 'Bodega' };
  var COL = [['muro', 'Muro'], ['acento', 'Acento'], ['moldura', 'Molduras y cantera'], ['cubierta', 'Cubiertas y agujas'], ['vitral', 'Vitrales'], ['puerta', 'Puertas']];
  var CHK = [['contrafuertes', 'Contrafuertes'], ['pinaculos', 'Pináculos'], ['cruz', 'Cruces'], ['basamento', 'Basamento'], ['escalinata', 'Escalinata'], ['balaustrada', 'Balaustrada']];
  function edit(f) {
    $('#fdG').innerHTML = sel('fdTipo', f.tipo, TIPOS, 'Tipo de inmueble', 'data-g="tipo"') + sel('fdEst', f.estilo, FD.ESTILOS, 'Estilo', 'data-g="estilo"') +
      numf('fdAncho', f.ancho, 'Frente total (m)', 'data-g="ancho" min="6" max="200"', 0.5) +
      COL.map(function (c) { return '<div class="field"><label for="fdC-' + c[0] + '">' + c[1] + '</label><input type="color" id="fdC-' + c[0] + '" data-c="' + c[0] + '" value="' + f.colores[c[0]] + '"></div>'; }).join('') +
      CHK.map(function (c) { return '<label class="chk"><input type="checkbox" data-g="' + c[0] + '"' + (f[c[0]] ? ' checked' : '') + '> ' + c[1] + '</label>'; }).join('');
    $('#fdRows').innerHTML = '<p class="fx-ref-mh">Cuerpos de la fachada, de izquierda a derecha</p>' + f.cuerpos.map(function (c, i) {
      var a = 'data-i="' + i + '" data-k="';
      return '<div class="fd-row"><b>' + String.fromCharCode(65 + i) + '–' + String.fromCharCode(66 + i) + '</b>' +
        numf('fdR' + i + 'w', c.ancho * 100, 'Ancho %', a + 'ancho" min="2" max="90"', 1) + numf('fdR' + i + 'h', c.alto, 'Cornisa (m)', a + 'alto" min="3" max="120"', 0.5) +
        numf('fdR' + i + 'n', c.niveles, 'Niveles', a + 'niveles" min="1" max="30"', 1) + numf('fdR' + i + 'v', c.vanos, 'Vanos / nivel', a + 'vanos" min="0" max="12"', 1) +
        sel('fdR' + i + 't', c.vano, FD.VANOS, 'Vano', a + 'vano"') + sel('fdR' + i + 'r', c.remate, FD.REMATES, 'Remate', a + 'remate"') +
        numf('fdR' + i + 'ra', c.remateAlto, 'Alto remate (m)', a + 'remateAlto" min="0" max="120"', 0.5) +
        '<div class="chks">' + [['portal', 'Portada'], ['roseton', 'Rosetón'], ['reloj', 'Reloj'], ['torre', 'Torre']].map(function (k) { return '<label class="chk"><input type="checkbox" ' + a + k[0] + '"' + (c[k[0]] ? ' checked' : '') + '> ' + k[1] + '</label>'; }).join('') +
        '<label class="chk"><input type="checkbox" ' + a + 'mat"' + (c.mat === 'acento' ? ' checked' : '') + '> Color de acento</label>' +
        '<span class="fd-row-acts"><button type="button" class="btn btn-text btn-sm" data-dup="' + i + '">Duplicar</button>' + (f.cuerpos.length > 1 ? '<button type="button" class="btn btn-text btn-sm" data-del="' + i + '">Quitar</button>' : '') + '</span></div></div>';
    }).join('') + '<div class="fd-row-acts"><button type="button" class="btn btn-ghost btn-sm" id="fdAdd">+ Agregar cuerpo</button></div>';
  }
  function upd(mut) { var f = fd(); if (!f) return; mut(f); proj().fd = FD.normalize(f); commit(); }
  $('#fdEdit').addEventListener('change', function (e) {
    var el = e.target;
    if (el.dataset.c) { upd(function (f) { f.colores[el.dataset.c] = el.value; }); return; }
    if (el.dataset.g) { var g = el.dataset.g; upd(function (f) { f[g] = el.type === 'checkbox' ? el.checked : g === 'ancho' ? +el.value : el.value; if (g === 'estilo') Object.assign(f, { contrafuertes: undefined, pinaculos: undefined, cruz: undefined, balaustrada: undefined, escalinata: undefined }); }); return; }
    if (el.dataset.k) {
      var i = +el.dataset.i, k = el.dataset.k;
      upd(function (f) {
        var c = f.cuerpos[i]; if (!c) return;
        if (el.type === 'checkbox') { if (k === 'mat') c.mat = el.checked ? 'acento' : 'muro'; else c[k] = el.checked; if (k === 'portal' && el.checked) f.cuerpos.forEach(function (o, j) { if (j !== i) o.portal = false; }); return; }
        if (k === 'ancho') { var v = Math.max(2, Math.min(90, +el.value || 10)) / 100, rest = 1 - v, others = f.cuerpos.reduce(function (t, o, j) { return t + (j === i ? 0 : o.ancho); }, 0) || 1; f.cuerpos.forEach(function (o, j) { o.ancho = j === i ? v : o.ancho / others * rest; }); return; }
        c[k] = el.tagName === 'SELECT' ? el.value : +el.value;
        if (k === 'remate' && (el.value === 'aguja' || el.value === 'campanario')) c.torre = true;
      });
    }
  });
  $('#fdEdit').addEventListener('click', function (e) {
    var d = e.target.closest('[data-del]'), u = e.target.closest('[data-dup]');
    if (e.target.id === 'fdAdd') upd(function (f) { f.cuerpos.push({ ancho: 1 / (f.cuerpos.length + 1), alto: f.cuerpos[f.cuerpos.length - 1].alto, niveles: 2, vanos: 2, remate: 'plano' }); });
    else if (d) upd(function (f) { f.cuerpos.splice(+d.dataset.del, 1); });
    else if (u) upd(function (f) { var c = Object.assign({}, f.cuerpos[+u.dataset.dup], { portal: false }); f.cuerpos.splice(+u.dataset.dup + 1, 0, c); });
  });

  /* ---------- Acciones ---------- */
  $('#fdApply').addEventListener('click', function () {
    var f = fd(); if (!f) return;
    var p = proj(), o = FD.toProject(f, p);
    E.setType(o.type);
    E.apply({ front: o.front, depth: o.depth, floors: o.floors, bays: o.bays, style: o.style });
    f.aplicada = true; p.fd = f;
    E.refresh(); render();
    E.toast('Proyecto ajustado: ' + PR.TIPOS[o.type].n.toLowerCase() + ', frente ' + o.front + ' m, ' + o.floors + ' niveles. La fachada detallada es la lámina A-FD.');
    if (E.showSheet) { try { E.showSheet('A-FD'); } catch (e) { } }
  });
  $('#fdDel').addEventListener('click', function () { delete proj().fd; saveFoto(null); E.refresh(); render(); E.toast('Fachada detallada retirada'); });
  function slug(s) { return String(s || 'proyecto').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'proyecto'; }
  function download(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
  function svgText() { var f = fd(); return f ? FD.svg(f, { modo: modo, cotas: $('#fdCotas').checked, id: 'fdx' }).svg : ''; }
  $('#fdSvg').addEventListener('click', function () { var t = svgText(); if (!t) return; download(new Blob([t], { type: 'image/svg+xml' }), 'rinovaia-' + slug(proj().name) + '-fachada-detallada.svg'); E.toast('SVG de la fachada detallada descargado'); });
  $('#fdPng').addEventListener('click', function () {
    var t = svgText(); if (!t) return; var img = new Image();
    img.onload = function () { var c = document.createElement('canvas'); c.width = 3200; c.height = 2000; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); c.toBlob(function (b) { download(b, 'rinovaia-' + slug(proj().name) + '-fachada-detallada.png'); E.toast('Imagen de la fachada detallada descargada'); }, 'image/png'); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(t);
  });

  window.RinovaFachadaDetalleUI = { handle: handle, render: render, foto: function () { return foto; } };
  render();
})();
