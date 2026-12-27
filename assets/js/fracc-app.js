/* RINOVAIA — Conecta Fraccionamientos con el proyecto del Estudio.
   «Crear fraccionamiento» está junto al título del proyecto, en el menú lateral y en el Portal interno (app.html#fraccionamiento).
   El trazo se guarda en p.fracc, en su propio proyecto. Las casas viajan en los dos sentidos: «Enviar a fraccionamiento» lleva la casa
   abierta como modelo, y «Diseñar casa» abre un proyecto con las medidas del lote. Los módulos del editor se descargan al usarlos. */
(function () {
  'use strict';
  var E = window.RinovaEstudio, PL = window.RinovaPlanos, MF = window.RinovaMultiformato, yo = document.currentScript; if (!E || !E.modelo || !PL) return;
  var VER = (yo && yo.src.match(/\?v=\d+/) || [''])[0], Q = new URLSearchParams(location.search), casaPend = /^[0-9a-f-]{36}$/i.test(Q.get('casa') || '') ? Q.get('casa') : null, carga = null, n = 0;
  function $(s) { return document.querySelector(s); }
  function db() { return window.RinovaSesion && window.RinovaSesion.db; }
  function fr() { return E.project().fracc; }
  function script(src) { return new Promise(function (ok, ko) { var s = document.createElement('script'); s.src = 'assets/js/' + src + VER; s.onload = ok; s.onerror = function () { s.remove(); ko(new Error('No se pudo cargar la herramienta de fraccionamientos. Revisa tu conexión.')); }; document.head.appendChild(s); }); }
  function cargar() {
    if (carga) return carga; carga = ['vendor/clipper.js', 'fracc-motor.js', 'fracc-plano.js', 'fracc-3d.js', 'fracc-video.js', 'fracc.js'].reduce(function (p, f) { return p.then(function () { return script(f); }); }, Promise.resolve());
    carga.catch(function () { carga = null; }); return carga;
  }

  /* ---------- Casa del Estudio como modelo ---------- */
  function modeloDe(id, nombre, d) {
    var M = E.modelo(d), p = M.p, r = M.r, b = [1e9, 1e9, -1e9, -1e9], L = (M.niveles || []).map(function (l) { return l.cells.filter(function (c) { return c.w > 0.05 && c.h > 0.05; }); });
    L.forEach(function (l) { l.forEach(function (c) { if (c.k === 'ext') return; b = [Math.min(b[0], c.x), Math.min(b[1], c.y), Math.max(b[2], c.x + c.w), Math.max(b[3], c.y + c.h)]; }); }); if (b[2] < b[0]) b = [0, 0, r.W, r.D];
    var q = function (v) { return Math.round(v * 100) / 100; };
    return { n: String(nombre || p.name || 'Casa').slice(0, 40), pid: id, w: q(b[2] - b[0]), d: q(b[3] - b[1]), niv: L.length || p.floors || 1, rec: p.beds || 0, ban: p.baths || 0, est: p.parking || 0, m2: Math.round(r.area), fv: Math.min(60, r.energy && r.energy.panels || 0),
      niveles: L.map(function (l) { return l.filter(function (c) { return c.k !== 'ext'; }).map(function (c) { return [q(c.x - b[0]), q(c.y - b[1]), q(c.w), q(c.h), c.k || 'soc']; }); }) };
  }
  function casa(id) {
    return db().from('projects').select('id,name,data').eq('id', id).maybeSingle().then(function (r) {
      if (r.error || !r.data) throw new Error('No encontré esa casa o no tienes acceso.'); if ((r.data.data || {}).fracc) throw new Error('Ese proyecto es un fraccionamiento, no una casa.'); return modeloDe(id, r.data.name, r.data.data || {});
    });
  }
  function filas() {
    if (!db()) return Promise.reject(new Error('sesión')); return db().from('projects').select('id,code,name,front:data->front,depth:data->depth,listo:data->ficha->ok,fr:data->fracc->v,updated_at').order('updated_at', { ascending: false }).limit(100).then(function (r) { if (r.error) throw r.error; return (r.data || []).map(function (p) { var d = p.data || {}; return { id: p.id, code: p.code, name: p.name, front: p.front || d.front, depth: p.depth || d.depth, listo: p.listo || d.ficha && d.ficha.ok, fr: p.fr || d.fracc && 1 }; }); });
  }
  function casas() { return filas().then(function (L) { return L.filter(function (p) { return !p.fr; }).map(function (p) { return { id: p.id, name: p.name, code: p.code, medidas: p.front && p.depth ? p.front + ' × ' + p.depth + ' m' : '' }; }); }); }

  /* ---------- Editor ---------- */
  function guardar(doc, cuenta) {
    var p = E.project(), F = window.FraccMotor; if (F.vacio(doc) && !doc.fondo && !doc.modelos.length) { delete p.fracc; if (cuenta) return true; } else p.fracc = doc; if (p.fracc && /^proyecto nuevo$/i.test(p.name || '')) E.apply({ name: 'Fraccionamiento nuevo' });
    E.guardar(); document.dispatchEvent(new CustomEvent('rinova:dirty')); banda(); return cuenta && window.RinovaNube ? window.RinovaNube.save() : true;
  }
  function disenar(t) {
    window.RinovaNube.save().then(function (ok) {
      var c = window.RinovaNube.current(); if (!ok || !c) { E.toast('Primero guarda el fraccionamiento en tu cuenta.'); return; }
      location.href = 'app.html?lote=' + t.f + 'x' + t.d + '&para=' + c.id + '&tipo=' + encodeURIComponent(t.n) + '&de=' + encodeURIComponent(E.project().name || '') + '#nuevo';
    });
  }
  function abrir(o) {
    var f = $('#dlgFicha'); if (f && f.open) f.close(); E.toast('Abriendo el trazo del fraccionamiento…');
    return cargar().then(function () {
      var tr = casaPend; casaPend = null; var nom = E.project().name || ''; window.Fraccionamientos.abrir({
        doc: fr(), titulo: /^proyecto nuevo$/i.test(nom) ? 'Fraccionamiento nuevo' : nom, ver: VER, traer: tr, casas: casas, casa: casa, disenar: disenar, alGuardar: guardar, alNombre: function (v) { E.apply({ name: v }); }, aDxf: MF ? function (svg) { return MF.svgToDxf(svg).bytes; } : null
      });
    }).catch(function (e) { E.toast(e.message); });
  }
  // En un proyecto de casa ya capturado se empieza un fraccionamiento aparte, para no mezclar los dos
  function entrar() {
    var p = E.project(), c = window.RinovaNube && window.RinovaNube.current(); if (p.fracc || !E.fichaOk() && !c && !(p.boceto && p.boceto.ents && p.boceto.ents.length)) { abrir(); return; }
    window.RinovaNube.leave('app.html?n=' + Date.now() % 1e7 + '#fraccionamiento');
  }

  /* ---------- Enviar la casa abierta ---------- */
  var env = null;
  function enviar() {
    if (!E.fichaOk()) { E.toast('Completa los datos de la casa antes de enviarla.'); return; } var N = window.RinovaNube; if (!N) return;
    N.save().then(function (ok) { if (!ok) return; return filas().then(function (L) {
      var pf = E.project().paraFracc, F = L.filter(function (p) { return p.fr; }); if (pf) F.sort(function (a, b) { return (b.id === pf.id) - (a.id === pf.id); });
      if (!env) { env = document.createElement('dialog'); env.id = 'dlgFrEnv'; env.setAttribute('aria-labelledby', 'frEnvT'); document.body.appendChild(env); env.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; if (b.dataset.fr == null) { env.close(); return; } location.href = 'app.html?' + (b.dataset.fr ? 'p=' + b.dataset.fr + '&' : '') + 'casa=' + N.current().id + '#fraccionamiento'; }); }
      env.innerHTML = '<h3 id="frEnvT">¿A qué fraccionamiento la envías?</h3><p class="muted" style="margin:0">«' + E.esc(E.project().name) + '» se agrega como modelo y se coloca en los lotes libres donde cabe.</p><ul>' + F.map(function (p) { return '<li><button type="button" data-fr="' + p.id + '"><b>' + E.esc(p.name) + '</b><small>' + (pf && pf.id === p.id ? 'Diseñada para este' : E.esc(p.code || '')) + '</small></button></li>'; }).join('') + '<li><button type="button" data-fr=""><b>Fraccionamiento nuevo</b><small>Empezar un trazo</small></button></li></ul><div class="acts"><button type="button" class="btn btn-ghost">Cancelar</button></div>'; env.showModal();
    }); }).catch(function () { E.toast('No se pudo leer tu lista de fraccionamientos. Revisa tu conexión.'); });
  }

  /* ---------- Pantalla del Estudio ---------- */
  var ban = null;
  function banda() {
    var p = E.project(), f = p.fracc, t = f ? 'Editar fraccionamiento' : 'Crear fraccionamiento'; document.querySelectorAll('[data-fracc] span').forEach(function (s) { s.textContent = t; }); var o = $('#mNav option[value="fraccionamiento"]'); if (o) o.textContent = t; document.querySelectorAll('[data-fracc-enviar]').forEach(function (b) { b.hidden = !!f || !E.fichaOk(); });
    if (!ban) { var s = $('.view[data-v="studio"] .studio'); if (!s) return; ban = document.createElement('div'); ban.className = 'fr-ban no-print'; s.parentNode.insertBefore(ban, s); } ban.hidden = !f && !p.paraFracc; ban.parentNode.classList.toggle('es-fracc', !!f); if (ban.hidden) return;
    if (f) { var c = f.lotes.filter(function (l) { return l.m; }).length; ban.innerHTML = '<div class="fr-min">' + tarjeta(f) + '</div><p><b>Este proyecto es un fraccionamiento.</b> ' + f.lotes.length + ' lotes en ' + f.clusters.length + (f.clusters.length === 1 ? ' clúster' : ' clústers') + ', ' + c + (c === 1 ? ' casa colocada.' : ' casas colocadas.') + '</p><div><button type="button" class="btn btn-ink btn-sm" data-fracc>Abrir el trazo</button></div>'; }
    else ban.innerHTML = '<p>Casa para <b>' + E.esc(p.paraFracc.t || 'un lote') + '</b> (' + E.esc(p.paraFracc.m || '') + ')' + (p.paraFracc.n ? ' de «' + E.esc(p.paraFracc.n) + '»' : '') + '. Cuando la tengas lista, envíala y se coloca en sus lotes.</p><div><button type="button" class="btn btn-ink btn-sm" data-fracc-enviar' + (E.fichaOk() ? '' : ' hidden') + '>Enviar al fraccionamiento</button></div>';
  }
  // Tarjeta de la vista Proyectos: el plano del fraccionamiento en lugar de una fachada
  function tarjeta(d) {
    var id = 'frMini' + (++n); cargar().then(function () { var e = document.getElementById(id); if (e) e.innerHTML = window.FraccPlano.miniatura(window.FraccMotor.sanear(d), 600, 340); }).catch(function () { }); return '<div id="' + id + '" style="aspect-ratio:600/340;background:#DCE3C6"></div>';
  }
  document.addEventListener('click', function (e) { if (e.target.closest('[data-fracc]')) { e.preventDefault(); entrar(); } else if (e.target.closest('[data-fracc-enviar]')) { e.preventDefault(); enviar(); } });
  var nav = $('#mNav'); if (nav) nav.addEventListener('change', function (e) { if (nav.value !== 'fraccionamiento') return; e.stopImmediatePropagation(); nav.value = $('.view.on').dataset.v; entrar(); }, true);
  document.addEventListener('rinova:change', banda);
  document.addEventListener('rinova:abierto', function () { banda(); if (fr()) abrir(); else if (casaPend) { casaPend = null; E.toast('Ese proyecto no es un fraccionamiento.'); } });
  // «Diseñar casa»: proyecto nuevo con las medidas del lote ya puestas en la ficha
  var lo = /^([\d.]+)x([\d.]+)$/.exec(Q.get('lote') || '');
  if (lo && location.hash === '#nuevo') { var a = +lo[1], b = +lo[2], t = (Q.get('tipo') || 'Lote').slice(0, 40); E.apply({ name: 'Casa ' + t, front: Math.max(8, Math.min(120, a)), depth: Math.max(10, Math.min(120, b)), paraFracc: { id: Q.get('para') || '', n: (Q.get('de') || '').slice(0, 80), t: t, m: a + ' × ' + b + ' m' } }); E.refresh(); if (a < 8 || b < 10) setTimeout(function () { E.toast('El Estudio diseña desde 8 × 10 m. Para este lote usa «Casa rápida» en el fraccionamiento.'); }, 1500); }
  banda();
  // La dirección se limpia al confirmar la sesión, para que recargar no repita la acción
  var nuevo = location.hash === '#fraccionamiento' && !Q.get('p'); if (nuevo || lo) {
    var espera = setInterval(function () { if (document.documentElement.classList.contains('auth-wait')) return; clearInterval(espera); history.replaceState(history.state, '', location.pathname + '#nuevo'); if (nuevo) abrir(); }, 100);
  }
  window.RinovaFracc = { abrir: entrar, enviar: enviar, tarjeta: tarjeta, modeloDe: modeloDe, fila: function (p) { var f = p.fracc, A = function (q) { var s = 0; for (var i = 0; i < q.length; i++) { var c = q[i], d = q[(i + 1) % q.length]; s += c[0] * d[1] - d[0] * c[1]; } return Math.abs(s / 2); }; return { budget_total: null, area_m2: f.terreno.length ? Math.round(A(f.terreno) * 100) / 100 : null }; } };
})();
