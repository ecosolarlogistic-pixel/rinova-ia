/* RINOVAIA — portal › Dirección › Aplicación fuera de línea: instalar en cada dispositivo, activar la copia sin internet
   y ver el estado de la sincronización. El motor está en local.js; la instalación, en pwa.js. */
(function () {
  'use strict';
  var L = window.RinovaLocal, box = document.getElementById('fueraBox');
  if (!L || !box) return;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s) { return box.querySelector(s); }
  var P = { platform: 'pc', browser: 'otro', installed: false }, dev = null, ocupado = false;
  var DEV = {
    android: ['Tablet Android', ['Abre <b>www.rinovaia.com/interno.html</b> en <b>Chrome</b> de la tablet o el celular y entra con tu cuenta.', 'Abre <b>Dirección → Aplicación fuera de línea</b> y toca <b>Instalar aplicación</b>. Si no aparece el aviso: menú <b>⋮ → Instalar app</b>.', 'Abre RINOVAIA desde su ícono y activa el trabajo sin internet en el paso 2.']],
    pc: ['PC', ['Abre <b>www.rinovaia.com/interno.html</b> en <b>Chrome</b> o <b>Edge</b> y entra con tu cuenta.', 'Abre <b>Dirección → Aplicación fuera de línea</b> y pulsa <b>Instalar aplicación</b>, o el ícono de instalar a la derecha de la barra de direcciones.', 'Queda en el menú Inicio, en su propia ventana. Activa el trabajo sin internet en el paso 2.']],
    mac: ['Mac', ['Con <b>Safari</b> (macOS Sonoma o posterior): <b>Archivo → Agregar al Dock</b>. Con <b>Chrome</b> o <b>Edge</b>: pulsa <b>Instalar aplicación</b>.', 'Abre RINOVAIA desde el Dock o Launchpad y entra con tu cuenta.', 'Dentro de esa aplicación, activa el trabajo sin internet en el paso 2.']],
    ios: ['iPhone y iPad', ['Abre <b>www.rinovaia.com/interno.html</b> en <b>Safari</b>.', 'Toca <b>Compartir → Agregar a inicio</b>, deja activado <b>Abrir como app web</b> y toca <b>Agregar</b>.', 'Abre RINOVAIA <b>desde el ícono nuevo</b>, entra con tu cuenta y activa el trabajo sin internet en el paso 2. Lo que actives en Safari no pasa a la aplicación.']]
  };
  function mio() { return P.platform === 'iphone' || P.platform === 'ipad' ? 'ios' : P.platform === 'android' ? 'android' : P.platform === 'mac' ? 'mac' : 'pc'; }
  function aparte() { return !P.installed && (mio() === 'ios' || (mio() === 'mac' && P.browser === 'safari')); }
  function cuantos(n, s) { return n + ' ' + s + (n === 1 ? '' : 's'); }
  function hora(s) { return s ? new Date(s).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'; }

  function instalar() {
    return '<div class="card"><h3><span class="n">1</span>Instala la aplicación</h3>' + (P.installed ? '<p>Ya estás usando la aplicación instalada en este dispositivo.</p>' : '<p>Elige dónde la vas a instalar. Repite los pasos en cada dispositivo.</p>') +
      '<div class="fl-dev" role="tablist" aria-label="Dispositivo">' + Object.keys(DEV).map(function (k) { return '<button type="button" role="tab" data-dev="' + k + '" aria-selected="' + (k === dev) + '">' + DEV[k][0] + '</button>'; }).join('') + '</div>' +
      '<ol>' + DEV[dev][1].map(function (s) { return '<li><span>' + s + '</span></li>'; }).join('') + '</ol>' +
      '<div class="fl-acts">' + (dev === mio() && !P.installed ? '<button type="button" class="btn btn-gold" data-pwa-install>Instalar aplicación</button>' : '') + '<button type="button" class="btn btn-ghost" data-fl="liga">Copiar liga para otro dispositivo</button></div></div>';
  }
  function trabajo(e) {
    var h = '<div class="card" id="flDos"><h3><span class="n">2</span>Trabaja sin internet</h3>';
    if (e.activado && e.abierto) return h + '<p>Activado en este dispositivo para ' + esc(e.correo) + '. Sin internet entras con tu mismo correo y contraseña.</p>' +
      '<dl class="fl-dl"><dt>Conexión</dt><dd>' + (e.sinSesion ? 'Vuelve a iniciar sesión para sincronizar' : e.enLinea ? 'En línea' : 'Sin internet') + '</dd><dt>Datos descargados</dt><dd>' + hora(e.descargado) + '</dd>' +
      (e.cuenta ? '<dt>En este dispositivo</dt><dd>' + cuantos(e.cuenta.proyectos, 'proyecto') + ', ' + cuantos(e.cuenta.obras, 'obra') + ', ' + cuantos(e.cuenta.conceptos, 'concepto') + ' y ' + cuantos(e.cuenta.presupuestos, 'presupuesto') + '</dd>' : '') +
      '<dt>Cambios por subir</dt><dd>' + (e.pendientes || 'Ninguno') + '</dd></dl><div id="flProg"></div><p class="fl-err" id="flErr" role="alert"></p>' +
      '<div class="fl-acts"><button type="button" class="btn btn-gold" data-fl="sync">Sincronizar ahora</button><button type="button" class="btn btn-ghost" data-fl="baja">Actualizar copia</button><button type="button" class="btn btn-text" data-fl="quita"' + (e.pendientes ? ' disabled title="Primero sube los cambios pendientes"' : '') + '>Desactivar en este dispositivo</button></div></div>';
    if (e.activado) return h + '<p>Este dispositivo tiene una copia cerrada de ' + esc(e.correo) + (e.pendientes ? ' con <b>' + e.pendientes + ' cambios sin subir</b>' : '') + '. Se abre con la contraseña con la que se activó; si la cambiaste, escribe la anterior.</p>' +
      '<form class="fl-form" data-form="abre"><div class="field"><label for="flPw">Contraseña con la que se activó</label><input class="input" id="flPw" type="password" autocomplete="off" required></div><div class="field"><label for="flPw2">Contraseña actual (si la cambiaste)</label><input class="input" id="flPw2" type="password" autocomplete="current-password"></div><p class="fl-err" id="flErr" role="alert"></p><div class="fl-acts" style="margin:0"><button class="btn btn-gold" type="submit">Abrir copia</button><button type="button" class="btn btn-text" data-fl="borra">Borrar copia</button></div></form></div>';
    return h + '<p>Descarga la aplicación completa con tus proyectos, obras, catálogo y presupuestos. La información queda cifrada en el dispositivo y se abre con tu contraseña.</p>' +
      (aparte() ? '<p class="fl-av">Primero instala la aplicación y ábrela desde su ícono: lo que actives aquí, en Safari, no pasa a la aplicación instalada.</p>' : '') +
      '<form class="fl-form" data-form="activa"><div class="field"><label for="flPw">Confirma tu contraseña</label><input class="input" id="flPw" type="password" autocomplete="current-password" required></div><div id="flProg"></div><p class="fl-err" id="flErr" role="alert"></p><div><button class="btn btn-gold" type="submit">Activar sin internet</button></div></form></div>';
  }
  function alcance() {
    return '<div class="card todo"><h3>Qué puedes hacer sin internet</h3><div class="fl" style="gap:12px 28px"><div><p style="margin-bottom:8px"><b>Funciona igual</b></p><ul><li>Crear, abrir y guardar proyectos, bocetos y fraccionamientos.</li><li>Planos, fachadas, render 3D, recorridos y exportar PDF, CAD, SVG y Excel.</li><li>Obras, etapas y calendario; prospectos ya descargados.</li><li>Catálogo, insumos y presupuestos por obra.</li></ul></div>' +
      '<div><p style="margin-bottom:8px"><b>Necesita internet</b></p><ul><li>RINOVAIA AI, los asistentes y la lectura de planos con IA.</li><li>Mapas y búsqueda de direcciones, correo y WhatsApp.</li><li>Crear o editar usuarios y cambiar contraseñas.</li><li>Videos de capacitación y manual de uso.</li></ul></div></div></div>';
  }
  function lista(p) {
    var f = function (o, x) { return '<tr><td><b>' + esc(o.titulo || o.que) + '</b><small>' + esc(o.accion + ' · ' + o.que) + '</small></td><td>' + hora(o.ts) + '</td><td>' + (x ? '<span style="color:var(--bad)">' + esc(o.error) + '</span>' : 'Por subir') + '</td><td class="rowacts">' + (x ? '<button type="button" class="btn btn-ghost btn-sm" data-re="' + o.id + '">Reintentar</button> <button type="button" class="btn btn-text btn-sm" data-des="' + o.id + '">Descartar</button>' : '') + '</td></tr>'; };
    if (!p.cola.length && !p.fallas.length) return '';
    return '<div class="card todo tscroll"><h3>Cambios hechos en este dispositivo</h3>' + (p.fallas.length ? '<p>El servidor no aceptó ' + (p.fallas.length === 1 ? 'un cambio' : p.fallas.length + ' cambios') + '. Revísalos: puedes reintentar o descartar.</p>' : '') + '<table class="tbl"><tbody>' + p.fallas.map(function (o) { return f(o, 1); }).join('') + p.cola.map(function (o) { return f(o); }).join('') + '</tbody></table></div>';
  }
  function pinta() {
    if (ocupado) return;
    var foco = document.activeElement; if (foco && foco.tagName === 'INPUT' && box.contains(foco)) return; // no borrar lo que se está escribiendo
    P = window.RinovaPWA || P; dev = dev || mio();
    return L.listo().then(function (e) { return (e.abierto && e.activado ? L.pendientes() : Promise.resolve({ cola: [], fallas: [] })).then(function (p) { if (!ocupado) box.innerHTML = '<div class="fl">' + instalar() + trabajo(e) + lista(p) + alcance() + '</div>'; }); }).catch(function (e) { box.innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; });
  }
  function error(m) { var x = $('#flErr'); if (x) x.textContent = m || ''; }
  function avance(t, p) { var x = $('#flProg'); if (x) x.innerHTML = '<div class="fl-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(p * 100) + '"><i style="width:' + Math.round(p * 100) + '%"></i></div><small class="meta">' + esc(t) + ' · ' + Math.round(p * 100) + ' %</small>'; }
  function corre(fn) {
    if (ocupado) return; ocupado = true; error('');
    var bs = Array.prototype.slice.call(box.querySelectorAll('#flDos button')); bs.forEach(function (b) { b.disabled = true; });
    if (document.activeElement) document.activeElement.blur();
    return fn().then(function () { ocupado = false; return pinta(); }, function (e) { ocupado = false; bs.forEach(function (b) { b.disabled = false; }); var g = $('#flProg'); if (g) g.innerHTML = ''; error(e.message); });
  }
  box.addEventListener('submit', function (e) {
    e.preventDefault(); var pw = $('#flPw').value; if (!pw) return error('Escribe tu contraseña.');
    if (e.target.dataset.form === 'activa') corre(function () { return L.activa(pw, avance); });
    else { var pw2 = $('#flPw2').value; corre(function () { return L.recupera(pw, pw2); }); }
  });
  box.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.dev) { dev = b.dataset.dev; return pinta(); }
    if (b.dataset.re) return corre(function () { return L.resuelve(b.dataset.re, true); });
    if (b.dataset.des) return confirm('¿Descartar este cambio? No se subirá al servidor.') && corre(function () { return L.resuelve(b.dataset.des, false); });
    var k = b.dataset.fl;
    if (k === 'liga') { var u = 'https://www.rinovaia.com/interno.html#fuera'; if (!navigator.clipboard) { window.prompt('Copia esta liga', u); return; } navigator.clipboard.writeText(u).then(function () { b.textContent = 'Liga copiada'; }, function () { window.prompt('Copia esta liga', u); }); }
    if (k === 'sync') corre(function () { return L.sincroniza().then(function (e) { if (!e.enLinea) throw new Error('Todavía no hay internet. Tus cambios siguen guardados aquí.'); }); });
    if (k === 'baja') corre(function () { return L.actualiza(avance); });
    if (k === 'quita' && confirm('¿Borrar la copia de este dispositivo? Tus proyectos siguen en tu cuenta.')) corre(function () { return L.desactiva(); });
    if (k === 'borra' && confirm('¿Borrar la copia cerrada? Si tiene cambios sin subir, se pierden y no se pueden recuperar.')) corre(function () { return L.desactiva(true); });
  });
  document.addEventListener('rinova:pwa', pinta);
  document.addEventListener('rinova:local', pinta);
  pinta();
})();
