/* RINOVAIA — Ficha técnica del proyecto.
   Ningún boceto, render, 3D, recorrido ni plano se genera hasta capturar los datos reales del proyecto:
     1. Proyecto: nombre, tipo de inmueble y acabados.
     2. Ubicación: estado, ciudad, geoubicación exacta y capacidad de carga del suelo (estudio de mecánica de suelos).
     3. Terreno y programa: frente, fondo, niveles, alturas de planta baja y entrepiso, espacios.
     4. Fachada de referencia (foto) → lectura de la fachada → alzado vectorial con geometría arquitectónica.
     5. Planos de referencia (fotos o PDF por nivel) → el lector de croquis toma sus cotas y espacios.
     6. Revisión → «Generar primer boceto».
   Vale para proyectos nuevos y existentes: un proyecto guardado sin ficha abre el asistente con sus datos ya
   llenos y solo pide lo que falta. La ficha queda en p.ficha = { ok, v, fecha, suelo, alturaPB, entrepiso,
   fachada: 'foto'|'previa'|'sin', planos: 'subidos'|'previos'|'sin', estilo, terreno }.
   Sin planos («No tengo planos») se piden las medidas del terreno donde se hará la obra y quedan en
   p.ficha.terreno = { forma: 'rect'|'irreg', der, back, sup, rumbo, rf, rb, rl } (frente y fondo son p.front y p.depth):
   el desplante y la distribución propuesta se dibujan dentro de ellas (RinovaProyecto.terreno). */
