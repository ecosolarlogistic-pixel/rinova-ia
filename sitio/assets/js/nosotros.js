/* RINOVAIA · Nosotros: video comercial (70 s, voz de locutor y subtítulos integrados).
   Todo se sirve desde el propio hosting: assets/video/. No descarga nada hasta que se presiona Reproducir. */
(function(){
  'use strict';
  var VER = '20261210';
  var D = 'assets/video/';
  function vertical(){ return matchMedia('(max-width:640px) and (orientation:portrait)').matches; }
  function src(){ return D + (vertical() ? 'rinovaia-comercial-vertical.mp4' : 'rinovaia-comercial.mp4') + '?v=' + VER; }
  function poster(){ return D + (vertical() ? 'portada-comercial-vertical.jpg' : 'portada-comercial.jpg') + '?v=' + VER; }

  // Sección embebida en la landing
  var box = document.getElementById('nosPlayer');
  if (box){
    var v = box.querySelector('video');
    v.poster = poster();
    box.querySelector('.nos-play').addEventListener('click', function(){
      if (!v.getAttribute('src')) v.src = src();
      box.classList.add('playing'); v.controls = true;
      var p = v.play(); if (p && p.catch) p.catch(function(){});
    });
    v.addEventListener('ended', function(){ box.classList.remove('playing'); v.controls = false; v.currentTime = 0; });
  }

  // Ventana emergente (botón Nosotros)
  var modal, mv, last;
  function build(){
    modal = document.createElement('div');
    modal.className = 'nos-modal'; modal.hidden = true;
    modal.setAttribute('role','dialog'); modal.setAttribute('aria-modal','true'); modal.setAttribute('aria-label','Nosotros: video de RINOVAIA');
    modal.innerHTML = '<div class="box"><div class="bar"><b>NOSOTROS</b><button type="button" data-cerrar>Cerrar ✕</button></div>' +
      '<video controls playsinline preload="none"></video></div>';
    document.body.appendChild(modal);
    mv = modal.querySelector('video');
    modal.querySelector('[data-cerrar]').addEventListener('click', cerrar);
    modal.addEventListener('click', function(e){ if (e.target === modal) cerrar(); });
    mv.addEventListener('ended', cerrar);
    addEventListener('keydown', function(e){ if (e.key === 'Escape' && !modal.hidden) cerrar(); });
  }
  function abrir(e){
    if (e) e.preventDefault();
    if (!modal) build();
    last = document.activeElement;
    if (box){ var bv = box.querySelector('video'); if (!bv.paused) bv.pause(); }
    modal.classList.toggle('vert', vertical());
    var s = src(); if (mv.getAttribute('src') !== s){ mv.src = s; mv.poster = poster(); }
    modal.hidden = false; document.documentElement.classList.add('nos-lock');
    requestAnimationFrame(function(){ modal.classList.add('open'); });
    mv.currentTime = 0;
    var p = mv.play(); if (p && p.catch) p.catch(function(){});
    modal.querySelector('[data-cerrar]').focus();
  }
  function cerrar(){
    if (!modal || modal.hidden) return;
    mv.pause(); modal.classList.remove('open'); modal.hidden = true;
    document.documentElement.classList.remove('nos-lock');
    if (last && last.focus) last.focus();
  }
  document.addEventListener('click', function(e){ var a = e.target.closest('[data-nosotros]'); if (a) abrir(e); });
  window.RinovaiaNosotros = { abrir: abrir, cerrar: cerrar };
})();
