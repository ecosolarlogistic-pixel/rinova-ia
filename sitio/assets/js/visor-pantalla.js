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

    function resize() { setTimeout(function () { if (o.resize) o.resize(); }, 150); }
    function setOpen(v) { box.classList.toggle('vf-open', !!v); tog.setAttribute('aria-expanded', v ? 'true' : 'false'); }
    function wide() { return window.innerWidth >= 760 && !(window.matchMedia && matchMedia('(pointer:coarse)').matches); }
    function enter() {
      if (on) return; on = true;
      bar.classList.add('vf-bar'); box.appendChild(bar); box.classList.add('vf-on');
      setOpen(wide());   // escritorio: abierto; celular: plegado para no tapar la escena
      if (btn) btn.setAttribute('aria-label', 'Salir de pantalla completa');
      resize();
    }
    function leave() {
      if (!on) return; on = false;
      bar.classList.remove('vf-bar'); home.insertBefore(bar, after && after.parentNode === home ? after : null);
      box.classList.remove('vf-on'); setOpen(false);
      if (btn) btn.setAttribute('aria-label', 'Pantalla completa');
      resize();
    }
    function fallbackOn() { box.classList.add('full'); document.body.style.overflow = 'hidden'; enter(); }
    function fallbackOff() { box.classList.remove('full'); document.body.style.overflow = ''; leave(); }

    tog.addEventListener('click', function () { setOpen(!box.classList.contains('vf-open')); });
    // En celular el menú se pliega tras elegir una opción, para volver a ver la escena
    function autoClose(e) { if (on && !wide() && e.target.closest('button,select')) setTimeout(function () { setOpen(false); }, 220); }
    bar.addEventListener('click', function (e) { if (e.target.closest('button')) autoClose(e); });
    bar.addEventListener('change', autoClose);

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
