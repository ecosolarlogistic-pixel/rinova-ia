/* RINOVAIA — Boceto CAD · video de capacitación (botón «Video capacitación» de la ventana de dibujo).
   Un solo video con voz y música, temas para saltar y subtítulos. No descarga nada hasta que se abre.
   Archivos en assets/capacitacion/: boceto-1080.mp4, boceto-720.mp4 (celular), boceto.vtt y boceto.jpg.
   Se genera con docs/video-boceto/. Al regrabar, sube VERSION y cambia TEMAS por lo que imprime montar.py. */
(function () {
  'use strict';
  var DIR = 'assets/capacitacion/', V = '?v=1';
  var TEMAS = [/*TEMAS*/['La casa que vamos a construir', 0]/*FIN*/];
  var dlg = null, vid, foco = null;
  function hora(s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function arma() {
    var chico = Math.min(screen.width, screen.height) * (window.devicePixelRatio || 1) < 1000 || (navigator.connection && navigator.connection.saveData);
    dlg = document.createElement('dialog'); dlg.className = 'bv'; dlg.setAttribute('aria-labelledby', 'bvT');
    dlg.innerHTML = '<div class="bv-hd"><div><small>Video capacitación</small><h3 id="bvT">Construye una casa completa con Crear boceto</h3></div><button type="button" class="bv-x" id="bvX" aria-label="Cerrar el video">Cerrar ×</button></div>' +
      '<div class="bv-cu"><div class="bv-vi"><video id="bvV" controls playsinline preload="metadata" poster="' + DIR + 'boceto.jpg' + V + '" src="' + DIR + (chico ? 'boceto-720.mp4' : 'boceto-1080.mp4') + V + '"><track kind="captions" srclang="es" label="Español" src="' + DIR + 'boceto.vtt' + V + '" default></video><p class="bv-er" id="bvE" role="alert" hidden>No se pudo cargar el video. Revisa tu conexión y vuelve a abrirlo.</p></div>' +
      '<nav class="bv-te" aria-label="Temas del video"><b>Temas</b><ol>' + TEMAS.map(function (t, i) { return '<li><button type="button" data-i="' + i + '"><span>' + (i + 1) + '</span>' + t[0] + '<time>' + hora(t[1]) + '</time></button></li>'; }).join('') + '</ol></nav></div>';
    document.body.appendChild(dlg); vid = dlg.querySelector('#bvV');
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg || e.target.closest('#bvX')) { dlg.close(); return; }
      var b = e.target.closest('[data-i]'); if (b) { vid.currentTime = TEMAS[+b.dataset.i][1] + 0.05; reproduce(); }
    });
    dlg.addEventListener('keydown', function (e) { e.stopPropagation(); });
    dlg.addEventListener('close', function () { vid.pause(); if (foco && foco.isConnected) foco.focus(); });
    vid.addEventListener('timeupdate', marca); vid.addEventListener('seeked', marca);
    vid.addEventListener('error', function () { dlg.querySelector('#bvE').hidden = false; });
    vid.addEventListener('loadeddata', function () { dlg.querySelector('#bvE').hidden = true; });
  }
  function marca() {
    var t = vid.currentTime + 0.1, k = 0; TEMAS.forEach(function (q, i) { if (t >= q[1]) k = i; });
    dlg.querySelectorAll('[data-i]').forEach(function (b, i) { var on = i === k; if (on === (b.getAttribute('aria-current') === 'true')) return; if (on) { b.setAttribute('aria-current', 'true'); var o = b.closest('ol'); o.scrollTop = b.offsetTop - o.offsetTop - o.clientHeight / 2; } else b.removeAttribute('aria-current'); });
  }
  function reproduce() { var p = vid.play(); if (p && p.catch) p.catch(function () { }); }
  function abrir() { foco = document.activeElement; if (!dlg) arma(); else if (vid.error) vid.load(); if (!dlg.open) dlg.showModal(); if (vid.ended) vid.currentTime = 0; marca(); reproduce(); }
  window.BocetoVideo = { abrir: abrir };
})();
