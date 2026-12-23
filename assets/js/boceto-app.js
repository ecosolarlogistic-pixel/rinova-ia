/* RINOVAIA — Conecta el Boceto CAD con el proyecto del Estudio.
   «Crear boceto» está en el menú lateral, en la ficha técnica (junto al título) y en Parámetros del proyecto. El dibujo se guarda en
   p.boceto; «Usar en los planos» convierte sus cuartos en la distribución del proyecto (p.sk), igual que un croquis leído. */
(function () {
  'use strict';
  var E = window.RinovaEstudio, B = window.BocetoCAD, M = window.BocetoMotor, LP = window.RinovaLecturaPlano, MF = window.RinovaMultiformato;
  if (!E || !B || !M || !LP) return;
  function $(s) { return document.querySelector(s); }
  function enFicha() { var d = $('#dlgFicha'); return !!(d && d.open); }
  function nombre() { var f = enFicha() && $('#fiName').value.trim(); return f || E.project().name || 'Proyecto nuevo'; }
  function botones() {
    var hay = !!(E.project().boceto && E.project().boceto.ents && E.project().boceto.ents.length), t = hay ? 'Editar boceto' : 'Crear boceto';
    document.querySelectorAll('[data-boceto] span').forEach(function (s) { s.textContent = t; }); var o = $('#mNav option[value="boceto"]'); if (o) o.textContent = t;
  }
  function guardar(doc) {
    var p = E.project(); if (doc.ents.length) p.boceto = doc; else delete p.boceto;
    E.guardar(); document.dispatchEvent(new CustomEvent('rinova:dirty')); botones();
  }
  function abrir() {
    B.abrir({
      doc: E.project().boceto, titulo: nombre(), logo: 'assets/img/isotipo.svg', meta: { proyecto: nombre() }, textoUsar: 'Usar en los planos',
      alGuardar: guardar, alUsar: usar, aDxf: MF ? function (svg) { return MF.svgToDxf(svg).bytes; } : null
    });
  }
  // Espacios sin nombre: se propone uno por su forma y su área, como en la lectura del trazo
  function nombrar(sk) {
    sk.levels.forEach(function (L, li) {
      var s = L.rooms.filter(function (q) { return q.sin; }); if (s.length) {
        var c = LP.classify({ rooms: L.rooms.map(function (q, i) { return { x: q.x / sk.W, y: q.y / sk.D, w: q.w / sk.W, h: q.h / sk.D, g: q.g, id: i }; }) }, sk.W, sk.D, li), key = function (q) { return q.x.toFixed(2) + '|' + q.y.toFixed(2); }, m = {};
        c.forEach(function (q) { m[key(q)] = q; }); s.forEach(function (q, i) { var r = m[key(q)] || { n: 'Espacio ' + (i + 1), k: 'soc' }; q.n = r.n; q.k = r.k; });
      }
      L.rooms.forEach(function (q) { delete q.sin; });
    });
  }
  function usar(doc) {
    var R = M.aDistribucion(doc); if (R.error) return R; var sk = R.sk, p = E.project();
    if (sk.W < 3 || sk.D < 3) return { error: 'El dibujo mide ' + sk.W.toFixed(2) + ' × ' + sk.D.toFixed(2) + ' m. Para generar planos se necesitan al menos 3 × 3 m.' };
    if (sk.W > 119 || sk.D > 114) return { error: 'El dibujo mide ' + sk.W.toFixed(2) + ' × ' + sk.D.toFixed(2) + ' m y el máximo para generar planos es 119 × 114 m. Revisa las medidas.' };
    nombrar(sk); sk.by = 'Boceto CAD'; sk.at = Date.now(); p.sk = sk; p.walls = { m: [], x: [] }; Object.keys(p.rooms || {}).forEach(function (k) { if (/^sk/.test(k)) delete p.rooms[k]; });
    // Paneles, baterías y cargadores dibujados: pasan a la sección de energía del proyecto
    var z = R.solar, en = {}; if (z.paneles) { en.solar = true; en.exact = true; en.n = z.paneles; } if (z.baterias && !(p.energy && p.energy.battery === 'aislado')) en.battery = 'respaldo'; if (z.cargadores) en.chargers = z.cargadores;
    p.energy = Object.assign({}, p.energy, en);
    var c = LP.counts(sk.levels), v = { floors: sk.levels.length, beds: c.beds, baths: c.baths, halfBaths: c.halfBaths, front: Math.max(8, p.front, Math.ceil(sk.W + 1)), depth: Math.max(10, p.depth, Math.ceil(sk.D + 6)) }; if (c.parking) v.parking = c.parking;
    var ficha = enFicha(), nota = (R.sinNombre ? ' Se propuso nombre para ' + R.sinNombre + (R.sinNombre === 1 ? ' espacio' : ' espacios') + ' sin etiqueta.' : '') + (R.avisos.length ? ' ' + R.avisos[0] : '');
    if (ficha) { v.front = Math.max(8, Math.ceil(sk.W + 1), +$('#fiFront').value || 0); v.depth = Math.max(10, Math.ceil(sk.D + 6), +$('#fiDepth').value || 0); }
    guardar(doc);
    B.imagen(M.laminaSvg(M.lamina(doc, 0)), 1400, 'image/jpeg', 0.8).then(function (img) { E.setCroquis({ img: img, name: 'Boceto CAD', by: 'dibujo a escala 1:' + doc.esc, at: Date.now() }); }, function () { }).then(function () {
      if (window.RinovaCroquis && window.RinovaCroquis.actualizar) window.RinovaCroquis.actualizar();
      if (ficha) { window.RinovaFicha.desdeBoceto(v, nota); return; }
      E.showView('studio'); // desde el menú se puede abrir en cualquier sección
      E.apply(Object.assign(v, { bays: Math.max(3, Math.min(9, Math.round(sk.W / 3.6))) }));
      E.generate('Juego de planos dibujado con tu boceto.' + nota, function () { E.selectTab('planos'); E.showSheet('A-02'); var o = $('.out'); if (o) o.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    });
    return { ok: true };
  }
  document.addEventListener('click', function (e) { if (e.target.closest('[data-boceto]')) { e.preventDefault(); abrir(); } });
  // Menú de celular: la opción abre el editor y el selector regresa a la sección en la que estabas
  var nav = $('#mNav');
  if (nav) nav.addEventListener('change', function (e) {
    if (nav.value !== 'boceto') return;
    e.stopImmediatePropagation(); nav.value = $('.view.on').dataset.v; abrir();
  }, true);
  document.addEventListener('rinova:change', botones); botones();
  // app.html#boceto (menú del Portal interno): proyecto nuevo con el editor abierto sobre la ficha técnica.
  // Espera a que se confirme la sesión; al usar el dibujo, la ficha queda llena con sus datos.
  if (location.hash === '#boceto') {
    var espera = setInterval(function () {
      if (document.documentElement.classList.contains('auth-wait') || !enFicha()) return;
      clearInterval(espera); history.replaceState(history.state, '', location.pathname + '#nuevo'); abrir();
    }, 100);
  }
  window.RinovaBoceto = { abrir: abrir };
})();
