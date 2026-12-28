/* RINOVAIA — Fraccionamientos · video de capacitación (botón «Video capacitación» del trazo de fraccionamientos).
   Un solo video con voz y música, temas para saltar y subtítulos. No descarga nada hasta que se abre.
   Archivos en assets/capacitacion/: fraccionamiento-1080.mp4, fraccionamiento-720.mp4 (celular), fraccionamiento.vtt y fraccionamiento.jpg.
   Se genera con docs/video-fraccionamiento/. Al regrabar, sube VERSION y cambia TEMAS por lo que imprime montar.py. */
(function () {
  'use strict';
  var DIR = 'assets/capacitacion/', V = '?v=1';
  var TEMAS = [/*TEMAS*/['Lo que vas a trazar', 0], ['Conoce la ventana', 21.3], ['El terreno', 44.7], ['Un clúster, paso a paso', 73.5], ['Varios clústers', 102.9], ['Ajusta los lotes', 133.2], ['Diseña la casa para tu lote', 164.0], ['Varios modelos de casa', 190.4], ['Míralo en 3D', 218.8], ['Resumen y láminas', 240.7], ['El ejemplo real', 260.4]/*FIN*/];
  var dlg = null, vid, foco = null;
  function hora(s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function arma() {
    var chico = Math.min(screen.width, screen.height) < 700 || (navigator.connection && navigator.connection.saveData);
    dlg = document.createElement('dialog'); dlg.className = 'bv'; dlg.setAttribute('aria-labelledby', 'fvT');
    dlg.innerHTML = '<div class="bv-hd"><div><small>Video capacitación</small><h3 id="fvT">Traza un fraccionamiento con varios clústers</h3></div><button type="button" class="bv-x" id="fvX" aria-label="Cerrar el video">Cerrar ×</button></div>' +
      '<div class="bv-cu"><div class="bv-vi"><video id="fvV" controls playsinline preload="metadata" poster="' + DIR + 'fraccionamiento.jpg' + V + '" src="' + DIR + (chico ? 'fraccionamiento-720.mp4' : 'fraccionamiento-1080.mp4') + V + '"><track kind="captions" srclang="es" label="Español" src="' + DIR + 'fraccionamiento.vtt' + V + '" default></video><p class="bv-er" id="fvE" role="alert" hidden>No se pudo cargar el video. Revisa tu conexión y vuelve a abrirlo.</p></div>' +
      '<nav class="bv-te" aria-label="Temas del video"><b>Temas</b><ol>' + TEMAS.map(function (t, i) { return '<li><button type="button" data-i="' + i + '"><span>' + (i + 1) + '</span>' + t[0] + '<time>' + hora(t[1]) + '</time></button></li>'; }).join('') + '</ol></nav></div>';
    document.body.appendChild(dlg); vid = dlg.querySelector('#fvV');
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg || e.target.closest('#fvX')) { dlg.close(); return; }
      var b = e.target.closest('[data-i]'); if (b) { vid.currentTime = TEMAS[+b.dataset.i][1] + 0.05; reproduce(); }
    });
    dlg.addEventListener('keydown', function (e) { e.stopPropagation(); });
    dlg.addEventListener('close', function () { vid.pause(); if (foco && foco.isConnected) foco.focus(); });
    vid.addEventListener('timeupdate', marca); vid.addEventListener('seeked', marca);
    vid.addEventListener('error', function () { dlg.querySelector('#fvE').hidden = false; });
    vid.addEventListener('loadeddata', function () { dlg.querySelector('#fvE').hidden = true; });
  }
  function marca() {
    var t = vid.currentTime + 0.1, k = 0; TEMAS.forEach(function (q, i) { if (t >= q[1]) k = i; });
    dlg.querySelectorAll('[data-i]').forEach(function (b, i) { var on = i === k; if (on === (b.getAttribute('aria-current') === 'true')) return; if (on) { b.setAttribute('aria-current', 'true'); var o = b.closest('ol'); o.scrollTop = b.offsetTop - o.offsetTop - o.clientHeight / 2; } else b.removeAttribute('aria-current'); });
  }
  function reproduce() { var p = vid.play(); if (p && p.catch) p.catch(function () { }); }
  function abrir() { foco = document.activeElement; if (!dlg) arma(); else if (vid.error) vid.load(); if (!dlg.open) dlg.showModal(); if (vid.ended) vid.currentTime = 0; marca(); reproduce(); }
  window.FraccVideo = { abrir: abrir };
})();
