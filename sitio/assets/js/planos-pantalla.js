/* RINOVAIA — pantalla completa para «Planos e instalaciones».
   Un botón flotante (abajo a la derecha) pone toda la sección de Planos en pantalla
   completa. Dentro, un menú desplegable flotante cambia de función sin salir:
   Láminas, Planos por nivel, Mejorar fachada, Render 3D 360° y Recorrido virtual,
   además de la planta (Planta baja, Nivel 1…) y la lámina. El menú se arrastra igual
   que el de los visores 3D (visor-pantalla.js).
   En iPhone, donde no existe la Fullscreen API para elementos, se usa la clase .pf-full
   (position:fixed a toda la pantalla). */
(function () {
  'use strict';
  var pane = document.getElementById('p-planos'), tabs = document.getElementById('pvTabs');
  if (!pane || !tabs) return;
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function exitFs() { var f = document.exitFullscreen || document.webkitExitFullscreen; if (f) { var r = f.call(document); if (r && r.catch) r.catch(function () {}); } }
  function wide() { return window.innerWidth >= 760 && !(window.matchMedia && matchMedia('(pointer:coarse)').matches); }

  var I_FULL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var I_EXIT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var I_MENU = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var I_DOWN = '<svg class="pf-car" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ---------- Botón flotante (fuera de pantalla completa) ---------- */
  var fab = document.createElement('button');
  fab.type = 'button'; fab.className = 'pf-fab'; fab.hidden = true;
  fab.setAttribute('aria-label', 'Ver planos en pantalla completa');
  fab.innerHTML = I_FULL + '<span>Pantalla completa</span>';
  document.body.appendChild(fab);

  /* ---------- Controles dentro de la pantalla completa ---------- */
  var ui = document.createElement('div');
  ui.className = 'pf-ui';
  ui.innerHTML =
    '<button type="button" class="pf-tog" aria-expanded="false" aria-controls="pfMenu">' + I_MENU + '<span class="pf-cur">Funciones</span>' + I_DOWN + '</button>' +
    '<button type="button" class="pf-exit" aria-label="Salir de pantalla completa">' + I_EXIT + '<span>Salir</span></button>';
  var menu = document.createElement('div');
  menu.className = 'pf-menu'; menu.id = 'pfMenu'; menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-label', 'Funciones de planos');
  pane.appendChild(ui); pane.appendChild(menu);
  var tog = $('.pf-tog', ui), cur = $('.pf-cur', ui), exitBtn = $('.pf-exit', ui);

  var on = false;
  function view() { var b = $('button[aria-pressed="true"]', tabs); return b ? b.dataset.pv : 'laminas'; }
  function viewName(v) { var b = $('button[data-pv="' + v + '"]', tabs); return b ? b.textContent.trim() : ''; }

  // Plantas: las del editor si ya se abrió; si no, las láminas arquitectónicas
  function levels() {
    var bs = $$('#esLevels button[data-l]');
    if (bs.length) return bs.map(function (b) { return { l: b.dataset.l, n: b.textContent.trim(), on: b.getAttribute('aria-pressed') === 'true' }; });
    var out = [];
    $$('#planSheet option').forEach(function (o) { var m = /^A-\d+ · Arquitectónica · (.+)$/.exec(o.textContent); if (m) out.push({ l: String(out.length), n: m[1], on: false }); });
    return out;
  }

  function build() {
    var v = view(), h = '<div class="pf-grip" aria-hidden="true"><i></i><span>Mantén presionado y arrastra para mover</span></div>';
    h += '<p class="pf-h">Función</p><div class="pf-list">' + $$('button[data-pv]', tabs).map(function (b) {
      var ico = $('svg', b); return '<button type="button" data-pf-v="' + b.dataset.pv + '" aria-pressed="' + (b.dataset.pv === v) + '">' + (ico ? ico.outerHTML : '') + '<span>' + esc(b.textContent.trim()) + '</span></button>';
    }).join('') + '</div>';
    var lv = levels(); if (v === 'r3p' && lv.length) lv.push({ l: String(lv.length), n: 'Azotea', on: false });
    var sh = $('#planSheet'), shTxt = sh && sh.selectedOptions[0] ? sh.selectedOptions[0].textContent : '';
    if (lv.length) {
      h += '<p class="pf-h">Planta</p><div class="seg pf-lvls">' + lv.map(function (x) {
        var act = v === 'r3p' ? window.RinovaPlanta3D && +x.l === window.RinovaPlanta3D.current() : v === 'espacios' ? x.on : v === 'laminas' && / · Arquitectónica · /.test(shTxt) && shTxt.split(' · ').pop() === x.n;
        return '<button type="button" data-pf-l="' + esc(x.l) + '" data-pf-n="' + esc(x.n) + '" aria-pressed="' + !!act + '">' + esc(x.n) + '</button>';
      }).join('') + '</div>';
    }
    var sel = $('#planSheet');
    if (v === 'laminas' && sel && sel.options.length) {
      h += '<p class="pf-h">Lámina</p><label class="pf-sheet"><span class="sr">Lámina</span><select class="input" data-pf-sheet>' +
        $$('option', sel).map(function (o) { return '<option value="' + esc(o.value) + '"' + (o.value === sel.value ? ' selected' : '') + '>' + esc(o.textContent) + '</option>'; }).join('') + '</select></label>';
    }
    menu.innerHTML = h;
    cur.textContent = viewName(v) || 'Funciones';
    if (pos) setTimeout(function () { place(pos.x, pos.y); }, 0);
  }

  function setOpen(v) { pane.classList.toggle('pf-open', !!v); tog.setAttribute('aria-expanded', v ? 'true' : 'false'); if (v) build(); }
  function collapse() { if (on && !wide()) setTimeout(function () { setOpen(false); }, 220); }

  function go(v) { var b = $('button[data-pv="' + v + '"]', tabs); if (b) b.click(); pane.scrollTop = 0; }
  menu.addEventListener('click', function (e) {
    if (moved) return;
    var b = e.target.closest('[data-pf-v]');
    if (b) { go(b.dataset.pfV); build(); collapse(); return; }
    b = e.target.closest('[data-pf-l]');
    if (b && view() === 'laminas') {
      // En Láminas, la planta elige su lámina arquitectónica
      var sel = $('#planSheet'), o = $$('option', sel).filter(function (x) { return x.textContent.split(' · ').slice(1).join(' · ') === 'Arquitectónica · ' + b.dataset.pfN; })[0];
      if (o) { sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); }
      pane.scrollTop = 0; build(); collapse(); return;
    }
    if (b && view() === 'r3p' && window.RinovaPlanta3D) { window.RinovaPlanta3D.level(+b.dataset.pfL); build(); collapse(); return; }
    if (b) {
      if (view() !== 'espacios') go('espacios');
      var l = $('#esLevels button[data-l="' + b.dataset.pfL + '"]');
      if (l) l.click(); else if (window.RinovaEspacios) window.RinovaEspacios.level(+b.dataset.pfL);
      pane.scrollTop = 0; build(); collapse();
    }
  });
  menu.addEventListener('change', function (e) {
    var s = e.target.closest('[data-pf-sheet]'); if (!s) return;
    var sel = $('#planSheet'); sel.value = s.value; sel.dispatchEvent(new Event('change', { bubbles: true }));
    pane.scrollTop = 0; build(); collapse();
  });
  tog.addEventListener('click', function () { setOpen(!pane.classList.contains('pf-open')); });
  exitBtn.addEventListener('click', function () { exit(); });
  // Mantener el menú al día si la vista o la planta cambian por otro camino
  document.addEventListener('rinova:pv', function () { if (on) { cur.textContent = viewName(view()); if (pane.classList.contains('pf-open')) build(); } });
  document.addEventListener('click', function (e) { if (on && e.target.closest('#esLevels') && pane.classList.contains('pf-open')) setTimeout(build, 0); });

  /* ---------- Arrastrar el menú (mismo gesto que el de los visores 3D) ---------- */
  var pos = null, drag = null, moved = false;
  function clearPos() { menu.style.left = menu.style.top = menu.style.right = menu.style.width = ''; pos = null; }
  function place(x, y) {
    var vw = window.innerWidth, vh = window.innerHeight, w = menu.offsetWidth, h = menu.offsetHeight;
    x = Math.max(4, Math.min(x, vw - w - 4)); y = Math.max(4, Math.min(y, vh - Math.min(h, vh - 8) - 4));
    menu.style.right = 'auto'; menu.style.left = x + 'px'; menu.style.top = y + 'px';
    pos = { x: x, y: y };
  }
  menu.addEventListener('pointerdown', function (e) {
    if (!on || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (e.target.closest('select,option,input')) return;
    var r = menu.getBoundingClientRect();
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: r.left, y: r.top, w: r.width };
    moved = false;
    if (e.target.closest('.pf-grip')) { e.preventDefault(); start(); }
  });
  function start() {
    if (moved) return; moved = true;
    menu.style.width = drag.w + 'px'; menu.classList.add('pf-drag');
    try { menu.setPointerCapture(drag.id); } catch (err) { }
  }
  window.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!moved && dx * dx + dy * dy < 36) return;
    start(); e.preventDefault();
    place(drag.x + dx, drag.y + dy);
  });
  function end(e) {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null; menu.classList.remove('pf-drag');
    if (moved) setTimeout(function () { moved = false; }, 0);
  }
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  menu.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  window.addEventListener('resize', function () { if (on && pos) setTimeout(function () { place(pos.x, pos.y); }, 200); });

  /* ---------- Entrar y salir ---------- */
  function poke() { setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 120); }
  function enter() {
    if (on) return; on = true;
    pane.classList.add('pf-on'); pane.scrollTop = 0;
    setOpen(wide());   // escritorio: abierto; celular: plegado para ver el plano
    cur.textContent = viewName(view());
    sync(); poke();
  }
  function leave() {
    if (!on) return; on = false;
    pane.classList.remove('pf-on', 'pf-full'); setOpen(false); clearPos();
    document.body.style.overflow = '';
    sync(); poke();
    setTimeout(function () { tabs.scrollIntoView({ block: 'start' }); }, 60);
  }
  function fallbackOn() { pane.classList.add('pf-full'); document.body.style.overflow = 'hidden'; enter(); }
  function inside() { var f = fsEl(); return !!f && (f === pane || pane.contains(f)); }
  function open() {
    if (on) return;
    var req = pane.requestFullscreen || pane.webkitRequestFullscreen;
    if (!req) { fallbackOn(); return; }
    try {
      var p = req.call(pane);
      if (p && p.then) p.then(function () { if (fsEl() === pane) enter(); }, fallbackOn);
      else setTimeout(function () { if (fsEl() === pane) enter(); else fallbackOn(); }, 250);
    } catch (e) { fallbackOn(); }
  }
  function exit() {
    if (inside()) exitFs();
    else if (pane.classList.contains('pf-full')) leave();
  }
  function onChange() {
    if (fsEl() === pane) enter();
    else if (on && !inside() && !pane.classList.contains('pf-full')) leave();
  }
  document.addEventListener('fullscreenchange', onChange);
  document.addEventListener('webkitfullscreenchange', onChange);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !pane.classList.contains('pf-full')) return;
    if ($('.r3d.full,.rv.full', pane)) return;          // primero sale el visor 3D
    if (pane.classList.contains('pf-open') && !wide()) { setOpen(false); return; }
    leave();
  });
  fab.addEventListener('click', open);

  /* ---------- Mostrar el botón flotante solo con la sección de Planos a la vista ---------- */
  var seen = false;
  function sync() {
    var studio = pane.closest('.view'), vis = pane.classList.contains('on') && (!studio || studio.classList.contains('on'));
    fab.hidden = on || !vis || !seen;
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; sync(); }, { threshold: 0.05 }).observe(pane);
  } else seen = true;
  if ('MutationObserver' in window) {
    var mo = new MutationObserver(sync);
    mo.observe(pane, { attributes: true, attributeFilter: ['class'] });
    var v = pane.closest('.view'); if (v) mo.observe(v, { attributes: true, attributeFilter: ['class'] });
  }
  window.addEventListener('resize', sync);
  sync();

  window.RinovaPlanosFull = { open: open, exit: exit, get on() { return on; } };
})();