(function () {
  'use strict';
  var E = window.RinovaEstudio, PR = window.RinovaProyecto, PL = window.RinovaPlanos;
  var dlg = document.getElementById('dlgFicha');
  if (!E || !PR || !dlg || !E.fichaOk) return;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var esc = E.esc, step = 0, N = 6, facFile = null, plFiles = [], wasOk = null, opened = false;
  function p() { return E.project(); }
  function num(v) { v = parseFloat(String(v).replace(',', '.')); return isFinite(v) ? v : NaN; }
  function fotoPrevia() { var f = window.RinovaFachadaFoto && window.RinovaFachadaFoto(); return f && (f.thumb || f.img) ? f : null; }
  function planosPrevios() { var q = p(); return q.sk && q.sk.levels && q.sk.levels.length ? q.sk.levels.length : 0; }

  /* ---------- Candado: sin ficha no hay boceto ---------- */
  function gate() {
    var ok = E.fichaOk(), v = $('.view[data-v="studio"]');
    if (v) v.classList.toggle('ficha-pend', !ok);
    $('#fichaLock').hidden = ok;
    if (!ok) {
      var nuevo = /^proyecto nuevo/i.test(p().name || '');
      $('#flKicker').textContent = nuevo ? 'Proyecto nuevo · ficha técnica pendiente' : 'Proyecto existente · completa la ficha técnica';
      $('#flTitle').textContent = nuevo ? 'Primero, los datos reales del proyecto' : 'Confirma los datos reales de «' + (p().name || 'tu proyecto') + '»';
      $('#flBtn').textContent = nuevo ? 'Capturar ficha técnica' : 'Completar ficha técnica';
    }
    if (wasOk === true && !ok && !p().fracc) setTimeout(function () { open(); }, 250); // se abrió otro proyecto sin ficha
    wasOk = ok;
  }
  // Cualquier acceso a imágenes, 3D, recorrido, planos, exportar o presentar pide antes la ficha
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-ficha]'); if (t) { e.preventDefault(); open(); return; }
    if (E.fichaOk()) return;
    var b = e.target.closest('[data-pv-jump],[data-tab-jump],[data-present],[data-export],[data-print-set],#params .gen[type=submit],.tabs [role=tab]');
    if (!b || !$('.view[data-v="studio"]').contains(b) && !b.hasAttribute('data-present')) return;
    e.preventDefault(); e.stopImmediatePropagation(); open();
  }, true);

  /* ---------- Asistente ---------- */
  function fillCities(st, city) {
    var e = PR.ESTADOS[st] || PR.ESTADOS[Object.keys(PR.ESTADOS)[0]];
    $('#fiCity').innerHTML = e.cities.map(function (c) { return '<option value="' + c.id + '">' + esc(c.n) + '</option>'; }).join('');
    $('#fiCity').value = city && e.cities.some(function (c) { return c.id === city; }) ? city : e.cities[0].id;
  }
  function baseType() { var v = $('#fiType').value; if (PR.TIPOS[v]) return v; var t = PR.tiposPropios().filter(function (x) { return x.id === v; })[0]; return t ? t.base : 'casa'; }
  function locHint() {
    var L = PR.loc($('#fiState').value, $('#fiCity').value), g = p().geo, s = num($('#fiSuelo').value);
    $('#fiSuelo').placeholder = 'Típico de la zona: ' + L.q + ' kPa';
    $('#fiLoc').textContent = 'Zona sísmica ' + L.zone.toLowerCase() + ' (coeficiente ' + L.c + ') · suelo ' + (s > 0 ? s + ' kPa (estudio)' : '~' + L.q + ' kPa (estimado)') + ' · lat. ' + (g && isFinite(g.lat) ? g.lat.toFixed(4) + '° exacta' : L.lat.toFixed(2) + '°');
    $('#fiGeoTxt').textContent = g && isFinite(g.lat) ? 'Ubicación exacta: ' + (g.lugar || g.direccion || (g.lat.toFixed(5) + ', ' + g.lng.toFixed(5))).toString().split(',').slice(0, 3).join(',') + (g.huella ? ' · huella en mapa ' + g.huella.frente + ' × ' + g.huella.fondo + ' m' : '') : 'Dirección, coordenadas, enlace de Maps, GPS de la foto o punto en el mapa: orienta el sol, el clima y mide el predio.';
  }
  function progUI() {
    var t = baseType(), T = PR.TIPOS[t], res = t === 'casa' || t === 'deptos' || !!T.res, uni = t === 'deptos' || !!T.porUnidad;
    $('#fiFBeds').hidden = !res; $('#fiLBeds').textContent = uni ? 'Rec. / depto' : 'Recámaras';
    $('#fiLBaths').textContent = res ? (uni ? 'Baños / depto' : 'Baños') : 'Sanitarios';
    $('#fiFUnits').hidden = !T.unitsLabel; if (T.unitsLabel) { $('#fiLUnits').textContent = T.unitsLabel; $('#fiUnits').max = T.unitsMax; }
    var pbSi0 = PR.pbEstacTipo(t) && $('#fiPbSi').checked;
    var hs = PL.heights(Object.assign({}, p(), { type: t, floors: 2, ficha: null })).hs;
    $('#fiHpb').placeholder = 'Típica: ' + (pbSi0 ? 3 : hs[0]) + ' m'; $('#fiHent').placeholder = 'Típica: ' + hs[1] + ' m';
    // Edificios (departamentos u oficinas) y gimnasios: ¿la planta baja es de estacionamiento? y dónde entran autos y peatones
    var pbT = PR.pbEstacTipo(t), pbSi = pbT && $('#fiPbSi').checked;
    $('#fiPb').hidden = !pbT; $('#fiPbAcc').hidden = !pbSi;
    $('#fiParking').disabled = pbSi; $('#fiParking').title = pbSi ? 'Se calcula solo con la planta baja de estacionamiento' : '';
    $('#fiParking').placeholder = pbSi ? 'Automático' : ''; if (pbSi) $('#fiParking').value = '';
    var fr = num($('#fiFront').value), fo = num($('#fiDepth').value), nv = num($('#fiFloors').value);
    $('#fiArea').textContent = fr > 0 && fo > 0 ? 'Terreno ' + E.nf1.format(fr * fo) + ' m²' + (nv > 0 ? ' · hasta ' + E.nf0.format(fr * fo * 0.75 * nv) + ' m² de construcción con desplante del 75 %' : '') : '';
  }
  function facUI() {
    var prev = fotoPrevia(), img = $('#fiFacImg'), no = $('#fiNoFac').checked;
    if (facFile) { img.src = URL.createObjectURL(facFile); img.hidden = false; $('#fiFacTxt').innerHTML = '<b>' + esc(facFile.name) + '</b><small>Se convertirá en alzado vectorial con cotas</small>'; }
    else if (prev) { img.src = prev.thumb || prev.img; img.hidden = false; $('#fiFacTxt').innerHTML = '<b>Fachada actual: ' + esc(prev.name || 'foto') + '</b><small>Toca para cambiarla</small>'; }
    else { img.hidden = true; $('#fiFacTxt').innerHTML = '<b>Elegir foto de la fachada</b><small>JPG, PNG o WEBP · de frente y completa, con el cielo visible arriba</small>'; }
    $('#fiFacDrop').style.opacity = no ? 0.5 : ''; $('#fiStyleF').hidden = !no;
  }
  function plUI() {
    var prev = planosPrevios(), no = $('#fiNoPl').checked;
    $('#fiPlList').innerHTML = plFiles.length ? plFiles.map(function (f, i) { return '<li>' + (i + 1) + '. ' + esc(f.name) + '</li>'; }).join('') : prev ? '<li>' + (p().sk.by === 'Boceto CAD' ? 'Tu boceto CAD: ' : 'Planos ya leídos en el proyecto: ') + prev + (prev === 1 ? ' nivel' : ' niveles') + '</li>' : '';
    $('#fiPlDrop').style.opacity = no ? 0.5 : '';
  }
  /* ---------- Sin planos: medidas del terreno ---------- */
  function terrVals() {
    var irr = $('#fiTForma').value === 'irreg', rv = $('#fiTRumbo').value;
    var t = { forma: irr ? 'irreg' : 'rect', fr: num($('#fiTFront').value), izq: num($('#fiTDepth').value), der: irr ? num($('#fiTDer').value) : NaN, back: irr ? num($('#fiTBack').value) : NaN,
      sup: num($('#fiTSup').value), rumbo: rv === '' ? null : +rv, rf: num($('#fiTRf').value), rb: num($('#fiTRb').value), rl: num($('#fiTRl').value) };
    var der = irr ? t.der : t.izq, back = irr ? t.back : t.fr, rf = t.rf > 0 ? t.rf : 0, rb = t.rb > 0 ? t.rb : 0, rl = t.rl > 0 ? t.rl : 0;
    t.area = irr ? (t.fr + back) / 2 * (t.izq + der) / 2 : t.fr * t.izq;
    t.W = Math.min(t.fr, back) - 2 * rl; t.D = Math.min(t.izq, der) - rf - rb;
    return t;
  }
  function terrUI() {
    var on = $('#fiNoPl').checked, irr = $('#fiTForma').value === 'irreg';
    $('#fiTerr').hidden = !on; $('#fiTIrreg').hidden = !irr;
    $('#fiLTDepth').textContent = irr ? 'Fondo lado izquierdo (m)' : 'Fondo (m)';
    $('#fiTDer').required = $('#fiTBack').required = irr;
    if (!on) return;
    var t = terrVals(), out = '';
    if (t.fr > 0 && t.izq > 0 && (!irr || t.der > 0 && t.back > 0)) {
      out = 'Terreno ' + (irr ? '≈ ' : '') + E.nf1.format(t.area) + ' m²';
      if (t.W > 0 && t.D > 0) out += ' · área para desplantar ' + E.nf1.format(t.W) + ' × ' + E.nf1.format(t.D) + ' m (' + E.nf0.format(t.W * t.D) + ' m²)';
      if (t.sup > 0 && Math.abs(t.sup - t.area) / t.sup > 0.1) out += '<br><span class="warn">Las escrituras dicen ' + E.nf1.format(t.sup) + ' m²: difiere ' + E.nf0.format(Math.abs(t.sup - t.area) / t.sup * 100) + ' % de las medidas. Revisa los linderos.</span>';
    }
    $('#fiTArea').innerHTML = out;
  }
  function terrPrefill() { $('#fiTFront').value = $('#fiFront').value; $('#fiTDepth').value = $('#fiDepth').value; terrUI(); }
  function terrTxt(t) {
    var D = window.RinovaGeo, m = function (v) { return E.nf1.format(v); };
    var a = t.forma === 'irreg' ? 'Irregular: frente ' + m(t.fr) + ', fondos ' + m(t.izq) + ' y ' + m(t.der) + ', posterior ' + m(t.back) + ' m · ≈ ' + m(t.area) + ' m²' : m(t.fr) + ' × ' + m(t.izq) + ' m · ' + m(t.area) + ' m²';
    if (t.sup > 0) a += ' · escrituras ' + m(t.sup) + ' m²';
    a += t.rumbo != null ? ' · fachada al ' + (D ? D.dirName(t.rumbo).toLowerCase() : t.rumbo + '°') : ' · <span class="est">orientación sin definir</span>';
    var rs = [['frente', t.rf], ['fondo', t.rb], ['lados', t.rl]].filter(function (x) { return x[1] > 0; }).map(function (x) { return x[0] + ' ' + m(x[1]) + ' m'; });
    return [a, m(t.W) + ' × ' + m(t.D) + ' m útiles' + (rs.length ? ' (restricciones: ' + rs.join(', ') + ')' : ' · <span class="est">sin restricciones capturadas</span>')];
  }
  function show(s) {
    step = Math.max(0, Math.min(N - 1, s));
    $$('.fi-step').forEach(function (el) { el.hidden = +el.dataset.s !== step; });
    $$('#fiSteps li').forEach(function (li) { var k = +li.dataset.s; li.classList.toggle('on', k === step); li.classList.toggle('done', k < step); if (k === step) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
    $('#fiPrev').hidden = step === 0; $('#fiNext').hidden = step === N - 1; $('#fiGo').hidden = step !== N - 1;
    $('#fiErr').textContent = '';
    if (step === N - 1) summary();
    if (step === 4) terrPrefill();
    var f = $('.fi-step[data-s="' + step + '"] input:not([type=checkbox]):not([type=file]), .fi-step[data-s="' + step + '"] select'); if (f && !matchMedia('(pointer:coarse)').matches) setTimeout(function () { f.focus(); }, 30);
  }
  function valid(s) {
    var err = '';
    if (s === 0 && !$('#fiName').value.trim()) err = 'Escribe el nombre del proyecto.';
    else if (s === 0 && $('#fiType').value === '__nuevo') err = 'Escribe el nombre del tipo nuevo y pulsa «Agregar tipo», o elige uno de la lista.';
    if (s === 1) { var su = $('#fiSuelo').value.trim(); if (su && !(num(su) >= 20 && num(su) <= 1500)) err = 'La capacidad del suelo debe estar entre 20 y 1,500 kPa.'; }
    if (s === 2) {
      var fr = num($('#fiFront').value), fo = num($('#fiDepth').value), nv = num($('#fiFloors').value), hp = $('#fiHpb').value.trim(), he = $('#fiHent').value.trim();
      if (!(fr >= 8 && fr <= 120)) err = 'El frente del terreno debe estar entre 8 y 120 m.';
      else if (!(fo >= 10 && fo <= 120)) err = 'El fondo del terreno debe estar entre 10 y 120 m.';
      else if (!(nv >= 1 && nv <= 8 && nv === Math.round(nv))) err = 'Indica de 1 a 8 niveles.';
      else if (hp && !(num(hp) >= 2.4 && num(hp) <= 30)) err = 'La altura de planta baja debe estar entre 2.40 y 30 m.';
      else if (he && !(num(he) >= 2.4 && num(he) <= 12)) err = 'La altura de entrepiso debe estar entre 2.40 y 12 m.';
      else if (PR.pbEstacTipo(baseType()) && !$('#fiPbSi').checked && !$('#fiPbNo').checked) err = 'Indica si la planta baja es de estacionamiento.';
      else if (PR.pbEstacTipo(baseType()) && $('#fiPbSi').checked && nv < 2) err = 'Con planta baja de estacionamiento se necesitan al menos 2 niveles: el estacionamiento y uno arriba.';
    }
    if (s === 3 && !facFile && !fotoPrevia() && !$('#fiNoFac').checked) err = 'Sube la foto de la fachada de referencia o marca que aún no la tienes.';
    if (s === 4 && !plFiles.length && !planosPrevios() && !$('#fiNoPl').checked) err = 'Sube los planos o croquis de referencia o marca que no los tienes.';
    else if (s === 4 && $('#fiNoPl').checked) {
      var t = terrVals(), irr = t.forma === 'irreg', bad = function (v, a, b) { return isFinite(v) && !(v >= a && v <= b); };
      if (!(t.fr >= 8 && t.fr <= 120)) err = 'Sin planos necesitamos las medidas del terreno: escribe el frente a la calle (entre 8 y 120 m).';
      else if (!(t.izq >= 10 && t.izq <= 120)) err = irr ? 'Escribe el fondo del lado izquierdo (entre 10 y 120 m).' : 'Escribe el fondo del terreno (entre 10 y 120 m).';
      else if (irr && !(t.der >= 5 && t.der <= 120)) err = 'Escribe el fondo del lado derecho (entre 5 y 120 m).';
      else if (irr && !(t.back >= 3 && t.back <= 120)) err = 'Escribe la medida del lindero posterior (entre 3 y 120 m).';
      else if (bad(t.sup, 40, 20000)) err = 'La superficie de escrituras debe estar entre 40 y 20,000 m².';
      else if (bad(t.rf, 0, 20) || bad(t.rb, 0, 20)) err = 'Las restricciones al frente y al fondo deben estar entre 0 y 20 m.';
      else if (bad(t.rl, 0, 10)) err = 'La restricción lateral debe estar entre 0 y 10 m.';
      else if (!(t.W >= 4 && t.D >= 5)) err = 'Con esas restricciones queda menos de 4 × 5 m para construir. Revisa las medidas o las restricciones.';
      var fe = err ? (/frente a la calle/.test(err) ? '#fiTFront' : /fondo del (terreno|lado izquierdo)/.test(err) ? '#fiTDepth' : /derecho/.test(err) ? '#fiTDer' : /posterior/.test(err) ? '#fiTBack' : /escrituras/.test(err) ? '#fiTSup' : null) : null;
      if (fe) setTimeout(function () { $(fe).focus(); }, 30);
    }
    $('#fiErr').textContent = err; if (err) setTimeout(function () { var bd = $('.fi-body', dlg); bd.scrollTop = bd.scrollHeight; }, 80); return !err;
  }
  function summary() {
    var L = PR.loc($('#fiState').value, $('#fiCity').value), su = num($('#fiSuelo').value), t = $('#fiType'), g = p().geo;
    var hp = num($('#fiHpb').value), he = num($('#fiHent').value), nv = num($('#fiFloors').value);
    var rows = [
      ['Proyecto', esc($('#fiName').value.trim()) + ' · ' + esc(t.options[t.selectedIndex] ? t.options[t.selectedIndex].text : '') + ' · acabados ' + esc($('#fiFinish').options[$('#fiFinish').selectedIndex].text.toLowerCase())],
      ['Ubicación', esc(L.name || L.short || '') + (g && isFinite(g.lat) ? ' · ' + g.lat.toFixed(5) + ', ' + g.lng.toFixed(5) : ' · <span class="est">sin geoubicación exacta</span>')],
      ['Sismo y suelo', 'Zona ' + esc(L.zone.toLowerCase()) + ' · ' + (su > 0 ? su + ' kPa (estudio de suelos)' : '<span class="est">~' + L.q + ' kPa estimado: confirma con mecánica de suelos</span>')],
      ['Terreno', E.nf1.format(num($('#fiFront').value)) + ' × ' + E.nf1.format(num($('#fiDepth').value)) + ' m'],
      null,
      ['Niveles y alturas', nv + (nv === 1 ? ' nivel' : ' niveles') + ' · PB ' + (hp > 0 ? hp + ' m' : '<span class="est">típica</span>') + (nv > 1 ? ' · entrepiso ' + (he > 0 ? he + ' m' : '<span class="est">típico</span>') : '')],
      PR.pbEstacTipo(baseType()) ? ['Planta baja', $('#fiPbSi').checked ? 'Estacionamiento · entrada vehicular a la ' + PR.LADOS[$('#fiPbAccV').value].toLowerCase() + ' · entrada peatonal a la ' + PR.LADOS[$('#fiPbAccP').value].toLowerCase() : 'Sin estacionamiento (programa normal)'] : null,
      ['Fachada', facFile ? 'Foto: ' + esc(facFile.name) + ' → alzado vectorial' : $('#fiNoFac').checked ? 'Propuesta nueva · estilo ' + esc($('#fiStyle').options[$('#fiStyle').selectedIndex].text.toLowerCase()) : fotoPrevia() ? 'Foto actual del proyecto → alzado vectorial' : '—'],
      ['Planos', plFiles.length ? plFiles.length + (plFiles.length === 1 ? ' archivo' : ' archivos') + ' · sus cotas mandan' : planosPrevios() ? 'Planos ya leídos (' + planosPrevios() + ' niveles)' : $('#fiNoPl').checked ? 'Distribución propuesta por RINOVAIA con el programa' : '—']
    ];
    if ($('#fiNoPl').checked && !plFiles.length) { var tt = terrTxt(terrVals()); rows[3] = ['Medidas del terreno', tt[0]]; rows[4] = ['Para construir', tt[1]]; }
    rows = rows.filter(Boolean);
    $('#fiSum').innerHTML = rows.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('');
  }
  function open() {
    var q = p(), F = q.ficha || {};
    facFile = null; plFiles = []; $('#fiBoNota').hidden = true;
    $('#fiKicker').textContent = q.ficha && q.ficha.ok ? 'Ficha técnica · editar' : /^proyecto nuevo/i.test(q.name || '') ? 'Proyecto nuevo · ficha técnica' : 'Proyecto existente · completa la ficha técnica';
    $('#fiName').value = /^proyecto nuevo$/i.test(q.name || '') ? '' : q.name || '';
    $('#fiType').innerHTML = PR.tipoOptions(true); $('#fiTypeNew').hidden = true;
    if (q.tipoPropio && !$('#fiType').querySelector('option[value="' + q.tipoPropio.id + '"]')) { var o = document.createElement('option'); o.value = q.tipoPropio.id; o.textContent = q.tipoPropio.n; $('#fiType').appendChild(o); }
    $('#fiType').value = q.tipoPropio ? q.tipoPropio.id : q.type;
    $('#fiFinish').value = q.finish;
    $('#fiState').innerHTML = $('#pState').innerHTML; $('#fiState').value = q.state; fillCities(q.state, q.city);
    $('#fiSuelo').value = F.suelo || '';
    $('#fiFront').value = q.front; $('#fiDepth').value = q.depth; $('#fiFloors').value = q.floors;
    $('#fiHpb').value = F.alturaPB || ''; $('#fiHent').value = F.entrepiso || '';
    $('#fiBeds').value = q.beds; $('#fiBaths').value = q.baths; $('#fiHalf').value = q.halfBaths; $('#fiParking').value = q.parking; $('#fiUnits').value = q.units;
    $('#fiPbSi').checked = q.pbEstac === true; $('#fiPbNo').checked = q.pbEstac === false; $('#fiPbAccV').value = q.pbAccV || 'der'; $('#fiPbAccP').value = q.pbAccP || 'izq';
    $('#fiNoFac').checked = F.fachada === 'sin'; $('#fiStyle').value = F.estilo || q.style; $('#fiNoPl').checked = F.planos === 'sin';
    $('#fiFac').value = ''; $('#fiPl').value = '';
    var TT = F.terreno || {}, rb0 = TT.rumbo != null ? TT.rumbo : q.geo && q.geo.rumbo != null ? Math.round(q.geo.rumbo / 45) % 8 * 45 : '';
    $('#fiTForma').value = TT.forma === 'irreg' ? 'irreg' : 'rect'; $('#fiTRumbo').value = String(rb0);
    $('#fiTDer').value = TT.der || ''; $('#fiTBack').value = TT.back || ''; $('#fiTSup').value = TT.sup || ''; $('#fiTRf').value = TT.rf || ''; $('#fiTRb').value = TT.rb || ''; $('#fiTRl').value = TT.rl || '';
    locHint(); progUI(); facUI(); plUI(); terrPrefill();
    show(0); opened = true;
    if (!dlg.open) dlg.showModal();
  }
  function close() { if (dlg.open) dlg.close(); }

  $('#fiNext').addEventListener('click', function () { if (valid(step)) show(step + 1); });
  $('#fiPrev').addEventListener('click', function () { show(step - 1); });
  $('#fiCancel').addEventListener('click', close);
  $('#fiSteps').addEventListener('click', function (e) { var li = e.target.closest('li[data-s]'); if (!li) return; var k = +li.dataset.s; if (k < step) { show(k); return; } for (var i = step; i < k; i++) if (!valid(i)) { show(i); valid(i); return; } show(k); });
  $('#fiForm').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') { e.preventDefault(); if (step < N - 1) $('#fiNext').click(); } });
  // «Otro / agregar tipo…»: el tipo nuevo se guarda para este y los siguientes proyectos y se planea como el tipo base elegido
  var prevType = 'casa';
  $('#fiTypeBase').innerHTML = PR.tipoBaseOptions(); $('#fiTypeBase').value = 'comercial';
  $('#fiType').addEventListener('focus', function () { if (this.value !== '__nuevo') prevType = this.value; });
  $('#fiType').addEventListener('change', function () {
    if (this.value === '__nuevo') { $('#fiTypeNew').hidden = false; $('#fiTypeName').value = ''; setTimeout(function () { $('#fiTypeName').focus(); }, 30); return; }
    prevType = this.value; $('#fiTypeNew').hidden = true; progUI();
  });
  function fiAddType() {
    var n = $('#fiTypeName').value.trim();
    if (!n) { $('#fiErr').textContent = 'Escribe el nombre del tipo de inmueble.'; $('#fiTypeName').focus(); return; }
    var t = PR.agregarTipo(n, $('#fiTypeBase').value); if (!t) return;
    $('#fiType').innerHTML = PR.tipoOptions(true); $('#fiType').value = t.id; prevType = t.id;
    var pt = $('#pType'); if (pt) { var keep = pt.value; pt.innerHTML = PR.tipoOptions(true); pt.value = keep; }
    $('#fiTypeNew').hidden = true; $('#fiErr').textContent = ''; progUI();
  }
  $('#fiTypeAdd').addEventListener('click', fiAddType);
  $('#fiTypeName').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); fiAddType(); } });
  $('#fiTypeCancel').addEventListener('click', function () { $('#fiTypeNew').hidden = true; $('#fiType').value = prevType; progUI(); });
  ['#fiFront', '#fiDepth', '#fiFloors'].forEach(function (s) { $(s).addEventListener('input', progUI); });
  ['#fiPbSi', '#fiPbNo'].forEach(function (s) { $(s).addEventListener('change', function () { $('#fiErr').textContent = ''; progUI(); }); });
  $('#fiState').addEventListener('change', function () { fillCities($('#fiState').value); locHint(); });
  $('#fiCity').addEventListener('change', locHint); $('#fiSuelo').addEventListener('input', locHint);
  $('#fiGeo').addEventListener('click', function () { var b = $('#pGeoBtn'); if (b) b.click(); });
  document.addEventListener('rinova:geo', function () { if (!dlg.open) return; var q = p(); $('#fiState').value = q.state; fillCities(q.state, q.city); locHint(); });
  $('#fiFac').addEventListener('change', function (e) { var f = e.target.files[0]; if (!f) return; if (!/^image\//.test(f.type) && !/\.(jpe?g|png|webp|heic)$/i.test(f.name)) { $('#fiErr').textContent = 'La fachada de referencia debe ser una foto (JPG, PNG o WEBP).'; return; } facFile = f; $('#fiNoFac').checked = false; $('#fiErr').textContent = ''; facUI(); });
  $('#fiNoFac').addEventListener('change', function () { if (this.checked) facFile = null; facUI(); });
  $('#fiPl').addEventListener('change', function (e) { plFiles = Array.prototype.slice.call(e.target.files || []).slice(0, 8); if (plFiles.length) $('#fiNoPl').checked = false; $('#fiErr').textContent = ''; plUI(); terrUI(); });
  $('#fiNoPl').addEventListener('change', function () { if (this.checked) { plFiles = []; $('#fiPl').value = ''; terrPrefill(); setTimeout(function () { $('#fiTerr').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); if (!matchMedia('(pointer:coarse)').matches) $('#fiTFront').focus(); }, 30); } $('#fiErr').textContent = ''; plUI(); terrUI(); });
  // Las medidas del terreno son las mismas del paso «Terreno y programa»: se mantienen iguales en ambos pasos
  [['#fiTFront', '#fiFront'], ['#fiTDepth', '#fiDepth']].forEach(function (k) { $(k[0]).addEventListener('input', function () { $(k[1]).value = this.value; progUI(); }); });
  ['#fiTForma', '#fiTFront', '#fiTDepth', '#fiTDer', '#fiTBack', '#fiTSup', '#fiTRf', '#fiTRb', '#fiTRl', '#fiTRumbo'].forEach(function (s) { $(s).addEventListener(s === '#fiTForma' || s === '#fiTRumbo' ? 'change' : 'input', function () { $('#fiErr').textContent = ''; terrUI(); }); });

  /* ---------- Generar: los datos de la ficha pasan al proyecto y se dibuja el primer boceto ---------- */
  function setField(sel, v, ev) { var el = $(sel); if (!el || v == null || v === '' || (typeof v === 'number' && !isFinite(v))) return; el.value = v; el.dispatchEvent(new Event(ev || 'input', { bubbles: true })); }
  $('#fiGo').addEventListener('click', function () {
    for (var i = 0; i < N - 1; i++) if (!valid(i)) { show(i); valid(i); return; }
    // 1) proyecto, ubicación, terreno y programa: por el mismo formulario del Estudio (mismas reglas y límites)
    setField('#pName', $('#fiName').value.trim().slice(0, 60));
    var pt = $('#pType'); if (pt && !pt.querySelector('option[value="' + $('#fiType').value + '"]')) { pt.innerHTML = PR.tipoOptions(true); }
    setField('#pType', $('#fiType').value, 'change');
    setField('#pFinish', $('#fiFinish').value, 'change');
    if ($('#pState').value !== $('#fiState').value) setField('#pState', $('#fiState').value, 'change');
    setField('#pCity', $('#fiCity').value, 'change');
    setField('#pFront', num($('#fiFront').value)); setField('#pDepth', num($('#fiDepth').value)); setField('#pFloors', num($('#fiFloors').value));
    [['#pBeds', '#fiBeds'], ['#pBaths', '#fiBaths'], ['#pHalf', '#fiHalf'], ['#pParking', '#fiParking'], ['#pUnits', '#fiUnits']].forEach(function (k) { if (!$(k[1]).closest('[hidden]:not(.fi-step)')) setField(k[0], num($(k[1]).value)); });
    if (PR.pbEstacTipo(baseType())) {
      setField('#pPbAccV', $('#fiPbAccV').value, 'change'); setField('#pPbAccP', $('#fiPbAccP').value, 'change');
      var pc = $('#pPbEstac'); pc.checked = $('#fiPbSi').checked; pc.dispatchEvent(new Event('change', { bubbles: true }));
    }
    var q = p(), noFac = $('#fiNoFac').checked;
    var TV = !plFiles.length && $('#fiNoPl').checked ? terrVals() : null, pos = function (v) { return v > 0 ? Math.round(v * 100) / 100 : null; };
    var terr = TV ? { forma: TV.forma, der: TV.forma === 'irreg' ? pos(TV.der) : null, back: TV.forma === 'irreg' ? pos(TV.back) : null, sup: pos(TV.sup), rumbo: TV.rumbo, rf: pos(TV.rf), rb: pos(TV.rb), rl: pos(TV.rl) } : null;
    // La orientación capturada orienta el sol si la ubicación exacta aún no la tiene
    if (terr && terr.rumbo != null && q.geo && q.geo.rumbo == null) { q.geo.rumbo = terr.rumbo; q.geo.rumboFuente = 'ficha'; }
    if (noFac) { q.style = $('#fiStyle').value; }
    q.ficha = { ok: true, v: 1, fecha: new Date().toISOString(), suelo: num($('#fiSuelo').value) > 0 ? num($('#fiSuelo').value) : null, alturaPB: num($('#fiHpb').value) > 0 ? num($('#fiHpb').value) : null, entrepiso: num($('#fiHent').value) > 0 ? num($('#fiHent').value) : null,
      fachada: facFile ? 'foto' : noFac ? 'sin' : fotoPrevia() ? 'previa' : 'sin', planos: plFiles.length ? 'subidos' : planosPrevios() ? 'previos' : 'sin', estilo: noFac ? $('#fiStyle').value : null, terreno: terr };
    var fac = facFile, pls = plFiles.slice(); close(); E.sync(); gate();
    E.showView('studio');
    E.generate('Primer boceto generado con la ficha técnica: estructura, instalaciones y presupuesto con tus datos', function () {
      // 2) fachada de referencia → alzado vectorial (casa o monumento) a la medida del frente construido
      var chain = Promise.resolve();
      if (fac && window.RinovaFachadaUp) chain = chain.then(function () { return window.RinovaFachadaUp(fac, { quiet: true, forzarFd: true }); }).then(function () {
        var FD = window.RinovaFachadaDetalle, q2 = p(), r = E.result();
        if (FD && q2.fd && r && r.W > 0 && Math.abs(q2.fd.ancho - r.W) / r.W > 0.1 && !(q2.geo && q2.geo.huella)) { q2.fd = Object.assign(FD.escalar(q2.fd, r.W), { nombre: q2.fd.nombre, on: true, desdeFx: q2.fd.desdeFx }); E.refresh(); }
        if (FD && FD.pisos && q2.fd && q2.floors) { var nv = FD.pisos(q2.fd, q2.floors); if (JSON.stringify(nv.cuerpos) !== JSON.stringify(q2.fd.cuerpos)) { q2.fd = Object.assign(nv, { nombre: q2.fd.nombre, on: true, desdeFx: q2.fd.desdeFx }); E.refresh(); } }
      });
      // 3) planos de referencia → lector de croquis (sus cotas mandan sobre el desplante)
      chain.then(function () {
        if (!pls.length) return; var up = $('#upCroquis'); if (!up || !window.DataTransfer) return;
        try { var dt = new DataTransfer(); pls.forEach(function (f) { dt.items.add(f); }); up.files = dt.files; up.dispatchEvent(new Event('change', { bubbles: true })); } catch (err) { E.toast('Sube los planos con «Subir croquis, planos o fachada».'); }
      }).then(function () { E.selectTab('render'); });
    });
  });

  document.addEventListener('rinova:change', gate);
  gate();
  // Al abrir: un proyecto sin ficha (nuevo o guardado antes de este cambio) pide sus datos antes de cualquier boceto
  if (!E.fichaOk() && !E.project().fracc && !/#(proyectos|presentar|fraccionamiento)$/.test(location.hash)) setTimeout(function () { if (!E.fichaOk() && !opened && !E.project().fracc) open(); }, 700);
  // El boceto CAD ya trae la distribución: llena medidas y programa, y el paso «Planos» queda resuelto
  function desdeBoceto(v, nota) {
    [['#fiFront', 'front'], ['#fiDepth', 'depth'], ['#fiFloors', 'floors'], ['#fiBeds', 'beds'], ['#fiBaths', 'baths'], ['#fiHalf', 'halfBaths'], ['#fiParking', 'parking']].forEach(function (k) { if (v[k[1]] != null) $(k[0]).value = v[k[1]]; });
    $('#fiNoPl').checked = false; plFiles = []; $('#fiPl').value = '';
    progUI(); plUI(); terrPrefill(); show(step);
    var ok = $('#fiBoNota'); ok.hidden = false; ok.textContent = 'Tu boceto quedó como plano del proyecto. Completa la ficha para generar todo.' + (nota || '');
  }
  window.RinovaFicha = { open: open, gate: gate, desdeBoceto: desdeBoceto };
})();
