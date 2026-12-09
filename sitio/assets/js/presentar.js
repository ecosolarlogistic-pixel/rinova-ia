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
  var NODE = { laminas: 'pv-laminas', espacios: 'pv-espacios', r3d: 'pv-r3d', rv: 'pv-rv', costos: 'p-costos' };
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
    var isPv = v === 'laminas' || v === 'espacios' || v === 'r3d' || v === 'rv';
    // Las vistas de Planos se activan con su propia lógica (abre el 3D, el recorrido o el plano por nivel)
    if (isPv && FUI()) FUI().show(v);
    else if (FUI() && pvNow() !== prevPv) FUI().show(prevPv);
    pic.hidden = v !== 'fachada';
    slot.hidden = v === 'fachada';
    if (NODE[v]) borrow(NODE[v]);
    slot.scrollTop = 0;
    if (v === 'laminas') buildSheets(); else { sub.hidden = true; sub.innerHTML = ''; }
    var b = $('button[data-pp="' + v + '"]', nav); if (b && b.scrollIntoView && nav.scrollWidth > nav.clientWidth) b.scrollIntoView({ block: 'nearest', inline: 'center' });
    poke();
  }
  nav.addEventListener('click', function (e) { var b = e.target.closest('button[data-pp]'); if (b && b.dataset.pp !== cur) show(b.dataset.pp); });
  // Flechas del teclado: lámina anterior / siguiente
  root.addEventListener('keydown', function (e) {
    if (cur !== 'laminas' || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { var b = $('[data-pp-step="' + (e.key === 'ArrowRight' ? 1 : -1) + '"]', sub); if (b && !b.disabled) { b.click(); e.preventDefault(); } }
  });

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
