/* RINOVAIA — Modo presentación ampliado.
   Barra inferior para que el arquitecto muestre al cliente todo el proyecto sin salir de la presentación:
   Fachada, Láminas (una por una), Plantas (Planta baja, Nivel 1…), Render 3D 360°, Recorrido virtual y Presupuesto.
   No se redibuja nada: las vistas del Estudio (Planos e instalaciones y Presupuesto) se trasladan al escenario
   de la presentación mientras se muestran y regresan a su lugar al cambiar de vista o al cerrar.
   «Regresar» vuelve a la vista anterior de la presentación (o al menú desde donde se abrió) y
   «Menú principal» cierra la presentación y lleva a Proyectos. */
(function () {
  'use strict';
  var E = window.RinovaEstudio, root = document.getElementById('present');
  if (!E || !root) return;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var esc = E.esc;
  var pic = $('#presentPic'), slot = $('#ppSlot'), sub = $('#ppSub'), nav = $('#ppNav');
  var NODE = { laminas: 'pv-laminas', espacios: 'pv-espacios', r3d: 'pv-r3d', r3p: 'pv-r3p', rv: 'pv-rv', costos: 'p-costos' };
  var cur = 'fachada', hist = [], moved = null, prevPv = 'laminas';

  function FUI() { return window.RinovaFachadaUI; }
  function pvNow() { var b = $('#pvTabs button[aria-pressed="true"]'); return b ? b.dataset.pv : 'laminas'; }
  function poke() { setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 60); }

  /* ---------- Trasladar una vista del Estudio al escenario y devolverla ---------- */
  function putBack() {
    if (!moved) return;
    moved.ph.parentNode.replaceChild(moved.el, moved.ph);
    moved = null;
  }
  function borrow(id) {
    var el = document.getElementById(id); if (!el) return;
    var ph = document.createComment('presentación');
    el.parentNode.insertBefore(ph, el);
    slot.appendChild(el);
    el.hidden = false;
    moved = { el: el, ph: ph };
  }

  /* ---------- Barra secundaria: lámina por lámina ---------- */
  function sheetOpts() { var s = $('#planSheet'); return s ? $$('option', s) : []; }
  function buildSheets() {
    var sel = $('#planSheet'), os = sheetOpts();
    if (!sel || !os.length) { sub.hidden = true; return; }
    var i = os.map(function (o) { return o.value; }).indexOf(sel.value);
    sub.innerHTML = '<button type="button" class="pp-ar" data-pp-step="-1" aria-label="Lámina anterior"' + (i <= 0 ? ' disabled' : '') + '>‹</button>' +
      '<label><span class="sr">Lámina</span><select data-pp-sheet>' + os.map(function (o) { return '<option value="' + esc(o.value) + '"' + (o.value === sel.value ? ' selected' : '') + '>' + esc(o.textContent) + '</option>'; }).join('') + '</select></label>' +
      '<span class="pp-n">' + (i + 1) + ' / ' + os.length + '</span>' +
      '<button type="button" class="pp-ar" data-pp-step="1" aria-label="Lámina siguiente"' + (i >= os.length - 1 ? ' disabled' : '') + '>›</button>';
    sub.hidden = false;
  }
  function goSheet(code) { E.showSheet(code); buildSheets(); slot.scrollTop = 0; }
  sub.addEventListener('click', function (e) {
    var b = e.target.closest('[data-pp-step]'); if (!b) return;
    var os = sheetOpts(), i = os.map(function (o) { return o.value; }).indexOf($('#planSheet').value) + (+b.dataset.ppStep);
    if (os[i]) goSheet(os[i].value);
  });
  sub.addEventListener('change', function (e) { var s = e.target.closest('[data-pp-sheet]'); if (s) goSheet(s.value); });

  /* ---------- Cambiar de vista ---------- */
  function show(v, back) {
    if (!back && v !== cur) hist.push(cur);
    putBack();
    cur = v;
    $$('button[data-pp]', nav).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.pp === v); });
    var isPv = v === 'laminas' || v === 'espacios' || v === 'r3d' || v === 'r3p' || v === 'rv';
    // Las vistas de Planos se activan con su propia lógica (abre el 3D, el recorrido o el plano por nivel)
    if (isPv && FUI()) FUI().show(v);
    else if (FUI() && pvNow() !== prevPv) FUI().show(prevPv);
    pic.hidden = v !== 'fachada';
    slot.hidden = v === 'fachada';
    if (NODE[v]) borrow(NODE[v]);
    slot.scrollTop = 0;
    if (v === 'laminas') buildSheets(); else { sub.hidden = true; sub.innerHTML = ''; }
    if (typeof fsSync === 'function') { if (fsOn && !(v === 'laminas' || v === 'espacios')) fsLeave(); fsSync(); }
    var b = $('button[data-pp="' + v + '"]', nav); if (b && b.scrollIntoView && nav.scrollWidth > nav.clientWidth) b.scrollIntoView({ block: 'nearest', inline: 'center' });
    poke();
  }
  nav.addEventListener('click', function (e) { var b = e.target.closest('button[data-pp]'); if (b && b.dataset.pp !== cur) show(b.dataset.pp); });
  // Flechas del teclado: lámina anterior / siguiente
  root.addEventListener('keydown', function (e) {
    if (cur !== 'laminas' || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { var b = $('[data-pp-step="' + (e.key === 'ArrowRight' ? 1 : -1) + '"]', sub); if (b && !b.disabled) { b.click(); e.preventDefault(); } }
  });

  /* ---------- Pantalla completa del área de planos, con «Regresar a la presentación» ---------- */
  var stage = $('#ppStage'), dock = sub.parentNode, fsOn = false;
  var I_FULL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var I_BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var fsBtn = document.createElement('button');
  fsBtn.type = 'button'; fsBtn.className = 'pp-fsbtn'; fsBtn.hidden = true; fsBtn.innerHTML = I_FULL + '<span>Pantalla completa</span>';
  fsBtn.setAttribute('aria-label', 'Ver los planos en pantalla completa');
  var fsBack = document.createElement('button');
  fsBack.type = 'button'; fsBack.className = 'pp-fsback'; fsBack.hidden = true; fsBack.innerHTML = I_BACK + '<span>Regresar a la presentación</span>';
  stage.appendChild(fsBtn); stage.appendChild(fsBack);
  function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function planView() { return cur === 'laminas' || cur === 'espacios'; }
  function fsSync() { fsBtn.hidden = fsOn || !planView(); fsBack.hidden = !fsOn; }
  function fsEnter() {
    if (fsOn) return; fsOn = true;
    stage.classList.add('pp-fs'); if (!sub.hidden) stage.insertBefore(sub, stage.firstChild);
    var q = stage.requestFullscreen || stage.webkitRequestFullscreen;
    if (q) { try { var r = q.call(stage); if (r && r.catch) r.catch(function () { }); } catch (e) { } }
    fsSync(); poke();
  }
  function fsLeave() {
    if (!fsOn) return; fsOn = false;
    if (fsEl() === stage) { var x = document.exitFullscreen || document.webkitExitFullscreen; if (x) { var r = x.call(document); if (r && r.catch) r.catch(function () { }); } }
    stage.classList.remove('pp-fs'); if (sub.parentNode !== dock) dock.insertBefore(sub, dock.firstChild);
    fsSync(); poke();
  }
  fsBtn.addEventListener('click', fsEnter);
  fsBack.addEventListener('click', fsLeave);
  function fsChange() { if (fsOn && fsEl() !== stage && !stage.querySelector(':fullscreen')) fsLeave(); }
  document.addEventListener('fullscreenchange', fsChange); document.addEventListener('webkitfullscreenchange', fsChange);
  root.addEventListener('keydown', function (e) { if (e.key === 'Escape' && fsOn && !fsEl()) { e.stopPropagation(); fsLeave(); } }, true);

  /* ---------- Regresar y menú principal ---------- */
  $('#ppBack').addEventListener('click', function () {
    if (hist.length) show(hist.pop(), true);
    else E.closePresent();   // primera vista: vuelve al menú desde donde se abrió la presentación
  });
  $('#ppHome').addEventListener('click', function () {
    E.closePresent();
    E.showView('projects');
  });

  /* ---------- Abrir y cerrar ---------- */
  document.addEventListener('rinova:present', function (e) {
    if (e.detail) {
      prevPv = pvNow(); hist = []; cur = '';
      show('fachada', true);
    } else {
      fsLeave();
      putBack();
      sub.hidden = true;
      if (FUI()) FUI().show(prevPv);
      cur = 'fachada'; hist = [];
      poke();
    }
  });
  // Si el juego de láminas cambia con la presentación abierta, se actualiza la barra
  document.addEventListener('rinova:change', function () { if (cur === 'laminas' && root.classList.contains('on')) setTimeout(buildSheets, 50); });
})();
