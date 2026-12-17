/* RINOVAIA — Planos: vista «3D por planta». Render 3D de cada nivel como maqueta sin techo
   (planta cortada a la altura de las puertas) con muros, puertas, ventanas, escalera, mobiliario y cajones.
   Usa el mismo motor y el mismo modelo que el recorrido virtual (RinovaRecorrido en modo maqueta),
   así que lo que se ve sale del mismo juego de planos que las láminas.
   La opción «Azotea» (después de la última planta) usa el mismo modelo que el Render 3D: la fachada de la sección
   Fachada y la azotea con el acomodo, el contorno y los obstáculos del plano de azotea (lámina FV-01). */
(function () {
  'use strict';
  var E = window.RinovaEstudio, RV = window.RinovaRecorrido, PL = window.RinovaPlanos, R3 = window.RinovaRender3D;
  if (!E || !RV || !document.getElementById('pv-r3p')) return;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var ctl = null, busy = false, stale = true, open = false, hora = 'dia', vista = 'iso', want = 0, lastFac = '';
  var roof = false, rctl = null, rStale = true;
  // vistas de la maqueta → vistas del Render 3D («Desde arriba» = cenital con la calle abajo, como el plano de azotea)
  var RVIEW = { iso: 'aerea', iso2: 'aerea2', arriba: 'cenital', frente: 'frente' };

  function nLv() { return ctl ? ctl.maqueta().levels : 0; }
  function lvName(i) { return nLv() && i === nLv() ? 'Azotea' : i === 0 ? 'Planta baja' : 'Nivel ' + i; }
  function cur() { return roof ? nLv() : ctl ? ctl.maqueta().level : want; }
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
  function nf(v) { return (Math.round(v * 10) / 10).toFixed(1); }

  function chip() {
    if (roof) {
      var en = E.result().energy, r = E.result();
      $('#r3pChip').textContent = 'Azotea · ' + (en && en.roofW ? nf(en.roofW) + ' × ' + nf(en.roofD) : nf(r.W) + ' × ' + nf(r.D)) + ' m · ' + (en && en.panels ? en.panels + ' paneles' : 'sin paneles') + ' · según el plano de azotea';
      return;
    }
    if (!ctl) return; var m = ctl.maqueta(), L = m.L; if (!L) return;
    var area = L.rooms.filter(function (R) { return !R.ext; }).reduce(function (a, R) { return a + R.w * R.h; }, 0);
    $('#r3pChip').textContent = lvName(m.level) + ' · ' + Math.round(area) + ' m² · corte a ' + m.cut.toFixed(2) + ' m';
  }
  function levelsUi() {
    var n = nLv(), c = cur();
    $('#r3pLevels').innerHTML = Array.apply(null, Array(n + 1)).map(function (_, i) { return '<button type="button" data-l="' + i + '" aria-pressed="' + (i === c) + '">' + lvName(i) + '</button>'; }).join('');
    chip();
    document.dispatchEvent(new CustomEvent('rinova:r3p-level', { detail: c }));
  }
  function rebuild() {
    var d = data(); stale = false; rStale = true;
    var FU = window.RinovaFachadaUI; if (FU && FU.facade) ctl.setFacade(FU.facade()); lastFac = facSig();
    ctl.setModel(d.levels, d.W, d.D, true, d.site);
    if (!roof && want != null && want !== ctl.maqueta().level) ctl.level(Math.min(want, d.levels.length - 1));
    ctl.orbitView(vista);
    levelsUi();
  }

  /* ---------- Azotea: el modelo del Render 3D (misma fachada y mismo acomodo que el plano de azotea) ---------- */
  function roofSpec() { var FU = window.RinovaFachadaUI; return FU && FU.spec ? FU.spec() : null; }
  function roofGeo() { var FU = window.RinovaFachadaUI, g = FU && FU.geoOpts ? FU.geoOpts() : {}; return Object.assign({}, g, { hora: hora }); }
  function roofUpdate() { var s = roofSpec(); if (!s || !rctl) return; rctl.update(s, roofGeo()); rStale = false; }
  function showRoof() {
    roof = true; $('#r3pCanvas').style.display = 'none'; $('#r3pRoof').style.display = '';
    if (ctl) { ctl.stop(); ctl.spin(false); } spinUi(false);
    if (!R3 || !R3.webgl()) { $('#r3pLoad').hidden = false; $('#r3pLoad').textContent = 'Tu navegador no tiene WebGL activo; el render 3D necesita aceleración gráfica.'; return; }
    if (!rctl) {
      if (!roofSpec()) return;
      rctl = R3.create($('#r3pRoof'), { onInteract: function () { $('#r3pHint').classList.add('off'); spinUi(false); if (rctl) rctl.setSpin(false); } });
      rStale = true;
    }
    if (rStale) roofUpdate();
    rctl.setSpin(false); rctl.setView(RVIEW[vista] || 'aerea'); rctl.resize(); rctl.start();
    levelsUi();
  }
  function hideRoof() {
    if (!roof) return; roof = false; $('#r3pRoof').style.display = 'none'; $('#r3pCanvas').style.display = '';
    if (rctl) { rctl.setSpin(false); rctl.stop(); } spinUi(false);
    if (ctl) { ctl.resize(); if (open) ctl.start(); }
  }

  function show() {
    open = true;
    if (!RV.webgl()) { $('#r3pLoad').textContent = 'Tu navegador no tiene WebGL activo; el render 3D necesita aceleración gráfica.'; return; }
    if (ctl) { if (stale || facSig() !== lastFac) rebuild(); if (roof) showRoof(); else { ctl.resize(); ctl.start(); } return; }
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
      if (want === nLv()) showRoof(); else if (open) ctl.start();
      setTimeout(function () { $('#r3pHint').classList.add('off'); }, 8000);
    }).catch(function (err) {
      $('#r3pLoad').textContent = (err && err.message) || 'No se pudo preparar el render por planta.';
      if (window.console) console.error(err);
    }).then(function () { busy = false; });
  }
  function hide() { open = false; if (fs) fs.exit(); if (ctl) { ctl.stop(); ctl.spin(false); } if (rctl) { rctl.setSpin(false); rctl.stop(); } spinUi(false); }
  function setLevel(i) {
    want = i; if (!ctl) return;
    if (i === nLv()) { showRoof(); return; }
    hideRoof();
    ctl.level(i); ctl.orbitView(vista);
    levelsUi();
  }
  function spinUi(on) { var b = $('#r3pSpin'); b.setAttribute('aria-pressed', !!on); $('span', b).textContent = on ? 'Pausar giro' : 'Girar'; }
  function download(url, name) { var a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  function fileName(i) { return slug(E.project().name || 'proyecto') + '-3D-' + slug(lvName(i)) + '.jpg'; }
  function shot() { return roof && rctl ? rctl.jpg() : ctl.snapshot(); }

  /* ---------- Controles ---------- */
  $('#r3pLevels').addEventListener('click', function (e) { var b = e.target.closest('button[data-l]'); if (b) setLevel(+b.dataset.l); });
  $('#r3pViews').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-v]'); if (!b) return; vista = b.dataset.v;
    $$('#r3pViews button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
    spinUi(false);
    if (roof && rctl) { rctl.setSpin(false); rctl.setView(RVIEW[vista] || 'aerea'); }
    else if (ctl) { ctl.spin(false); ctl.orbitView(vista); }
  });
  $('#r3pHora').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-v]'); if (!b) return; hora = b.dataset.v;
    $$('#r3pHora button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
    if (ctl) ctl.setHora(hora); if (rctl) rctl.setHora(hora);
  });
  $('#r3pSpin').addEventListener('click', function () {
    var on = $('#r3pSpin').getAttribute('aria-pressed') !== 'true';
    if (roof && rctl) rctl.setSpin(on); else if (ctl) ctl.spin(on); else return;
    spinUi(on);
  });
  $('#r3pPng').addEventListener('click', function () { if (!ctl) return; var i = cur(); download(shot(), fileName(i)); E.toast('Imagen de ' + lvName(i) + ' descargada'); });
  // Una imagen por planta y otra de la azotea con la vista elegida (y regresa a la que estabas viendo)
  $('#r3pAll').addEventListener('click', function () {
    if (!ctl) return; var back = cur(), n = nLv() + 1, i = 0;
    ctl.spin(false); if (rctl) rctl.setSpin(false); spinUi(false);
    (function next() {
      if (i >= n) { setLevel(back); E.toast(n + ' imágenes descargadas: una por planta y la azotea'); return; }
      var k = i++; setLevel(k);
      // la azotea anima la cámara hasta la vista elegida: espera a que llegue
      setTimeout(function () { download(shot(), fileName(k)); setTimeout(next, 350); }, k === n - 1 ? 1400 : 0); // los navegadores bloquean muchas descargas seguidas
    })();
  });
  var fs = window.RinovaVisorFull ? window.RinovaVisorFull({ box: $('#r3p'), bar: $('#r3p').nextElementSibling, btn: $('#r3pFull'), resize: function () { if (ctl) ctl.resize(); if (rctl) rctl.resize(); } }) : null;
  $('#r3pFull').addEventListener('click', function () { if (fs) fs.toggle(); });
  window.addEventListener('resize', function () { if (!open) return; if (roof) { if (rctl) rctl.resize(); } else if (ctl) ctl.resize(); });

  /* ---------- Sincronización con el Estudio ---------- */
  var tm;
  document.addEventListener('rinova:pv', function (e) { if (e.detail === 'r3p') show(); else if (open) hide(); });
  document.addEventListener('rinova:change', function () {
    stale = true; rStale = true;
    if (open && ctl) { clearTimeout(tm); tm = setTimeout(function () { rebuild(); if (roof) roofUpdate(); }, 400); }
  });
  document.addEventListener('visibilitychange', function () { if (!ctl) return; if (document.hidden) ctl.stop(); else if (open && !roof) ctl.start(); });
  if (!$('#pv-r3p').hidden) show();
  window.RinovaPlanta3D = {
    show: show, ctl: function () { return roof ? rctl : ctl; },
    level: function (i) { if (ctl) setLevel(i); else want = i; },
    current: cur
  };
})();
