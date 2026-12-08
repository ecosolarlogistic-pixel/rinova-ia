/* RINOVAIA — pantalla completa para los visores 3D (render y recorrido).
   Al entrar a pantalla completa, la barra de controles que vive debajo del lienzo
   se mueve dentro del visor como menú flotante (botón «Opciones»), así sus botones
   siguen funcionando. Al salir, la barra regresa a su lugar.
   En iPhone, donde no existe la Fullscreen API para elementos, se usa la clase .full
   (position:fixed a toda la pantalla) con el mismo menú. */
(function () {
  'use strict';
  var ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="16" cy="7" r="2.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="10" cy="17" r="2.2" fill="none" stroke="currentColor" stroke-width="2"/></svg>';

  function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function exitFs() { var f = document.exitFullscreen || document.webkitExitFullscreen; if (f) { var r = f.call(document); if (r && r.catch) r.catch(function () {}); } }

  window.RinovaVisorFull = function (o) {
    var box = o.box, bar = o.bar, btn = o.btn, home = bar.parentNode, after = bar.nextElementSibling, on = false;
    var tog = document.createElement('button');
    tog.type = 'button'; tog.className = 'vf-tog'; tog.setAttribute('aria-expanded', 'false');
    tog.setAttribute('aria-label', 'Mostrar u ocultar opciones del visor');
    tog.innerHTML = ICON + '<span>Opciones</span>';
    box.appendChild(tog);

    // Asa para arrastrar el menú (solo se ve en pantalla completa)
    var grip = document.createElement('div');
    grip.className = 'vf-grip'; grip.setAttribute('aria-hidden', 'true');
    grip.innerHTML = '<i></i><span>Mantén presionado y arrastra para mover</span>';

    function resize() { setTimeout(function () { if (o.resize) o.resize(); }, 150); }
    function setOpen(v) { box.classList.toggle('vf-open', !!v); tog.setAttribute('aria-expanded', v ? 'true' : 'false'); }
    function wide() { return window.innerWidth >= 760 && !(window.matchMedia && matchMedia('(pointer:coarse)').matches); }
    function enter() {
      if (on) return; on = true;
      bar.classList.add('vf-bar'); bar.insertBefore(grip, bar.firstChild); box.appendChild(bar); box.classList.add('vf-on');
      if (pos) setTimeout(function () { place(pos.x, pos.y); }, 60);
      setOpen(wide());   // escritorio: abierto; celular: plegado para no tapar la escena
      if (btn) btn.setAttribute('aria-label', 'Salir de pantalla completa');
      resize();
    }
    function leave() {
      if (!on) return; on = false;
      if (grip.parentNode) grip.parentNode.removeChild(grip); clearPos();
      bar.classList.remove('vf-bar'); home.insertBefore(bar, after && after.parentNode === home ? after : null);
      box.classList.remove('vf-on'); setOpen(false);
      if (btn) btn.setAttribute('aria-label', 'Pantalla completa');
      resize();
    }
    function fallbackOn() { box.classList.add('full'); document.body.style.overflow = 'hidden'; enter(); }
    function fallbackOff() { box.classList.remove('full'); document.body.style.overflow = document.querySelector('.pf-full') ? 'hidden' : ''; leave(); }

    tog.addEventListener('click', function () { setOpen(!box.classList.contains('vf-open')); });
    // En celular el menú se pliega tras elegir una opción, para volver a ver la escena
    function autoClose(e) { if (on && !wide() && e.target.closest('button,select')) setTimeout(function () { setOpen(false); }, 220); }
    bar.addEventListener('click', function (e) { if (e.target.closest('button')) autoClose(e); });
    bar.addEventListener('change', autoClose);

    /* ---- Arrastrar el menú: mantener presionado sobre el menú y mover (mouse o dedo) ---- */
    var pos = null, drag = null, moved = false;
    function clearPos() { bar.style.left = bar.style.top = bar.style.right = bar.style.width = ''; }
    function place(x, y) {
      var bw = box.clientWidth, bh = box.clientHeight, w = bar.offsetWidth, h = bar.offsetHeight;
      x = Math.max(4, Math.min(x, bw - w - 4)); y = Math.max(4, Math.min(y, bh - Math.min(h, bh - 8) - 4));
      bar.style.right = 'auto'; bar.style.left = x + 'px'; bar.style.top = y + 'px';
      pos = { x: x, y: y };
    }
    bar.addEventListener('pointerdown', function (e) {
      if (!on || (e.pointerType === 'mouse' && e.button !== 0)) return;
      if (e.target.closest('select,option,input')) return;   // el select abre su lista normalmente
      var r = bar.getBoundingClientRect(), b = box.getBoundingClientRect();
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: r.left - b.left, y: r.top - b.top, w: r.width };
      moved = false;
      if (e.target.closest('.vf-grip')) { e.preventDefault(); start(); }
    });
    function start() {
      if (moved) return; moved = true;
      bar.style.width = drag.w + 'px'; bar.classList.add('vf-drag');
      try { bar.setPointerCapture(drag.id); } catch (err) { }
    }
    window.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!moved && dx * dx + dy * dy < 36) return;   // 6 px: antes de eso cuenta como toque normal
      start(); e.preventDefault();
      place(drag.x + dx, drag.y + dy);
    });
    function end(e) {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null; bar.classList.remove('vf-drag');
      if (moved) setTimeout(function () { moved = false; }, 0);
    }
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    // si se arrastró, el clic que llega al soltar no debe activar el botón
    bar.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    window.addEventListener('resize', function () { if (on && pos) setTimeout(function () { place(pos.x, pos.y); }, 200); });

    function toggle() {
      if (fsEl() === box) { exitFs(); return; }
      if (box.classList.contains('full')) { fallbackOff(); return; }
      var req = box.requestFullscreen || box.webkitRequestFullscreen;
      if (!req) { fallbackOn(); return; }
      try {
        var p = req.call(box);
        if (p && p.then) p.then(function () { if (fsEl() === box) enter(); }, fallbackOn);
        else setTimeout(function () { if (fsEl() === box) enter(); else fallbackOn(); }, 250);
      } catch (e) { fallbackOn(); }
    }
    function onChange() {
      if (fsEl() === box) enter();
      else if (on && !box.classList.contains('full')) leave();
    }
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && box.classList.contains('full')) fallbackOff(); });
    return { toggle: toggle, exit: function () { if (fsEl() === box) exitFs(); else if (box.classList.contains('full')) fallbackOff(); } };
  };
})();
