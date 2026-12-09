/* RINOVAIA — Manual de uso en video (botón «Manual de uso» de Mi panel).
   Video por escenas con voz de hombre (Creative Claw · ElevenLabs, voz «Enrique M. Nieto») y subtítulos.
   La voz manda el tiempo: video y voz arrancan juntos; si se separan más de 0.25 s el video se corrige.
   Se abre en una ventana emergente a pantalla completa; Esc o «Cerrar» sale. No descarga nada hasta que se abre.
   Archivos: assets/manual/escena-N.mp4 y portada.jpg. Voz: assets/manual/voz-N.mp3 si existe; si no, la del CDN; si no, la del navegador.
   Al regrabar, sube VERSION para que el navegador no muestre los videos viejos. */
(function () {
  'use strict';
  var btn = document.getElementById('manualBtn');
  if (!btn) return;
  var DIR = 'assets/manual/', VERSION = '1', V = '?v=' + VERSION;
  var S = [
 {
  "titulo": "Bienvenida y Mi panel",
  "texto": "Bienvenido a Rinovaia, la plataforma para diseñar, construir y administrar tus proyectos. Al entrar llegas a Mi panel. Arriba tienes tres accesos rápidos: Abrir mi correo, Crear proyecto y el Asistente. Debajo están los indicadores clave: proyectos activos, obras en curso, etapas atrasadas y el presupuesto en cartera. Toca cualquier tarjeta para ver su detalle.",
  "frases": [
   0,
   6.24,
   8.56,
   11.08,
   14.56,
   16.8,
   22.12
  ],
  "voz": "https://cdn.creativeclaw.co/u/3f27a1a1/audio/588ba471-967a-43b9-af97-251f5f02fab1.mp3"
 },
 {
  "titulo": "Calendario de obras",
  "texto": "Más abajo está el Calendario de obras. Aquí ves cada etapa de tus obras en el tiempo. Cambia la vista entre Día, Semana, Año o Mes. Filtra por obra, por estado o por responsable. Con el botón Nueva obra das de alta una obra con sus etapas, y aparece sola en el calendario.",
  "frases": [
   0,
   2.72,
   5.68,
   9.52,
   12.84
  ],
  "voz": "https://cdn.creativeclaw.co/u/3f27a1a1/audio/d3f34d89-96e0-4e4e-a6bd-ae23e6064e4d.mp3"
 },
 {
  "titulo": "Proyectos y obras",
  "texto": "En el menú de la izquierda, Proyectos muestra toda la cartera con su etapa, cliente y presupuesto. Puedes buscar por nombre o por cliente. En Obras y etapas llevas el programa de cada obra: el avance de cada etapa, sus fechas y su responsable.",
  "frases": [
   0,
   6.44,
   9.08,
   12.32
  ],
  "voz": "https://cdn.creativeclaw.co/u/3f27a1a1/audio/e4bafc94-a896-482f-bb2a-c6d25c04d37a.mp3"
 },
 {
  "titulo": "Prospectos, usuarios y asistentes",
  "texto": "En Prospectos llegan los interesados del formulario del sitio y del chatbot. Cambia su estado a contactado cuando les des seguimiento. En Usuarios das de alta a tu equipo con su rol. Y en Asistentes defines lo que saben los chats de voz y de texto.",
  "frases": [
   0,
   4.6,
   8.08,
   11.24
  ],
  "voz": "https://cdn.creativeclaw.co/u/3f27a1a1/audio/5b1f92c0-8dbd-4aea-ba5c-aa8ab4ea0b0c.mp3"
 },
 {
  "titulo": "Crear un proyecto",
  "texto": "Para empezar un diseño presiona Crear proyecto. Se abre la ficha técnica. Escribe el nombre del proyecto y presiona Siguiente. Revisa la ubicación. En Terreno y programa captura el frente, el fondo y el número de niveles. Si aún no tienes foto de la fachada ni planos, márcalo, y Rinovaia propone la distribución.",
  "frases": [
   0,
   3.44,
   5.2,
   8.8,
   10.4,
   15.28
  ],
  "voz": "https://cdn.creativeclaw.co/u/3f27a1a1/audio/33cb568a-71c5-45fd-a97f-ad7c16891c5a.mp3"
 },
 {
  "titulo": "Primer boceto y resultados",
  "texto": "En Revisión confirma los datos y presiona Generar primer boceto. En segundos tienes el área construida, el presupuesto, la estructura y la instalación eléctrica. Recorre las pestañas: Estructuras, Planos e instalaciones, Presupuesto por partidas, y el Análisis experto con su calificación.",
  "frases": [
   0,
   4.56,
   10.52,
   11.84
  ],
  "voz": "https://cdn.creativeclaw.co/u/3f27a1a1/audio/5a4c7bf9-3b8d-4a5f-8613-e020834d83a7.mp3"
 },
 {
  "titulo": "Fachada, 3D y recorrido",
  "texto": "Con los botones de arriba das vida al proyecto. Mejorar fachada propone estilos y materiales. Render 3D muestra el modelo que puedes girar, de día, al atardecer o de noche. Y Recorrido virtual te deja caminar por dentro, planta por planta.",
  "frases": [
   0,
   3.04,
   6.4,
   11.92
  ],
  "voz": "https://cdn.creativeclaw.co/u/3f27a1a1/audio/0c3a1698-dc48-46c2-a047-df941dc4b45c.mp3"
 },
 {
  "titulo": "Obra, asistente y presentar",
  "texto": "En Obra registras el avance, la bitácora y las incidencias. Rinovaia AI responde tus preguntas con los datos del proyecto. Al terminar, presiona Guardar para llevarlo a tu cartera, y Presentar para mostrarlo a tu cliente. Vuelve a este manual cuando quieras, desde el botón Manual de uso en Mi panel.",
  "frases": [
   0,
   4.16,
   8.4,
   14.36
  ],
  "voz": "https://cdn.creativeclaw.co/u/3f27a1a1/audio/7ca98778-eb6e-4108-b420-42bf5cbf03ee.mp3"
 }
];
  var built = false, el = {}, cur = 0, playing = false, started = false, nextT = null, useTts = false, ttsStart = 0, open = false, token = 0;
  var aud = new Audio(); aud.preload = 'auto';
  function $(id) { return document.getElementById(id); }
  function frases(t) { return t.match(/[^.:;]+[.:;]?/g).map(function (s) { return s.trim(); }).filter(Boolean); }

  function build() {
    if (built) return; built = true;
    var w = document.createElement('div');
    w.className = 'mu-host';
    w.innerHTML = '<div class="mu-player" id="muPlayer" role="dialog" aria-modal="true" aria-label="Manual de uso de RINOVAIA">' +
      '<div class="mu-bar"><b id="muTitle">Manual de uso</b><label class="sr" for="muSel">Tema</label><select id="muSel" class="mu-sel">' +
      S.map(function (s, i) { return '<option value="' + i + '">' + (i + 1) + '. ' + s.titulo + '</option>'; }).join('') +
      '</select><button type="button" class="mu-close" id="muClose" aria-label="Cerrar el manual">✕ Cerrar</button></div>' +
      '<div class="mu-stage" id="muStage"><video id="muVideo" playsinline muted preload="none" poster="' + DIR + 'portada.jpg' + V + '"></video>' +
      '<button type="button" class="mu-big" id="muBig" aria-label="Reproducir">▶</button><div class="mu-cap" id="muCap" aria-live="polite"></div>' +
      '<div class="mu-end" id="muEnd" hidden><b>¡Listo! Ya conoces RINOVAIA.</b><div><button type="button" class="btn btn-gold" id="muAgain">↺ Ver de nuevo</button> <button type="button" class="btn btn-ghost" id="muExit">Cerrar</button></div></div></div>' +
      '<div class="mu-progress"><i id="muBarI"></i></div>' +
      '<div class="mu-ctrl"><button type="button" class="mu-b" id="muPrev" aria-label="Tema anterior">⏮</button><button type="button" class="mu-b mu-play" id="muPlay">▶ Reproducir</button><button type="button" class="mu-b" id="muNext" aria-label="Tema siguiente">⏭</button><span id="muScene"></span></div></div>';
    document.body.appendChild(w);
    ['muPlayer', 'muTitle', 'muSel', 'muVideo', 'muBig', 'muCap', 'muEnd', 'muBarI', 'muPlay', 'muScene', 'muStage'].forEach(function (k) { el[k] = $(k); });
    var vid = el.muVideo;
    $('muClose').addEventListener('click', cerrar); $('muExit').addEventListener('click', cerrar);
    $('muAgain').addEventListener('click', function () { cargar(0, true); });
    el.muPlay.addEventListener('click', function () { playing ? pausar() : reproducir(); });
    el.muBig.addEventListener('click', function () { reproducir(); });
    vid.addEventListener('click', function () { playing ? pausar() : reproducir(); });
    $('muPrev').addEventListener('click', function () { cargar(Math.max(0, cur - 1), true); });
    $('muNext').addEventListener('click', function () { cargar(Math.min(S.length - 1, cur + 1), true); });
    el.muSel.addEventListener('change', function () { cargar(+this.value, true); });
    aud.addEventListener('error', function () {
      if (!aud.src) return;
      if (aud.dataset.alt) { var a = aud.dataset.alt; aud.dataset.alt = ''; aud.src = a; aud.load(); if (playing) { vid.pause(); vid.currentTime = 0; arrancar(token); } }
      else { useTts = true; if (playing) { vid.play().catch(function () {}); hablar(); } }
    });
    aud.addEventListener('timeupdate', function () {
      if (useTts || !aud.duration) return; var t = aud.currentTime; captionAt(t); progreso(t / aud.duration);
      if (playing && !vid.seeking && vid.readyState >= 2 && !aud.paused) { var d = vid.currentTime - t; if (Math.abs(d) > 0.25 && t < (vid.duration || 1e9)) vid.currentTime = t; }
    });
    aud.addEventListener('waiting', function () { if (playing) vid.pause(); });
    aud.addEventListener('playing', function () { if (playing && vid.paused && !vid.ended) { if (Math.abs(vid.currentTime - aud.currentTime) > 0.2) vid.currentTime = aud.currentTime; vid.play().catch(function () {}); } });
    vid.addEventListener('waiting', function () { if (playing && !useTts) aud.pause(); });
    vid.addEventListener('playing', function () { if (playing && !useTts && aud.paused && !aud.ended && aud.readyState >= 2) aud.play().catch(function () {}); });
    aud.addEventListener('ended', fin);
    document.addEventListener('fullscreenchange', onFs); document.addEventListener('webkitfullscreenchange', onFs);
    document.addEventListener('keydown', function (e) {
      if (!open) return;
      if (e.key === 'Escape') cerrar();
      else if (e.key === ' ' && !/INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName)) { e.preventDefault(); playing ? pausar() : reproducir(); }
    });
  }
  function marcar() { el.muSel.value = String(cur); el.muScene.textContent = 'Tema ' + (cur + 1) + ' de ' + S.length; el.muTitle.textContent = 'Manual de uso · ' + S[cur].titulo; }
  function captionAt(t) { var fs = frases(S[cur].texto), st = S[cur].frases, k = 0; while (k + 1 < st.length && t >= st[k + 1] - 0.05) k++; el.muCap.textContent = fs[Math.min(k, fs.length - 1)]; }
  function captionFrac(f) { var fs = frases(S[cur].texto), tot = fs.reduce(function (a, x) { return a + x.length; }, 0), acc = 0, k = 0; for (; k < fs.length; k++) { acc += fs[k].length; if (acc / tot >= f) break; } el.muCap.textContent = fs[Math.min(k, fs.length - 1)]; }
  function progreso(f) { el.muBarI.style.width = ((cur + Math.min(1, f || 0)) / S.length * 100).toFixed(2) + '%'; }
  function setBtn() { el.muPlay.textContent = playing ? '❚❚ Pausa' : (started ? '▶ Continuar' : '▶ Reproducir'); el.muBig.hidden = playing; }
  /* ---- Ventana emergente a pantalla completa ---- */
  function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement; }
  function abrir() {
    if (open) return; open = true; el.muPlayer.classList.add('on'); document.documentElement.classList.add('mu-noscroll');
    try { var r = el.muPlayer.requestFullscreen || el.muPlayer.webkitRequestFullscreen; if (r) { var p = r.call(el.muPlayer, { navigationUI: 'hide' }); if (p && p.then) p.then(function () { try { screen.orientation.lock('landscape').catch(function () {}); } catch (e) { } }).catch(function () {}); } } catch (e) { }
  }
  function cerrar() {
    if (!open) return; open = false; pausar(); el.muPlayer.classList.remove('on'); document.documentElement.classList.remove('mu-noscroll');
    try { screen.orientation.unlock(); } catch (e) { }
    if (fsEl()) { try { var x = (document.exitFullscreen || document.webkitExitFullscreen).call(document); if (x && x.catch) x.catch(function () {}); } catch (e) { } }
    btn.focus();
  }
  function onFs() { if (!fsEl() && open) cerrar(); }
  /* ---- Voz de respaldo del navegador ---- */
  function hablar() {
    if (!('speechSynthesis' in window)) return; speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(S[cur].texto); u.lang = 'es-MX'; u.rate = 1.02;
    var vs = speechSynthesis.getVoices(), v = vs.filter(function (v) { return /^es(-|_)MX/i.test(v.lang); })[0] || vs.filter(function (v) { return /^es/i.test(v.lang); })[0]; if (v) u.voice = v;
    var est = S[cur].texto.length / 14; ttsStart = Date.now(); u.onend = fin; speechSynthesis.speak(u);
    (function tick() { if (!playing || !useTts) return; var f = Math.min(1, (Date.now() - ttsStart) / 1000 / est); captionFrac(f); progreso(f); requestAnimationFrame(tick); })();
  }
  /* ---- Escena: video y voz arrancan juntos ---- */
  function listo(m, ev) { return new Promise(function (r) { if (m.readyState >= 3) return r(); var ok = function () { m.removeEventListener(ev, ok); r(); }; m.addEventListener(ev, ok); setTimeout(ok, 5000); }); }
  function cargar(i, auto) {
    var vid = el.muVideo; clearTimeout(nextT); if ('speechSynthesis' in window) speechSynthesis.cancel();
    cur = i; token++; marcar(); el.muCap.textContent = ''; progreso(0); el.muEnd.hidden = true;
    vid.pause(); aud.pause(); vid.preload = 'auto'; vid.src = DIR + 'escena-' + (i + 1) + '.mp4' + V; vid.load(); useTts = false;
    aud.src = S[i].local ? DIR + 'voz-' + (i + 1) + '.mp3' + V : S[i].voz; aud.dataset.alt = S[i].local ? S[i].voz : ''; aud.load();
    if (auto) { abrir(); reproducir(true); } else { playing = false; setBtn(); }
  }
  function arrancar(tk) {
    var vid = el.muVideo;
    Promise.all([listo(vid, 'canplay'), listo(aud, 'canplaythrough')]).then(function () {
      if (tk !== token || !playing) return;
      try { if (Math.abs(vid.currentTime - (aud.currentTime || 0)) > 0.2) vid.currentTime = aud.currentTime || 0; } catch (e) { }
      vid.play().catch(function () {}); aud.play().catch(function () { if (tk === token) { useTts = true; hablar(); } });
    });
  }
  function fin() {
    progreso(1);
    if (cur < S.length - 1) nextT = setTimeout(function () { cargar(cur + 1, true); }, 600);
    else { playing = false; started = false; setBtn(); el.muVideo.pause(); el.muCap.textContent = ''; el.muEnd.hidden = false; }
  }
  function reproducir(fresh) {
    var vid = el.muVideo; abrir(); playing = true; started = true; el.muEnd.hidden = true; setBtn();
    if (useTts) { vid.play().catch(function () {}); if ('speechSynthesis' in window && speechSynthesis.paused) speechSynthesis.resume(); else hablar(); return; }
    if (fresh === true || aud.currentTime === 0) arrancar(token);
    else { if (Math.abs(vid.currentTime - aud.currentTime) > 0.2) vid.currentTime = aud.currentTime; vid.play().catch(function () {}); aud.play().catch(function () {}); }
  }
  function pausar() { playing = false; setBtn(); el.muVideo.pause(); aud.pause(); if (useTts && 'speechSynthesis' in window) speechSynthesis.pause(); clearTimeout(nextT); }

  btn.addEventListener('click', function () {
    var first = !built; build();
    if (first || el.muEnd.hidden === false) cargar(0, true); else { abrir(); reproducir(); }
  });
  window.RinovaManual = { abrir: function () { btn.click(); }, cerrar: function () { if (built) cerrar(); } };
})();
