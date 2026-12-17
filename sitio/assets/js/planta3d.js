/* RINOVAIA — Planos: vista «3D por planta». Render 3D de cada nivel como maqueta sin techo
   (planta cortada a la altura de las puertas) con muros, puertas, ventanas, escalera, mobiliario y cajones.
   Usa el mismo motor y el mismo modelo que el recorrido virtual (RinovaRecorrido en modo maqueta),
   así que lo que se ve sale del mismo juego de planos que las láminas. */
(function () {
  'use strict';
  var E = window.RinovaEstudio, RV = window.RinovaRecorrido, PL = window.RinovaPlanos;
  if (!E || !RV || !document.getElementById('pv-r3p')) return;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var ctl = null, busy = false, stale = true, open = false, hora = 'dia', vista = 'iso', want = 0, lastFac = '';

  // La opción después de la última planta es la azotea: el edificio completo con losa, pretil, paneles y obstáculos
  function nLv() { return ctl ? ctl.maqueta().levels : 0; }
  function lvName(i) { return nLv() && i === nLv() ? 'Azotea' : i === 0 ? 'Planta baja' : 'Nivel ' + i; }
  function slug(t) { return String(t || '').replace(/[^\wáéíóúñü -]+/gi, '').trim().replace(/\s+/g, '-'); }
  // Mismos datos que el recorrido virtual: niveles del juego de planos, alturas y terreno
  function data() {
    var p = E.project(), r = E.result(), set = E.sheets && E.sheets();
    var levels = set && set.levels ? set.levels : PL.build(p, r, {}).levels;
    var yd = window.RinovaProyecto.siteYard(p, r);
    var lot = p.front > 0 && p.depth > 0 ? { W: p.front, D: p.depth, setback: yd ? Math.max(1, yd.front) : Math.max(1.5, (p.depth - r.D) * 0.7) } : null;
    return { levels: RV.buildModel(levels, PL.heights(p).hs, p.type), W: r.W, D: r.D, site: { yard: yd, sideM: (p.front - r.W) / 2, lot: lot } };
  }
  function facSig() { try { var FU = window.RinovaFachadaUI, f = FU && FU.facade && FU.facade(); return f ? JSON.stringify([f.muro, f.cancel, f.porton, f.puerta]) : ''; } catch (e) { return ''; } }

  function chip() {
    if (!ctl) return; var m = ctl.maqueta(), L = m.L; if (!L) return;
    var area = L.rooms.filter(function (R) { return !R.ext; }).reduce(function (a, R) { return a + R.w * R.h; }, 0);
    $('#r3pChip').textContent = m.roof ? 'Azotea · ' + Math.round(area) + ' m² · ' + (m.pv ? m.pv + ' paneles' : 'sin paneles') + ' · ' + (L.base + L.H).toFixed(2) + ' m'
      : lvName(m.level) + ' · ' + Math.round(area) + ' m² · corte a ' + m.cut.toFixed(2) + ' m';
  }
  function levelsUi() {
    var m = ctl.maqueta();
    $('#r3pLevels').innerHTML = Array.apply(null, Array(m.levels + 1)).map(function (_, i) { return '<button type="button" data-l="' + i + '" aria-pressed="' + (i === m.level) + '">' + lvName(i) + '</button>'; }).join('');
    chip();
    document.dispatchEvent(new CustomEvent('rinova:r3p-level', { detail: m.level }));
  }
  function rebuild() {
    var d = data(); stale = false;
    var FU = window.RinovaFachadaUI; if (FU && FU.facade) ctl.setFacade(FU.facade()); lastFac = facSig();
    ctl.setModel(d.levels, d.W, d.D, true, d.site);
    if (want != null && want !== ctl.maqueta().level) ctl.level(Math.min(want, d.levels.length));
    ctl.orbitView(vista);
    levelsUi();
  }
  function show() {
    open = true;
    if (!RV.webgl()) { $('#r3pLoad').textContent = 'Tu navegador no tiene WebGL activo; el render 3D necesita aceleración gráfica.'; return; }
    if (ctl) { if (stale || facSig() !== lastFac) rebuild(); ctl.resize(); ctl.start(); return; }
    if (busy) return; busy = true;
    $('#r3pLoad').hidden = false; $('#r3pLoad').textContent = 'Armando la planta en 3D…';
    RV.load().then(function () { return new Promise(function (res) { setTimeout(res, 30); }); }).then(function () {
      ctl = RV.create($('#r3pCanvas'), {
        maqueta: true,
        onInteract: function () { $('#r3pHint').classList.add('off'); },
        onSpin: function (on) { spinUi(on); }
      });
      ctl.setHora(hora);
      rebuild();
      $('#r3pLoad').hidden = true;
      if (open) ctl.start();
      setTimeout(function () { $('#r3pHint').classList.add('off'); }, 8000);
    }).catch(function (err) {
      $('#r3pLoad').textContent = (err && err.message) || 'No se pudo preparar el render por planta.';
      if (window.console) console.error(err);
    }).then(function () { busy = false; });
  }
  function hide() { open = false; if (fs) fs.exit(); if (ctl) { ctl.stop(); ctl.spin(false); spinUi(false); } }
  function setLevel(i) {
    want = i; if (!ctl) return;
    ctl.level(i); ctl.orbitView(vista);
    $$('#r3pLevels button').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.l === i); });
    chip(); document.dispatchEvent(new CustomEvent('rinova:r3p-level', { detail: i }));
  }
  function spinUi(on) { var b = $('#r3pSpin'); b.setAttribute('aria-pressed', !!on); $('span', b).textContent = on ? 'Pausar giro' : 'Girar'; }
  function download(url, name) { var a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  function fileName(i) { return slug(E.project().name || 'proyecto') + '-3D-' + slug(lvName(i)) + '.jpg'; }

  /* ---------- Controles ---------- */
  $('#r3pLevels').addEventListener('click', function (e) { var b = e.target.closest('button[data-l]'); if (b) setLevel(+b.dataset.l); });
  $('#r3pViews').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-v]'); if (!b) return; vista = b.dataset.v;
    $$('#r3pViews button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
    if (ctl) { ctl.spin(false); spinUi(false); ctl.orbitView(vista); }
  });
  $('#r3pHora').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-v]'); if (!b) return; hora = b.dataset.v;
    $$('#r3pHora button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); if (ctl) ctl.setHora(hora);
  });
  $('#r3pSpin').addEventListener('click', function () { if (!ctl) return; var on = $('#r3pSpin').getAttribute('aria-pressed') !== 'true'; ctl.spin(on); spinUi(on); });
  $('#r3pPng').addEventListener('click', function () { if (!ctl) return; download(ctl.snapshot(), fileName(ctl.maqueta().level)); E.toast('Imagen de ' + lvName(ctl.maqueta().level) + ' descargada'); });
  // Una imagen por planta con la vista elegida (y regresa a la planta que estabas viendo)
  $('#r3pAll').addEventListener('click', function () {
    if (!ctl) return; var m = ctl.maqueta(), back = m.level, n = m.levels + 1, i = 0;
    ctl.spin(false); spinUi(false);
    (function next() {
      if (i >= n) { setLevel(back); E.toast(n + ' imágenes descargadas: una por planta y la azotea'); return; }
      ctl.level(i); ctl.orbitView(vista); download(ctl.snapshot(), fileName(i)); i++;
      setTimeout(next, 350); // los navegadores bloquean muchas descargas seguidas
    })();
  });
  var fs = window.RinovaVisorFull ? window.RinovaVisorFull({ box: $('#r3p'), bar: $('#r3p').nextElementSibling, btn: $('#r3pFull'), resize: function () { if (ctl) ctl.resize(); } }) : null;
  $('#r3pFull').addEventListener('click', function () { if (fs) fs.toggle(); });
  window.addEventListener('resize', function () { if (ctl && open) ctl.resize(); });

  /* ---------- Sincronización con el Estudio ---------- */
  var tm;
  document.addEventListener('rinova:pv', function (e) { if (e.detail === 'r3p') show(); else if (open) hide(); });
  document.addEventListener('rinova:change', function () { stale = true; if (open && ctl) { clearTimeout(tm); tm = setTimeout(rebuild, 400); } });
  document.addEventListener('visibilitychange', function () { if (!ctl) return; if (document.hidden) ctl.stop(); else if (open) ctl.start(); });
  if (!$('#pv-r3p').hidden) show();
  window.RinovaPlanta3D = {
    show: show, ctl: function () { return ctl; },
    level: function (i) { if (ctl) setLevel(i); else want = i; },
    current: function () { return ctl ? ctl.maqueta().level : want; }
  };
})();
