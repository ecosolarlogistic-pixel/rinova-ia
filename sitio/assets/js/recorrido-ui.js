/* RINOVAIA — Planos: vista "Recorrido virtual". Conecta el motor (RinovaRecorrido) con la interfaz:
   selector de planta, ir a un espacio, hora del día, recorrido guiado, foto, plano de ubicación,
   joystick táctil, botones de escalera y pantalla completa. Se sincroniza con el Estudio. */
(function () {
  'use strict';
  var E = window.RinovaEstudio, RV = window.RinovaRecorrido, PL = window.RinovaPlanos;
  if (!E || !RV || !document.getElementById('pv-rv')) return;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var esc = E.esc, ctl = null, busy = false, stale = true, open = false, hora = 'tarde', mapBase = null, mapFit = null, level = 0, nLevels = 1;

  function lvName(i) { return i === 0 ? 'Planta baja' : 'Nivel ' + i; }
  function data() {
    var p = E.project(), r = E.result(), set = E.sheets && E.sheets();
    var levels = set && set.levels ? set.levels : PL.build(p, r, {}).levels;
    var yd = window.RinovaProyecto.siteYard(p, r);
    // terreno como en el render 3D: remetimiento al frente según el jardín posterior
    var lot = p.front > 0 && p.depth > 0 ? { W: p.front, D: p.depth, setback: yd ? Math.max(1, yd.front) : Math.max(1.5, (p.depth - r.D) * 0.7) } : null;
    return { levels: RV.buildModel(levels, PL.heights(p).hs, p.type), W: r.W, D: r.D, site: { yard: yd, sideM: (p.front - r.W) / 2, lot: lot } };
  }
  /* ---------- Construcción leída de una foto: recorrido a pie por fuera del mismo modelo del Render 3D ----------
     Torres, remates, naves y la foto real en el frente, las torres y los costados (RinovaModeloFoto). */
  var fdc = null, fdBusy = false, fdOpen = false, fdFit = null, NOTE_RV = null;
  function fdMode() { var FU = window.RinovaFachadaUI; return !!(FU && FU.fdOn && FU.fdOn() && window.RinovaModeloFoto); }
  function fdCanvas() {
    var c = $('#rvCanvasFd'); if (c) return c;
    c = document.createElement('canvas'); c.id = 'rvCanvasFd'; c.setAttribute('role', 'img'); c.tabIndex = 0;
    c.setAttribute('aria-label', 'Recorrido a pie alrededor de la construcción de tu foto. Arrastra para mirar y toca el piso para caminar.');
    $('#rvCanvas').parentNode.insertBefore(c, $('#rvCanvas').nextSibling); return c;
  }
  function fdLayout(on) {
    $('#rvCanvas').style.display = on ? 'none' : ''; var c = $('#rvCanvasFd'); if (c) c.style.display = on ? '' : 'none';
    var note = $('#pv-rv > .note'); if (note) { if (NOTE_RV == null) NOTE_RV = note.textContent; note.textContent = on ? 'Recorrido a pie alrededor de tu construcción: es el mismo modelo del Render 3D, con la foto real en la fachada, en las cuatro caras de las torres y en los costados. Usa «Ir a un punto», el plano de ubicación o el recorrido guiado; arrastra para mirar y toca el piso para caminar.' : NOTE_RV; }
    if (on) { $('#rvLevels').style.display = 'none'; $('#rvStairs').innerHTML = ''; }
  }
  function fdData() { var FU = window.RinovaFachadaUI, o = FU.geoOpts(); o.hora = hora; return [FU.spec(), o]; }
  function showFd() {
    open = true; fdOpen = true; fdLayout(true);
    if (ctl) ctl.stop();
    if (fdc) { var d = fdData(); fdc.update(d[0], d[1]); fdc.resize(); fdUi(); return; }
    if (fdBusy) return; fdBusy = true;
    $('#rvLoad').hidden = false; $('#rvLoad').textContent = 'Preparando el recorrido de tu construcción…';
    window.RinovaRender3D.load().then(function () {
      fdc = window.RinovaRender3D.create(fdCanvas(), {
        walk: true, onInteract: function () { $('#rvHint').classList.add('off'); }, onTour: function (on) { setTour(on); },
        onPoi: function (pt) { $('#rvChip').textContent = 'Exterior · ' + pt.n; }, onMove: function () { drawMapFd(); }
      });
      var d = fdData(); fdc.update(d[0], d[1]); fdc.resize(); $('#rvLoad').hidden = true; fdUi();
      setTimeout(function () { $('#rvHint').classList.add('off'); }, 9000);
    }).catch(function (err) { $('#rvLoad').textContent = (err && err.message) || 'No se pudo preparar el recorrido.'; }).then(function () { fdBusy = false; });
  }
  function fdUi() {
    var names = fdc.pois();
    $('#rvRoom').innerHTML = '<option value="">Ir a un punto…</option>' + names.map(function (n, i) { return '<option value="' + i + '">' + esc(n) + '</option>'; }).join('');
    $$('#rvHora button').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.v === hora); });
    drawMapFd();
  }
  function drawMapFd() {
    if (!fdc) return; var st = fdc.walkState(); if (!st || !st.info) return;
    var I = st.info, c = $('#rvMap'), g = c.getContext('2d'), n = c.width, pad = 14;
    var x0 = Math.min(I.X0 - 14, st.x - 4), x1 = Math.max(-I.X0 + 14, st.x + 4), z0 = Math.min(I.ZF - I.D - 14, st.z - 4), z1 = Math.max(I.ZF + I.PL, st.z + 4);
    var sc = Math.min((n - pad * 2) / (x1 - x0), (n - pad * 2) / (z1 - z0)), ox = (n - (x1 - x0) * sc) / 2 - x0 * sc, oy = (n - (z1 - z0) * sc) / 2 - z0 * sc;
    fdFit = { s: sc, ox: ox, oy: oy };
    g.clearRect(0, 0, n, n);
    g.fillStyle = 'rgba(217,211,198,.25)'; g.fillRect(ox + (I.X0 - 15) * sc, oy + I.ZF * sc, (I.W + 30) * sc, I.PL * sc);
    I.colliders.forEach(function (b, i) { var big = (b.x1 - b.x0) * (b.z1 - b.z0) > 4; g.fillStyle = big ? 'rgba(243,245,247,.55)' : 'rgba(120,160,110,.55)'; g.fillRect(ox + b.x0 * sc, oy + b.z0 * sc, (b.x1 - b.x0) * sc, (b.z1 - b.z0) * sc); });
    g.strokeStyle = '#D4AF37'; g.lineWidth = 2; g.beginPath(); g.moveTo(ox + I.X0 * sc, oy + I.ZF * sc + 2); g.lineTo(ox - I.X0 * sc, oy + I.ZF * sc + 2); g.stroke();
    var x = ox + st.x * sc, y = oy + st.z * sc, a = -st.yaw - Math.PI / 2;
    g.fillStyle = 'rgba(212,175,55,.28)'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 30, a - 0.6, a + 0.6); g.closePath(); g.fill();
    g.fillStyle = '#D4AF37'; g.strokeStyle = '#0B0F17'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.stroke();
  }
  function show() {
    if (fdMode()) { showFd(); return; }
    if (fdOpen || $('#rvCanvasFd')) { fdOpen = false; fdLayout(false); }
    open = true;
    if (!RV.webgl()) { $('#rvLoad').textContent = 'Tu navegador no tiene WebGL activo; el recorrido virtual necesita aceleración gráfica.'; return; }
    if (ctl) { if (stale || facSig() !== lastFac) rebuild(true); ctl.resize(); ctl.start(); return; }
    if (busy) return; busy = true;
    $('#rvLoad').hidden = false; $('#rvLoad').textContent = 'Amueblando los espacios…';
    RV.load().then(function () {
      return new Promise(function (res) { setTimeout(res, 30); }); // deja pintar el aviso de carga
    }).then(function () {
      ctl = RV.create($('#rvCanvas'), {
        onRoom: onRoom, onLevel: onLevel, onMove: function () { drawMap(); stairButtons(); },
        onInteract: function () { $('#rvHint').classList.add('off'); },
        onTour: function (on) { setTour(on); }
      });
      var FU = window.RinovaFachadaUI, fh = FU && FU.hora && FU.hora();
      if (fh) { hora = fh; $$('#rvHora button').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.v === hora); }); }
      ctl.setHora(hora);
      rebuild(false);
      $('#rvLoad').hidden = true;
      if (open) ctl.start();
      setTimeout(function () { $('#rvHint').classList.add('off'); }, 9000);
    }).catch(function (err) {
      $('#rvLoad').textContent = (err && err.message) || 'No se pudo preparar el recorrido.';
      if (window.console) console.error(err);
    }).then(function () { busy = false; });
  }
  // la fachada mejorada cambia el frente del recorrido: si cambió desde la última vez, se reconstruye
  var lastFac = '';
  function facSig() { try { var FU = window.RinovaFachadaUI, f = FU && FU.facade && FU.facade(); if (!f) return ''; var sp = f.spec || {}; return JSON.stringify([f.muro, f.cancel, f.puerta, sp.ops, sp.volado, sp.porch, sp.accent, sp.slats, sp.alero, sp.pv && sp.pv.length]); } catch (e) { return ''; } }
  function hide() { open = false; fdOpen = false; if (fdc) fdc.stop(); if (rvFs) rvFs.exit(); if (ctl) ctl.stop(); setTour(false); }
  function rebuild(keep) {
    var d = data(); stale = false; nLevels = d.levels.length;
    var FU = window.RinovaFachadaUI;
    if (FU && FU.facade) ctl.setFacade(FU.facade());
    lastFac = facSig();
    ctl.setModel(d.levels, d.W, d.D, keep, d.site);
    $('#rvLevels').innerHTML = d.levels.map(function (L, i) { return '<button type="button" data-l="' + i + '" aria-pressed="false">' + lvName(i) + '</button>'; }).join('');
    $('#rvLevels').style.display = d.levels.length > 1 ? '' : 'none';
    onLevel(ctl.state().L);
  }
  function onLevel(L) {
    if (!L) return; level = L.index;
    $$('#rvLevels button').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.l === L.index); });
    var seenL = {}, rooms = L.rooms.filter(function (R) { return (!R.ext || R.reachable) && !R.side; }).sort(function (a, b) { return b.area - a.area; }).filter(function (R) { if (seenL[R.label]) return false; seenL[R.label] = true; return true; }).sort(function (a, b) { return a.id - b.id; }).sort(function (a, b) { return (a.outer === 'front' ? -1 : 0) - (b.outer === 'front' ? -1 : 0); });
    $('#rvRoom').innerHTML = '<option value="">Ir a un espacio…</option>' + rooms.map(function (R) { return '<option value="' + R.id + '">' + esc(R.label) + '</option>'; }).join('');
    mapBase = null; drawMap();
  }
  function onRoom(R, L) {
    $('#rvChip').textContent = lvName(L.index) + (R ? ' · ' + R.label : '');
    if ($('#rvRoom').value && R && +$('#rvRoom').value !== R.id) $('#rvRoom').value = '';
  }
  function setTour(on) { var b = $('#rvTour'); b.setAttribute('aria-pressed', !!on); $('span', b).textContent = on ? 'Detener recorrido' : 'Recorrido guiado'; }

  // Botones «Subir a / Bajar a» cuando estás junto al arranque o la llegada de una escalera
  var stairKey = '';
  function stairButtons() {
    if (!ctl) return; var n = ctl.state().near || {}, key = n.up + '/' + n.down; if (key === stairKey) return; stairKey = key; var h = '';
    if (n.up != null) h += '<button type="button" data-dir="1">Subir a <b>' + lvName(n.up) + '</b></button>';
    if (n.down != null) h += '<button type="button" data-dir="-1">Bajar a <b>' + lvName(n.down) + '</b></button>';
    $('#rvStairs').innerHTML = h;
  }

  /* ---------- Plano de ubicación ---------- */
  function drawMap() {
    if (!ctl) return;
    var c = $('#rvMap'), g = c.getContext('2d'), st = ctl.state(), L = st.L; if (!L) return;
    var B = st.B, bw = B.x1 - B.x0, bd = B.z1 - B.z0, n = c.width, pad = 16, s = Math.min((n - pad * 2) / bw, (n - pad * 2) / bd), ox = (n - bw * s) / 2 - B.x0 * s, oy = (n - bd * s) / 2 - B.z0 * s;
    mapFit = { s: s, ox: ox, oy: oy, el: c };
    if (!mapBase) {
      mapBase = document.createElement('canvas'); mapBase.width = mapBase.height = n; var b = mapBase.getContext('2d');
      L.rooms.forEach(function (R) { b.fillStyle = R.outer ? 'rgba(120,160,110,.2)' : R.ext ? 'rgba(120,160,110,.35)' : 'rgba(243,245,247,.14)'; b.fillRect(ox + R.x * s, oy + R.y * s, R.w * s, R.h * s); });
      b.strokeStyle = 'rgba(192,198,212,.9)'; b.lineWidth = 2;
      (L.edges || []).forEach(function (e) {
        if (!e.A || (e.A.ext && (!e.B || e.B.ext))) return;
        var cur = e.lo, hs = e.open.filter(function (o) { return o.y0 < 0.3 && o.kind !== 'gdoor'; }).sort(function (a, b2) { return a.lo - b2.lo; });
        hs.concat([{ lo: e.hi, hi: e.hi }]).forEach(function (h) { if (h.lo > cur) { b.beginPath(); if (e.axis === 'x') { b.moveTo(ox + cur * s, oy + e.c * s); b.lineTo(ox + h.lo * s, oy + e.c * s); } else { b.moveTo(ox + e.c * s, oy + cur * s); b.lineTo(ox + e.c * s, oy + h.lo * s); } b.stroke(); } cur = Math.max(cur, h.hi); });
      });
    }
    g.clearRect(0, 0, n, n); g.drawImage(mapBase, 0, 0);
    var x = ox + st.x * s, y = oy + st.z * s, a = -st.yaw - Math.PI / 2;
    g.fillStyle = 'rgba(212,175,55,.28)'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 34, a - 0.6, a + 0.6); g.closePath(); g.fill();
    g.fillStyle = '#D4AF37'; g.strokeStyle = '#0B0F17'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.stroke();
  }
  $('#rvMap').addEventListener('pointerup', function (e) {
    if (fdOpen && fdc && fdFit) { var rf = e.currentTarget.getBoundingClientRect(), kf = e.currentTarget.width / rf.width; fdc.walkTo(((e.clientX - rf.left) * kf - fdFit.ox) / fdFit.s, ((e.clientY - rf.top) * kf - fdFit.oy) / fdFit.s); setTour(false); return; }
    if (!ctl || !mapFit) return; var rc = e.currentTarget.getBoundingClientRect(), k = e.currentTarget.width / rc.width;
    var x = ((e.clientX - rc.left) * k - mapFit.ox) / mapFit.s, z = ((e.clientY - rc.top) * k - mapFit.oy) / mapFit.s; ctl.walkPoint(x, z); setTour(false);
  });

  /* ---------- Controles ---------- */
  $('#rvLevels').addEventListener('click', function (e) { var b = e.target.closest('button[data-l]'); if (b && ctl) { ctl.level(+b.dataset.l); setTour(false); } });
  $('#rvStairs').addEventListener('click', function (e) { var b = e.target.closest('button[data-dir]'); if (b && ctl) { ctl.climb(+b.dataset.dir); setTour(false); } });
  $('#rvRoom').addEventListener('change', function (e) { if (fdOpen && fdc) { if (e.target.value !== '') { fdc.poi(+e.target.value, true); setTour(false); } return; } if (ctl && e.target.value !== '') { ctl.gotoRoom(+e.target.value, false); setTour(false); } });
  $('#rvHora').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-v]'); if (!b) return; hora = b.dataset.v;
    $$('#rvHora button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); if (fdOpen && fdc) { fdc.setHora(hora); return; } if (ctl) ctl.setHora(hora);
  });
  $('#rvTour').addEventListener('click', function () { if (fdOpen && fdc) { var on2 = $('#rvTour').getAttribute('aria-pressed') !== 'true'; fdc.tour(on2); setTour(on2); return; } if (!ctl) return; var on = $('#rvTour').getAttribute('aria-pressed') !== 'true'; ctl.tour(on); setTour(on); });
  $('#rvPng').addEventListener('click', function () {
    if (fdOpen && fdc) { var af = document.createElement('a'); af.href = fdc.jpg(); af.download = (E.project().name || 'proyecto').replace(/[^\wáéíóúñü -]+/gi, '').trim().replace(/\s+/g, '-') + '-recorrido-exterior.jpg'; document.body.appendChild(af); af.click(); af.remove(); E.toast('Foto del recorrido descargada'); return; }
    if (!ctl) return; var st = ctl.state(), a = document.createElement('a');
    a.href = ctl.snapshot(); a.download = (E.project().name || 'proyecto').replace(/[^\wáéíóúñü -]+/gi, '').trim().replace(/\s+/g, '-') + '-' + (st.room ? st.room.label : lvName(st.level)).replace(/[^\wáéíóúñü -]+/gi, '').replace(/\s+/g, '-') + '.jpg';
    document.body.appendChild(a); a.click(); a.remove(); E.toast('Foto del recorrido descargada');
  });
  var rvFs = window.RinovaVisorFull({ box: $('#rv'), bar: $('#rv').nextElementSibling, btn: $('#rvFull'), resize: function () { if (ctl) ctl.resize(); if (fdc) fdc.resize(); } });
  $('#rvFull').addEventListener('click', function () { rvFs.toggle(); });
  window.addEventListener('resize', function () { if (ctl && open) ctl.resize(); if (fdc && fdOpen) fdc.resize(); });

  // Joystick táctil
  (function () {
    var st = $('#rvStick'), knob = $('span', st), id = null, cx = 0, cy = 0, R = 46;
    function setK(dx, dy) { knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; }
    st.addEventListener('pointerdown', function (e) { id = e.pointerId; st.setPointerCapture(id); var rc = st.getBoundingClientRect(); cx = rc.left + rc.width / 2; cy = rc.top + rc.height / 2; move(e); e.preventDefault(); });
    function move(e) { if (e.pointerId !== id) return; var dx = e.clientX - cx, dy = e.clientY - cy, l = Math.sqrt(dx * dx + dy * dy); if (l > R) { dx = dx / l * R; dy = dy / l * R; } setK(dx, dy); if (fdOpen && fdc) fdc.setStick(dx / R, -dy / R); else if (ctl) ctl.setStick(dx / R, -dy / R); setTour(false); }
    function end(e) { if (e.pointerId !== id) return; id = null; setK(0, 0); if (ctl) ctl.setStick(0, 0); if (fdc) fdc.setStick(0, 0); }
    st.addEventListener('pointermove', move); st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
  })();

  /* ---------- Sincronización ---------- */
  var tm;
  document.addEventListener('rinova:pv', function (e) { if (e.detail === 'rv') show(); else if (open) hide(); });
  var tmf;
  function fdRefresh() { if (!open) return; if (fdMode()) { clearTimeout(tmf); tmf = setTimeout(function () { if (fdOpen && fdc) { var d = fdData(); fdc.update(d[0], d[1]); } else showFd(); }, 400); } else if (fdOpen) { hide(); show(); } }
  document.addEventListener('rinova:fotolista', fdRefresh);
  document.addEventListener('rinova:change', function () { stale = true; if (fdOpen || fdMode()) { fdRefresh(); return; } if (open && ctl) { clearTimeout(tm); tm = setTimeout(function () { rebuild(true); }, 400); } });
  document.addEventListener('visibilitychange', function () { if (!ctl) return; if (document.hidden) ctl.stop(); else if (open) ctl.start(); });
  if (!$('#pv-rv').hidden) show();
  window.RinovaRecorridoUI = { show: show, ctl: function () { return ctl; } };
})();
