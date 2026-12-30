/* RINOVAIA — portal › Dirección › Videos comerciales: los comerciales listos para redes, en tres formatos, con su texto
   para cada red. Aquí se ven, se descargan, se comparten y se copia el texto. Se producen con docs/videos-redes. */
(function () {
  'use strict';
  var box = document.getElementById('vcBox');
  if (!box) return;
  var DIR = 'assets/comerciales/', VER = '?v=1';
  var FORMATOS = [
    { id: 'vertical', n: 'Vertical', m: '9:16', w: 1080, h: 1920, uso: 'TikTok, Reels, Shorts, Historias y estados de WhatsApp' },
    { id: 'muro', n: 'Muro', m: '4:5', w: 1080, h: 1350, uso: 'Publicaciones de Instagram, Facebook y LinkedIn' },
    { id: 'horizontal', n: 'Horizontal', m: '16:9', w: 1920, h: 1080, uso: 'YouTube, X, sitio web y presentaciones' }];
  // f = formato que mejor le queda a cada red
  var REDES = [
    { id: 'instagram', n: 'Instagram', f: 'vertical', u: 'https://www.instagram.com/' },
    { id: 'tiktok', n: 'TikTok', f: 'vertical', u: 'https://www.tiktok.com/upload' },
    { id: 'facebook', n: 'Facebook', f: 'muro', u: 'https://www.facebook.com/' },
    { id: 'youtube', n: 'YouTube', f: 'vertical', u: 'https://studio.youtube.com/' },
    { id: 'linkedin', n: 'LinkedIn', f: 'muro', u: 'https://www.linkedin.com/feed/' },
    { id: 'x', n: 'X', f: 'horizontal', u: 'https://x.com/compose/post' },
    { id: 'whatsapp', n: 'WhatsApp', f: 'vertical', u: 'https://web.whatsapp.com/' }];
  var VIDEOS = [
    { id: 'plataforma', n: 'La plataforma', d: '36 s', t: 'Una casa que todavía no existe, y ya se puede caminar por dentro. Presenta planos, fachada, render, recorrido, energía solar y presupuesto.',
      txt: {
        instagram: 'Esta casa todavía no existe… y ya puedes caminar por dentro. 🏠✨\n\nPlanos, fachada, render 3D, recorrido virtual, energía solar y presupuesto en una sola plataforma.\n\n¿Qué construirías tú? Te leemos en los comentarios 👇\n🔗 rinovaia.com\n\n#arquitectura #casas #render3d #diseñodecasas #construccion #arquitectos #casamoderna #rinovaia',
        tiktok: 'Esta casa NO existe y ya la estás recorriendo 🤯 ¿Qué construirías tú? #arquitectura #casas #render3d #construccion #casamoderna #rinovaia',
        facebook: 'Esta casa todavía no existe, y ya puedes caminar por dentro. 🏠\n\nCon RINOVAIA diseñas planos, fachada, render 3D, recorrido virtual, energía solar y presupuesto en un solo lugar. Cambias una medida y el proyecto se actualiza.\n\n¿Qué construirías tú? Cuéntanos en los comentarios.\n👉 https://www.rinovaia.com',
        youtube: 'Esta casa todavía no existe, y ya puedes caminar por dentro\n\nPlanos, fachada, render 3D, recorrido virtual, energía solar y presupuesto en una sola plataforma.\nEmpieza tu proyecto: https://www.rinovaia.com\n\n#Shorts #arquitectura #render3d #casas',
        linkedin: 'Imagina enseñarle su casa a tu cliente antes de poner el primer ladrillo.\n\nRINOVAIA reúne planos, fachada, render 3D, recorrido virtual, energía solar y presupuesto en una sola plataforma. Si cambia una medida, el proyecto se actualiza.\n\n¿Cómo presentas hoy tus proyectos?\nhttps://www.rinovaia.com\n\n#arquitectura #construccion #ingenieria #diseño',
        x: 'Esta casa todavía no existe. Y ya puedes caminar por dentro. 🏠\n\nPlanos, render 3D, recorrido y presupuesto en una sola plataforma.\n\n¿Qué construirías tú?\nhttps://www.rinovaia.com',
        whatsapp: 'Mira esto: esta casa todavía no existe y ya puedes caminar por dentro 🏠\n\nSe hizo con RINOVAIA: planos, fachada, render 3D, recorrido y presupuesto en un solo lugar.\n👉 https://www.rinovaia.com' } },
    { id: 'crear-boceto', n: 'Crear boceto', d: '43 s', t: 'De una línea a una casa completa. Muros con medidas, puertas, muebles, otro nivel, y el dibujo se levanta en 3D.',
      txt: {
        instagram: 'Esto era una simple línea… y terminó siendo una casa en 3D. ✏️➡️🏠\n\nDibujas los muros con medidas reales, pones puertas, ventanas y muebles, y tu boceto se levanta solo.\n\nMándale este video a quien siempre dice “algún día voy a hacer mi casa” 😉\n🔗 rinovaia.com\n\n#planosdecasas #casas #arquitectura #diseñodecasas #micasa #render3d #boceto #rinovaia',
        tiktok: 'De una línea a una casa en 3D ✏️🏠 Mándaselo a quien siempre dice “algún día voy a hacer mi casa” #planosdecasas #casas #arquitectura #micasa #render3d #rinovaia',
        facebook: 'Esto era una simple línea. Luego, un cuarto. Luego, ¡una casa completa! ✏️🏠\n\nEn RINOVAIA dibujas tu casa con medidas reales y la ves en 3D: la giras, le quitas el techo y caminas por dentro. También sale a escala, en PDF o para AutoCAD.\n\nEtiqueta a quien siempre dice “algún día voy a hacer mi casa”.\n👉 https://www.rinovaia.com',
        youtube: 'De una línea a una casa en 3D\n\nDibuja muros con medidas reales, pon puertas, ventanas y muebles, y mira tu boceto levantarse en 3D. Sale a escala, en PDF o para AutoCAD.\nDibuja la tuya: https://www.rinovaia.com\n\n#Shorts #planosdecasas #arquitectura #render3d',
        linkedin: 'Del primer trazo al modelo 3D, sin cambiar de programa.\n\nCon Crear boceto, de RINOVAIA, se dibuja la planta con medidas reales, se agregan niveles y el proyecto se levanta en 3D. Las láminas salen a escala, en PDF o para AutoCAD.\n\nhttps://www.rinovaia.com\n\n#arquitectura #construccion #planos #diseño',
        x: 'Esto era una simple línea. Luego, un cuarto. Luego, una casa completa en 3D. ✏️🏠\n\nSi puedes imaginar tu casa, ya puedes dibujarla.\nhttps://www.rinovaia.com',
        whatsapp: 'Me acordé de ti con este video 😄 Dibujas tu casa con medidas reales y se levanta en 3D.\n👉 https://www.rinovaia.com' } },
    { id: 'crear-fraccionamiento', n: 'Crear fraccionamiento', d: '40 s', t: 'De un terreno vacío a un fraccionamiento con calles, lotes numerados y casas. De día, de noche, desde el aire y desde la calle.',
      txt: {
        instagram: 'Aquí no hay nada… ahora mira esto. 🌾➡️🏘️\n\nCalles, lotes numerados y casas sobre tu terreno. Lo ves desde el aire, recorres sus calles y te entrega el cuadro de áreas y las láminas a escala.\n\n¿Tienes un terreno? ¿Qué harías con él? 👇\n🔗 rinovaia.com\n\n#terrenos #fraccionamiento #bienesraices #inmobiliaria #desarrolloinmobiliario #urbanismo #arquitectura #rinovaia',
        tiktok: 'De terreno vacío a fraccionamiento completo 🌾🏘️ ¿Tienes un terreno? ¿Qué harías con él? #terrenos #bienesraices #fraccionamiento #inmobiliaria #construccion #rinovaia',
        facebook: 'Aquí no hay nada. Ahora, mira esto. 🌾🏘️\n\nEn RINOVAIA trazas las calles, los lotes se numeran solos y las casas se levantan en 3D sobre tu terreno. También te entrega el cuadro de áreas, las láminas a escala y el archivo para AutoCAD.\n\n¿Tienes un terreno? Cuéntanos qué harías con él.\n👉 https://www.rinovaia.com',
        youtube: 'De terreno vacío a fraccionamiento completo en 3D\n\nCalles, lotes numerados, áreas verdes y casas sobre tu terreno, con cuadro de áreas, láminas a escala y archivo para AutoCAD.\nTraza el tuyo: https://www.rinovaia.com\n\n#Shorts #terrenos #bienesraices #fraccionamiento',
        linkedin: 'Así se ve un fraccionamiento antes de mover una sola piedra.\n\nCrear fraccionamiento, de RINOVAIA, traza calles y lotes sobre el terreno, los numera y levanta el conjunto en 3D. Entrega cuadro de áreas, láminas a escala y archivo para AutoCAD.\n\n¿Qué terreno te gustaría ver así?\nhttps://www.rinovaia.com\n\n#desarrolloinmobiliario #bienesraices #urbanismo #construccion',
        x: 'Aquí no hay nada. Ahora, mira esto. 🌾🏘️\n\nCalles, lotes numerados y casas en 3D sobre tu terreno.\n\n¿Tienes un terreno? ¿Qué harías con él?\nhttps://www.rinovaia.com',
        whatsapp: 'Así se ve un fraccionamiento antes de mover una sola piedra 🏘️ Calles, lotes y casas en 3D sobre tu terreno.\n👉 https://www.rinovaia.com' } }];

  var S = { v: VIDEOS[0], f: FORMATOS[0], r: REDES[0] }, editado = {}, listo = null, armado = false;
  function $(s) { return box.querySelector(s); }
  function de(L, id) { return L.filter(function (x) { return x.id === id; })[0]; }
  function ruta(v, f, ext) { return DIR + v.id + '-' + f.id + '.' + ext + VER; }
  function nombre() { return 'RINOVAIA-' + S.v.id + '-' + S.f.id + '.mp4'; }
  function clave() { return S.v.id + '/' + S.r.id; }
  function aviso(t, mal) { var a = $('#vcMsg'); a.textContent = t; a.classList.toggle('mal', !!mal); }
  function ops(L, k, cual) { return L.map(function (x) { return '<button type="button" data-vc="' + k + '" data-id="' + x.id + '" aria-pressed="' + (x === cual) + '">' + x.n + (x.m ? ' <small>' + x.m + '</small>' : '') + '</button>'; }).join(''); }

  function arma() {
    armado = true;
    box.innerHTML = '<div class="vc-lista" role="group" aria-label="Elige el video">' + VIDEOS.map(function (v) {
      return '<button type="button" class="vc-tj" data-vc="video" data-id="' + v.id + '"><img src="' + ruta(v, FORMATOS[2], 'jpg') + '" alt="" width="480" height="270" loading="lazy"><span class="vc-dur">' + v.d + '</span><b>' + v.n + '</b><span>' + v.t + '</span></button>'; }).join('') + '</div>' +
      '<div class="vc"><div class="card vc-ver"><div class="vc-seg" id="vcFor" role="group" aria-label="Formato"></div><div class="vc-marco"><video id="vcVid" controls playsinline preload="none"></video></div><p class="hint" id="vcUso"></p></div>' +
      '<div class="card vc-pub"><h3 id="vcTit"></h3><p class="hint">Elige la red: te propongo el formato que mejor le queda y su texto, que puedes cambiar antes de copiarlo.</p><div class="vc-redes" id="vcRed" role="group" aria-label="Red social"></div>' +
      '<label class="vc-et" for="vcTxt">Texto para publicar</label><textarea class="input" id="vcTxt" rows="11"></textarea>' +
      '<div class="vc-acts"><a class="btn btn-gold" id="vcBaja">Descargar video</a><button type="button" class="btn btn-ink" data-vc="copia">Copiar texto</button><button type="button" class="btn btn-ghost" data-vc="comparte" id="vcCom">Compartir</button><a class="btn btn-ghost" id="vcAbre" target="_blank" rel="noopener noreferrer"></a></div>' +
      '<p class="vc-msg" id="vcMsg" role="status" aria-live="polite"></p></div></div>';
    $('#vcVid').addEventListener('error', function () { aviso(navigator.onLine === false ? 'Sin internet no se puede ver el video. Conéctate e inténtalo de nuevo.' : 'No se pudo cargar el video. Inténtalo de nuevo.', true); });
    $('#vcTxt').addEventListener('input', function () { editado[clave()] = this.value; });
    pinta(true);
  }
  function pinta(cambia) {
    [].forEach.call(box.querySelectorAll('.vc-tj'), function (b) { b.setAttribute('aria-pressed', b.dataset.id === S.v.id); });
    $('#vcFor').innerHTML = ops(FORMATOS, 'formato', S.f); $('#vcRed').innerHTML = ops(REDES, 'red', S.r);
    $('#vcTit').textContent = 'Publicar «' + S.v.n + '»'; $('#vcUso').textContent = S.f.w + ' × ' + S.f.h + ' · ' + S.f.uso;
    $('#vcTxt').value = clave() in editado ? editado[clave()] : S.v.txt[S.r.id];
    $('#vcBaja').href = ruta(S.v, S.f, 'mp4'); $('#vcBaja').setAttribute('download', nombre());
    $('#vcAbre').href = S.r.u; $('#vcAbre').textContent = 'Abrir ' + S.r.n;
    if (cambia) {
      var v = $('#vcVid'); v.pause(); v.poster = ruta(S.v, S.f, 'jpg'); v.src = ruta(S.v, S.f, 'mp4'); v.setAttribute('aria-label', S.v.n + ', formato ' + S.f.n.toLowerCase());
      v.parentNode.dataset.f = S.f.id; listo = null; $('#vcCom').textContent = 'Compartir';
    }
  }
  function copia(t, bien) {
    function viejo() { var a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* sin permiso */ } a.remove(); aviso(ok ? bien : 'No se pudo copiar. Selecciona el texto y cópialo a mano.', !ok); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { aviso(bien); }, viejo); else viejo();
  }
  // El video se manda como archivo. El celular exige que compartir salga de un toque reciente: si la descarga tardó, se pide un segundo toque.
  function comparte() {
    var b = $('#vcCom'), url = new URL(ruta(S.v, S.f, 'mp4'), location.href).href, txt = $('#vcTxt').value;
    function manda(a) {
      return navigator.share({ files: [a], text: txt }).then(function () { aviso('Listo. Elige la red y pega el texto si la aplicación no lo tomó.'); }, function (e) {
        if (e && e.name === 'AbortError') return;
        if (e && e.name === 'NotAllowedError') { b.textContent = 'Compartir ahora'; aviso('El video ya está listo. Toca «Compartir ahora».'); return; }
        copia(url, 'Este dispositivo no puede compartir el archivo. Copié la liga del video.');
      });
    }
    var prueba = null; try { prueba = new File([''], 'a.mp4', { type: 'video/mp4' }); } catch (e) { /* navegador viejo */ }
    if (!prueba || !navigator.share || !navigator.canShare || !navigator.canShare({ files: [prueba] })) { copia(url, 'Copié la liga del video. Para subirlo a una red, usa «Descargar video».'); return; }
    if (listo) { manda(listo); return; }
    var va = ruta(S.v, S.f, 'mp4'), nom = nombre(); b.disabled = true; aviso('Preparando el video…');
    fetch(va).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(function (x) {
      b.disabled = false; if (va !== ruta(S.v, S.f, 'mp4')) { aviso(''); return; }
      listo = new File([x], nom, { type: 'video/mp4' }); return manda(listo);
    }).catch(function () { b.disabled = false; aviso('No se pudo preparar el video. Revisa tu conexión.', true); });
  }
  box.addEventListener('click', function (e) {
    var b = e.target.closest('[data-vc]'); if (!b) return; var k = b.dataset.vc, foco = b.closest('#vcFor') ? '#vcFor' : b.closest('#vcRed') ? '#vcRed' : '';
    if (k === 'copia') { copia($('#vcTxt').value, 'Texto copiado. Pégalo en ' + S.r.n + '.'); return; }
    if (k === 'comparte') { comparte(); return; }
    aviso('');
    var antes = S.v.id + S.f.id;
    if (k === 'video') S.v = de(VIDEOS, b.dataset.id);
    if (k === 'formato') S.f = de(FORMATOS, b.dataset.id);
    if (k === 'red') { S.r = de(REDES, b.dataset.id); S.f = de(FORMATOS, S.r.f); }
    pinta(antes !== S.v.id + S.f.id);
    if (foco) $(foco + ' [aria-pressed="true"]').focus({ preventScroll: true });
    if (k === 'video' && matchMedia('(max-width:900px)').matches) $('.vc').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  window.RinovaVideos = { abre: function () { if (!armado) arma(); }, cierra: function () { var v = $('#vcVid'); if (v) v.pause(); } };
  // Con la liga directa (#videos) el portal abre el apartado antes de que cargue este archivo
  if (box.closest('.sec').classList.contains('on')) arma();
})();
