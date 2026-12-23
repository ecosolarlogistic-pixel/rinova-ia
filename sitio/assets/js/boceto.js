/* RINOVAIA — Boceto CAD · ventana de dibujo (usa boceto-motor.js; sin otras dependencias).
   BocetoCAD.abrir({ doc, titulo, logo, meta, alGuardar(doc), alUsar(doc), textoUsar, aDxf(svg) })
   Líneas, polilíneas, curvas, arcos y círculos; muros rectos y curvos, puertas, ventanas, espacios con área, cotas,
   bloques por disciplina, capas, niveles, referencias a objetos, orto, rejilla, línea de comandos (@3,2 · @4<90 · 3.5),
   mover, copiar, girar, espejo, desfase, recortar y lámina a escala en PDF, PNG, SVG y DXF. */
(function () {
  'use strict';
  var M = window.BocetoMotor; if (!M) return;
  var dlg = null, op = {}, doc = null, lv = 0, hist = [], fut = [], V = { x: 0, y: 0, z: 60 }, sucio = false;
  var S = { t: 'sel', pts: [], sel: [], cur: null, ref: null, raw: null, drag: null, ult: 'linea', n: 0 };
  var O = { orto: false, ref: true, rej: true, paso: 0.1, hoja: true, luz: false, e: 0.15, dw: 0.9, dk: 'ab', dhd: 1, dsd: 0, ww: 1.5, txt: 'Texto', mm: 2.5, room: 'Sala', sym: 'cama', rot: 0, sw: 1.5, sd: 2, sfx: 0, pegar: true, num: 1, sep: 0, off: 1, cm: 'auto' };
  try { var g0 = JSON.parse(localStorage.getItem('rinova.boceto.opciones') || '{}'); ['orto', 'ref', 'rej', 'paso', 'hoja', 'luz', 'e', 'pegar'].forEach(function (k) { if (typeof g0[k] === typeof O[k]) O[k] = g0[k]; }); } catch (e) { }
  function $(s, c) { return (c || dlg).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || dlg).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n2(v) { return (Math.round(v * 100) / 100).toFixed(2); }
  function r4(p) { return [Math.round(p[0] * 1e4) / 1e4, Math.round(p[1] * 1e4) / 1e4]; }
  function num(v) { v = parseFloat(String(v).replace(',', '.')); return isFinite(v) ? v : NaN; }
  function ic(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }

  /* ---------- Herramientas: nombre, comando, icono e indicaciones por punto ---------- */
  var T = {
    sel: { n: 'Seleccionar', k: 'S', i: '<path d="M5 3l6.5 16 2.2-6.3L20 10.5z"/>', p: ['Toca un objeto o arrastra una ventana para seleccionar. Arrastra lo seleccionado para moverlo.'] },
    mano: { n: 'Encuadre', k: 'H', i: '<path d="M12 3v18M3 12h18M12 3l-2.5 2.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5"/>', p: ['Arrastra para mover la vista. La rueda del ratón o dos dedos acercan.'] },
    linea: { n: 'Línea', k: 'L', i: '<path d="M5 19L19 5"/><circle cx="5" cy="19" r="1.6"/><circle cx="19" cy="5" r="1.6"/>', p: ['Primer punto', 'Siguiente punto o distancia · C cierra · Enter termina'] },
    pl: { n: 'Polilínea', k: 'PL', i: '<path d="M4 18l5-10 6 7 5-10"/>', p: ['Primer punto', 'Siguiente punto o distancia · C cierra · Enter termina'] },
    rec: { n: 'Rectángulo', k: 'REC', i: '<path d="M4 6h16v12H4z"/>', p: ['Primera esquina', 'Esquina opuesta o medidas: 4,3'] },
    circ: { n: 'Círculo', k: 'C', i: '<circle cx="12" cy="12" r="8"/><path d="M12 12h8"/>', p: ['Centro', 'Radio'] },
    arco: { n: 'Arco', k: 'A', i: '<path d="M4 17a9 9 0 0 1 16 0"/><circle cx="4" cy="17" r="1.4"/><circle cx="20" cy="17" r="1.4"/><circle cx="12" cy="12" r="1.4"/>', p: ['Inicio del arco', 'Punto por donde pasa', 'Fin del arco'] },
    curva: { n: 'Curva', k: 'SPL', i: '<path d="M3 16c4-14 7 6 10-3s5-7 8-6"/>', p: ['Primer punto de la curva', 'Siguiente punto · C cierra · Enter termina'] },
    muro: { n: 'Muro', k: 'MU', i: '<path d="M4 20V5h16M8.5 20V9.5H20"/><path d="M4 20h4.5M20 5v4.5"/>', p: ['Primer punto del muro', 'Siguiente punto o distancia · C cierra · Enter termina'] },
    cuarto: { n: 'Cuarto', k: 'CU', i: '<path d="M3 4h18v16H3zM6.5 7.5h11v9h-11z"/>', p: ['Primera esquina del cuarto', 'Esquina opuesta o medidas a ejes: 4,3'] },
    muroc: { n: 'Muro curvo', k: 'MC', i: '<path d="M3 19a13 13 0 0 1 18 0M6 21.5a9 9 0 0 1 12 0" transform="translate(0 -5)"/>', p: ['Inicio del muro curvo', 'Punto por donde pasa', 'Fin del muro curvo'] },
    puerta: { n: 'Puerta', k: 'P', i: '<path d="M4 20V5"/><path d="M4 5a15 15 0 0 1 15 15"/><path d="M2 20h3M19 20h3"/>', p: ['Señala el muro donde va la puerta · Espacio cambia la bisagra'] },
    ventana: { n: 'Ventana', k: 'V', i: '<path d="M2 9h20v6H2zM2 12h20"/>', p: ['Señala el muro donde va la ventana'] },
    sim: { n: 'Muebles', k: 'I', i: '<path d="M4 10h16v7H4zM6 10V7h12v3M5 17v2M19 17v2"/>', p: ['Señala dónde colocarlo · Espacio gira 90°'] },
    espacio: { n: 'Espacio', k: 'ES', i: '<path d="M4 4h16v16H4z" stroke-dasharray="3 2.5"/><path d="M9 15l3-7 3 7M10 13h4"/>', p: ['Toca dentro del cuarto para poner su nombre y su área'] },
    texto: { n: 'Texto', k: 'T', i: '<path d="M5 6V4.5h14V6M12 4.5V20M9 20h6"/>', p: ['Señala dónde va el texto'] },
    cota: { n: 'Cota', k: 'CO', i: '<path d="M3 6v12M21 6v12M3 12h18M6 9l-3 3 3 3M18 9l3 3-3 3"/>', p: ['Primer punto a acotar', 'Segundo punto', 'Posición de la línea de cota'] },
    medir: { n: 'Medir', k: 'DI', i: '<path d="M3 16L16 3l5 5L8 21zM7 12l2 2M10 9l2 2M13 6l2 2"/>', p: ['Primer punto', 'Segundo punto'] },
    mover: { n: 'Mover', k: 'M', i: '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>', p: ['Punto base', 'Punto de destino o desplazamiento: @2,0'], s: 1 },
    copiar: { n: 'Copiar', k: 'CP', i: '<path d="M9 9h11v11H9z"/><path d="M15 9V4H4v11h5"/>', p: ['Punto base', 'Destino de la copia · Enter termina'], s: 1 },
    girar: { n: 'Girar', k: 'RO', i: '<path d="M19 12a7 7 0 1 1-2.2-5.1"/><path d="M19 3v4.5h-4.5"/>', p: ['Punto base del giro', 'Ángulo en grados o dirección'], s: 1 },
    espejo: { n: 'Espejo', k: 'MI', i: '<path d="M12 3v18" stroke-dasharray="3 2.5"/><path d="M9 7v10l-6 0zM15 7v10l6 0z"/>', p: ['Primer punto del eje', 'Segundo punto del eje'], s: 1 },
    desfase: { n: 'Desfase', k: 'O', i: '<path d="M4 20V9a5 5 0 0 1 5-5h11M10 20v-7a3 3 0 0 1 3-3h7"/>', p: ['Señala la línea o el muro, del lado donde va la paralela'] },
    recortar: { n: 'Recortar', k: 'TR', i: '<circle cx="6" cy="6" r="2.6"/><circle cx="6" cy="18" r="2.6"/><path d="M8 8l12 10M8 16L20 6"/>', p: ['Toca el tramo que quieres quitar entre dos cruces'] },
    borrar: { n: 'Borrar', k: 'E', i: '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>', p: ['Toca lo que quieres borrar'] }
  };
  var GRUPOS = [['Vista', ['sel', 'mano']], ['Dibujo', ['linea', 'pl', 'rec', 'circ', 'arco', 'curva']], ['Construir', ['muro', 'cuarto', 'muroc', 'puerta', 'ventana', 'sim']], ['Anotar', ['espacio', 'texto', 'cota', 'medir']], ['Editar', ['mover', 'copiar', 'girar', 'espejo', 'desfase', 'recortar', 'borrar']]];
  var ALIAS = { LINEA: 'linea', POLILINEA: 'pl', PLINE: 'pl', RECTANGULO: 'rec', RECTANG: 'rec', CIRCULO: 'circ', CIRCLE: 'circ', ARCO: 'arco', ARC: 'arco', CURVA: 'curva', SPLINE: 'curva', MURO: 'muro', CUARTO: 'cuarto', PUERTA: 'puerta', VENTANA: 'ventana', BLOQUE: 'sim', INSERT: 'sim', MUEBLE: 'sim', MUEBLES: 'sim', MB: 'sim', ESPACIO: 'espacio', TEXTO: 'texto', DT: 'texto', COTA: 'cota', DIM: 'cota', DLI: 'cota', DAL: 'cota', DIST: 'medir', MOVER: 'mover', MOVE: 'mover', COPIAR: 'copiar', COPY: 'copiar', GIRAR: 'girar', GIRA: 'girar', ROTATE: 'girar', ESPEJO: 'espejo', MIRROR: 'espejo', DESFASE: 'desfase', EQDIST: 'desfase', OFFSET: 'desfase', RECORTAR: 'recortar', RECORTA: 'recortar', TRIM: 'recortar', BORRAR: 'borrar', BORRA: 'borrar', ERASE: 'borrar' };
  Object.keys(T).forEach(function (k) { ALIAS[T[k].k] = k; });
  var AUTO = { muro: 'A-MUROS', cuarto: 'A-MUROS', muroc: 'A-MUROS', puerta: 'A-PUERTAS-VENTANAS', ventana: 'A-PUERTAS-VENTANAS', espacio: 'A-TEXTO', texto: 'A-TEXTO', cota: 'A-COTAS', sim: 'A-MOBILIARIO' };
  var PUERTAS = { ab: 'Abatible', 'do': 'Doble', co: 'Corrediza', po: 'Portón', va: 'Vano sin puerta' };

  /* ---------- Ventana ---------- */
  function build() {
    dlg = document.createElement('dialog'); dlg.id = 'dlgBoceto'; dlg.className = 'bo'; dlg.setAttribute('aria-labelledby', 'boTit');
    dlg.innerHTML = '<div class="bo-in">' +
      '<header class="bo-hd"><img id="boLogo" alt="" width="34" height="30"><div class="bo-tt"><small>Crear boceto</small><h3 id="boTit"></h3></div>' +
      (window.BocetoVideo ? '<button type="button" class="bo-b bo-vid" id="boVid" title="Aprende a dibujar una casa completa, paso a paso" aria-label="Video capacitación">' + ic('<circle cx="12" cy="12" r="9"/><path d="M10 8.5l6 3.5-6 3.5z"/>') + '<span>Video capacitación</span></button>' : '') +
      '<label class="bo-f bo-nivel"><span>Nivel</span><select id="boNivel"></select></label><button type="button" class="bo-ib" id="boNivMas" title="Agregar nivel" aria-label="Agregar nivel">+</button>' +
      '<label class="bo-f"><span>Escala</span><select id="boEsc">' + M.ESCALAS.map(function (e) { return '<option value="' + e + '">1:' + e + '</option>'; }).join('') + '</select></label>' +
      '<div class="bo-ur"><button type="button" class="bo-ib" id="boUndo" title="Deshacer (Ctrl+Z)" aria-label="Deshacer">' + ic('<path d="M9 7L4 12l5 5M4 12h10a6 6 0 0 1 6 6"/>') + '</button><button type="button" class="bo-ib" id="boRedo" title="Rehacer (Ctrl+Y)" aria-label="Rehacer">' + ic('<path d="M15 7l5 5-5 5M20 12H10a6 6 0 0 0-6 6"/>') + '</button></div>' +
      '<div class="bo-ac"><button type="button" class="bo-b" id="boLam">' + ic('<path d="M4 4h16v16H4zM15 4v16M15 14h5"/>') + '<span>Lámina y exportar</span></button><button type="button" class="bo-b" id="boSave">' + ic('<path d="M5 3h11l3 3v15H5zM8 3v6h8V3M8 21v-7h8v7"/>') + '<span>Guardar</span></button><button type="button" class="bo-b oro" id="boUse">' + ic('<path d="M5 12l5 5L20 7"/>') + '<span></span></button></div>' +
      '<button type="button" class="bo-ib bo-x" id="boX" aria-label="Guardar y cerrar" title="Guardar y cerrar">×</button></header>' +
      '<nav class="bo-tools" aria-label="Herramientas">' + GRUPOS.map(function (g) { return '<div class="bo-g" role="group" aria-label="' + g[0] + '"><small>' + g[0] + '</small><div>' + g[1].map(function (k) { return '<button type="button" data-t="' + k + '" aria-pressed="false" title="' + T[k].n + ' (' + T[k].k + ')">' + ic(T[k].i) + '<span>' + T[k].n + '</span></button>'; }).join('') + '</div></div>'; }).join('') + '</nav>' +
      '<div class="bo-mid"><div class="bo-op" id="boOp"></div><div class="bo-st" id="boSt" tabindex="-1"><svg id="boSvg" role="application" aria-label="Área de dibujo"><g id="boW"></g><g id="boO"></g></svg>' +
      '<div class="bo-vz"><button type="button" class="bo-ib" data-z="1" aria-label="Acercar">+</button><button type="button" class="bo-ib" data-z="-1" aria-label="Alejar">−</button><button type="button" class="bo-ib" data-z="0" aria-label="Ver todo" title="Ver todo (Z)">' + ic('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>') + '</button><button type="button" class="bo-ib" id="boLuz" aria-label="Fondo claro u oscuro" title="Fondo claro u oscuro">' + ic('<circle cx="12" cy="12" r="8"/><path d="M12 4v16a8 8 0 0 0 0-16z" fill="currentColor"/>') + '</button></div>' +
      '<button type="button" class="bo-b bo-pt" id="boPt">' + ic('<path d="M12 3l9 5-9 5-9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5"/>') + '<span>Capas y muebles</span></button>' +
      '<div class="bo-vacio" id="boVacio"><b>Empieza tu boceto</b><p>Elige «Cuarto» y toca dos esquinas, o escribe las medidas: <kbd>4,3</kbd></p><div><button type="button" class="bo-b oro" data-ini="cuarto">Dibujar un cuarto</button><button type="button" class="bo-b" data-ini="ej">Ver un ejemplo</button></div></div>' +
      '<div class="bo-av" id="boAv" role="status" aria-live="polite"></div></div>' +
      '<div class="bo-cmd"><span id="boPr"></span><div class="bo-cl"><label class="bo-sr" for="boCmd">Comando, coordenada o distancia</label><input id="boCmd" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Comando, distancia o @x,y"><button type="button" class="bo-b" id="boOk">Terminar</button><button type="button" class="bo-b" id="boEsc2">Cancelar</button></div>' +
      '<div class="bo-tg"><button type="button" data-o="rej" title="Forzar cursor a la rejilla (F9)">REJILLA</button><button type="button" data-o="orto" title="Solo horizontal y vertical (F8)">ORTO</button><button type="button" data-o="ref" title="Referencia a objetos: extremos, medios, cruces (F3)">REFENT</button><button type="button" data-o="hoja" title="Mostrar el área de la hoja">HOJA</button><label class="bo-f"><span>Paso</span><select id="boPaso"><option value="0.01">1 cm</option><option value="0.05">5 cm</option><option value="0.1">10 cm</option><option value="0.25">25 cm</option><option value="0.5">50 cm</option><option value="1">1 m</option></select></label><output id="boXY">0.00, 0.00</output></div></div></div>' +
      '<aside class="bo-pn" id="boPn"><div class="bo-tabs" role="tablist"><button type="button" role="tab" data-p="capas" aria-selected="true">Capas</button><button type="button" role="tab" data-p="props" aria-selected="false">Propiedades</button><button type="button" role="tab" data-p="bloq" aria-selected="false">Muebles</button><button type="button" class="bo-ib bo-pc" id="boPc" aria-label="Cerrar panel">×</button></div><div class="bo-pb" id="boPb"></div></aside>' +
      '<section class="bo-lam" id="boL" hidden aria-label="Lámina y exportar"></section></div>';
    document.body.appendChild(dlg); eventos();
  }

  /* ---------- Estado ---------- */
  function vis() { return M.visibles(doc, lv); }
  function edit() { var L = {}; doc.capas.forEach(function (c) { if (c.lock) L[c.id] = 1; }); return vis().filter(function (e) { return !L[e.l]; }); }
  function porId(i) { return doc.ents.filter(function (e) { return e.i === i; })[0]; }
  function elegidas() { return S.sel.map(porId).filter(Boolean); }
  function ver() { S.n++; sucio = true; }
  function cambio(fn) {
    var a = JSON.stringify(doc); if (fn() === false) return false;
    hist.push(a); if (hist.length > 80) hist.shift(); fut = []; ver(); pinta(); panel(); return true;
  }
  function volver(de, a) { if (!de.length) return; a.push(JSON.stringify(doc)); doc = JSON.parse(de.pop()); lv = Math.min(lv, doc.niveles.length - 1); S.pts = []; S.sel = []; ver(); cab(); pinta(); panel(); }
  function agrega(e, capa) {
    e.i = doc.sig++; e.lv = lv; if (!e.l) e.l = capa || doc.capa; if (!doc.capas.some(function (c) { return c.id === e.l; })) e.l = doc.capa;
    var c = M.capa(doc, e.l); if (!c.on) { c.on = true; aviso('Se encendió la capa «' + c.n + '» para mostrar lo que dibujas.'); } if (e.p) e.p = e.p.map(r4); doc.ents.push(e); return e;
  }
  function capaDe(t, k) { var id = t === 'sim' && M.BLOQUES[k] && M.BLOQUES[k].l ? M.BLOQUES[k].l : AUTO[t]; return id && doc.capas.some(function (c) { return c.id === id; }) ? id : doc.capa; }
  // Puertas y ventanas que viven en estos muros
  function huecos(muros) { var H = M.tramos(muros); return deLv().filter(function (e) { return (e.t === 'door' || e.t === 'win') && M.anfitrion(e, H); }); }
  function deLv() { return M.deNivel(doc, lv); }
  function conHuecos(E) { var id = {}; E.forEach(function (e) { id[e.i] = 1; }); return E.concat(huecos(E.filter(function (e) { return e.t === 'wall'; })).filter(function (h) { return !id[h.i]; })); }
  function quita(E) { var id = {}; conHuecos(E).forEach(function (e) { id[e.i] = 1; }); doc.ents = doc.ents.filter(function (e) { return !id[e.i]; }); }
  function borraSel() { var E = elegidas(); if (!E.length) return; cambio(function () { quita(E); S.sel = []; }); aviso(E.length === 1 ? 'Se borró 1 objeto.' : 'Se borraron ' + E.length + ' objetos.'); }
  var avT; function aviso(s) { var a = $('#boAv'); a.textContent = s; a.classList.add('on'); clearTimeout(avT); avT = setTimeout(function () { a.classList.remove('on'); }, 3600); }

  /* ---------- Vista ---------- */
  function px(p) { return [p[0] * V.z + V.x, p[1] * V.z + V.y]; }
  function mt(x, y) { return [(x - V.x) / V.z, (y - V.y) / V.z]; }
  function tam() { var r = $('#boSt').getBoundingClientRect(); return [r.width, r.height]; }
  function ajusta() {
    var t = tam(), b = M.caja(vis(), doc.esc) || [0, -9, 12, 0], w = Math.max(2, b[2] - b[0]), h = Math.max(2, b[3] - b[1]);
    V.z = Math.max(4, Math.min(600, Math.min((t[0] - 90) / w, (t[1] - 90) / h))); V.x = t[0] / 2 - (b[0] + b[2]) / 2 * V.z; V.y = t[1] / 2 - (b[1] + b[3]) / 2 * V.z; vista();
  }
  function zoom(k, x, y) { var t = tam(); if (x == null) { x = t[0] / 2; y = t[1] / 2; } var p = mt(x, y); V.z = Math.max(2, Math.min(2500, V.z * k)); V.x = x - p[0] * V.z; V.y = y - p[1] * V.z; vista(); }
  function vista() {
    $('#boW').setAttribute('transform', 'translate(' + V.x.toFixed(2) + ' ' + V.y.toFixed(2) + ') scale(' + (V.z / 100).toFixed(5) + ')');
    var st = $('#boSt'), a = [0.1, 0.5, 1, 5, 10, 50].filter(function (s) { return s * V.z >= 9; })[0] || 100, m = a < 1 ? 1 : a * 5, A = a * V.z, B = m * V.z;
    st.style.backgroundSize = [B, B, A, A].map(function (v) { return v + 'px ' + v + 'px'; }).join(','); st.style.backgroundPosition = Array(4).fill(V.x + 'px ' + V.y + 'px').join(','); st.classList.toggle('sinrej', !O.rej); capaSup();
  }
  function pinta() {
    var E = vis(), o = { luz: O.luz, todos: deLv() }, h = '';
    if (lv > 0) h += '<g opacity=".22">' + M.aSvg(M.primitivas(doc, M.visibles(doc, lv - 1).filter(function (e) { return e.t === 'wall' || e.t === 'warc' || (e.t === 'sym' && /^(escalera|columna)/.test(e.k)); }), { luz: O.luz }), { k: 100, px: 1 }) + '</g>';
    $('#boW').innerHTML = h + M.aSvg(M.primitivas(doc, E, o), { k: 100, px: 1 });
    dlg.classList.toggle('luz', O.luz); $('#boVacio').hidden = doc.ents.length > 0 || S.t !== 'sel';
    $('#boUndo').disabled = !hist.length; $('#boRedo').disabled = !fut.length; vista();
  }
  /* Capa superior: hoja, selección, vista previa, referencias y cursor */
  function trazo(E, extra) { return '<g ' + (extra || '') + '>' + M.aSvg(M.primitivas(doc, E, { luz: O.luz, todos: deLv().concat(E) }), { k: V.z, x: V.x, y: V.y, px: 1 }) + '</g>'; }
  function capaSup() {
    if (!doc) return; var h = '', E = elegidas(), t = S.t;
    if (O.hoja) { var b = M.caja(vis(), doc.esc) || [0, -9, 12, 0], z = M.zona(M.HOJAS[doc.hoja]), k = doc.esc / 1000, c = px([(b[0] + b[2]) / 2 - z.w * k / 2, (b[1] + b[3]) / 2 - z.h * k / 2]), ok = M.cabe(doc, lv); h += '<rect x="' + c[0] + '" y="' + c[1] + '" width="' + z.w * k * V.z + '" height="' + z.h * k * V.z + '" class="bo-hoja' + (ok ? '' : ' no') + '"/><text x="' + (c[0] + 8) + '" y="' + (c[1] - 7) + '" class="bo-hojat' + (ok ? '' : ' no') + '">Hoja ' + M.HOJAS[doc.hoja].n + ' · 1:' + doc.esc + (ok ? '' : ' · el dibujo no cabe a esta escala') + '</text>'; }
    if (E.length && !(S.drag && S.drag.k === 'mv')) {
      E.forEach(function (e) { if (e.t === 'text' || e.t === 'room') { var q = M.cajaTexto(e, doc.esc), a = px([q[0], q[1]]), z2 = px([q[2], q[3]]); h += '<rect class="bo-sel" x="' + a[0] + '" y="' + a[1] + '" width="' + (z2[0] - a[0]) + '" height="' + (z2[1] - a[1]) + '"/>'; return; } M.tray(e).forEach(function (q) { h += '<path class="bo-sel" d="M' + q.map(function (p) { return px(p).join(' '); }).join('L') + '"/>'; }); });
      if (E.length <= 12) E.forEach(function (e) { asas(e).forEach(function (g) { var p = px(g.p); h += '<rect class="bo-asa" x="' + (p[0] - 4.5) + '" y="' + (p[1] - 4.5) + '" width="9" height="9"/>'; }); });
    }
    if (S.drag && S.drag.k === 'mv' && S.drag.on) h += trazo(S.drag.E.map(function (e) { return mv(e, S.drag.d); }), 'class="bo-pv"');
    if (S.drag && S.drag.k === 'asa' && S.cur) h += trazo([S.drag.g.set(S.cur)], 'class="bo-pv"');
    if (S.drag && S.drag.k === 'win') { var A = S.drag.a, B = S.raw, w = px(A), y = px(B); h += '<rect class="bo-win' + (B[0] < A[0] ? ' cr' : '') + '" x="' + Math.min(w[0], y[0]) + '" y="' + Math.min(w[1], y[1]) + '" width="' + Math.abs(w[0] - y[0]) + '" height="' + Math.abs(w[1] - y[1]) + '"/>'; }
    if (S.cur && t !== 'mano') {
      var P = previo(S.cur); if (P.length) h += trazo(P, 'class="bo-pv"');
      if (T[t].p.length > 1 && t !== 'sel' && S.pts.length) { var L = S.pts[S.pts.length - 1], a1 = px(L), b1 = px(S.cur); if (['girar', 'espejo', 'mover', 'copiar', 'medir', 'circ', 'arco', 'muroc', 'cota'].indexOf(t) >= 0) h += '<path class="bo-guia" d="M' + a1.join(' ') + 'L' + b1.join(' ') + '"/>'; h += rotulo(L, S.cur, b1); }
      if (t !== 'sel' && t !== 'borrar' && t !== 'recortar' && t !== 'desfase') { var q0 = px(S.cur); if (S.ref) h += marca(S.ref, q0); else h += '<path class="bo-cur" d="M' + (q0[0] - 14) + ' ' + q0[1] + 'h28M' + q0[0] + ' ' + (q0[1] - 14) + 'v28"/>'; }
    }
    $('#boO').innerHTML = h;
  }
  function rotulo(a, b, p) {
    var dx = b[0] - a[0], dy = a[1] - b[1], s = S.t === 'rec' || S.t === 'cuarto' ? n2(Math.abs(dx)) + ' × ' + n2(Math.abs(dy)) + ' m' : S.t === 'girar' ? Math.round(Math.atan2(dy, dx) * 1800 / Math.PI) / 10 + '°' : n2(M.dist(a, b)) + ' m  ' + Math.round(((Math.atan2(dy, dx) * 180 / Math.PI) + 360) % 360) + '°', w = s.length * 7 + 14;
    return '<g class="bo-rot"><rect x="' + (p[0] + 16) + '" y="' + (p[1] + 14) + '" width="' + w + '" height="22" rx="6"/><text x="' + (p[0] + 16 + w / 2) + '" y="' + (p[1] + 29) + '" text-anchor="middle">' + s + '</text></g>';
  }
  function marca(r, p) {
    var x = p[0], y = p[1], d = { extremo: 'M-6-6h12v12h-12z', medio: 'M0-7L7 6H-7z', centro: 'M6 0A6 6 0 1 1-6 0A6 6 0 1 1 6 0', cuadrante: 'M0-7L7 0L0 7L-7 0z', 'intersección': 'M-6-6L6 6M6-6L-6 6', perpendicular: 'M-6-6V6H6M-6 0H0V6', cercano: 'M-6-6H6L-6 6H6z' }[r.k];
    return '<g class="bo-ref" transform="translate(' + x + ' ' + y + ')"><path d="' + d + '"/><text x="11" y="-9">' + r.k + '</text></g>';
  }

  /* ---------- Vista previa y trazo por herramienta ---------- */
  function mv(e, d) { return M.transformar(e, function (p) { return [p[0] + d[0], p[1] + d[1]]; }, 0, null); }
  function giro(e, c, a) { return M.transformar(e, function (p) { var q = M.rot([p[0] - c[0], p[1] - c[1]], a); return [q[0] + c[0], q[1] + c[1]]; }, a, null); }
  function refl(e, a, b) { var g = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(2 * g), s = Math.sin(2 * g); return M.transformar(e, function (p) { var x = p[0] - a[0], y = p[1] - a[1]; return [a[0] + x * c + y * s, a[1] + x * s - y * c]; }, 0, g); }
  function hueco(p) { // puerta o ventana sobre el muro más cercano
    var H = M.tramos(vis()).filter(function (s) { return !s.arc; }), best = null, w = S.t === 'puerta' ? O.dw : O.ww;
    H.forEach(function (s) { var r = M.segDist(p, s.a, s.b); if (r.d < Math.max(s.e, 18 / V.z) && (!best || r.d < best.d)) best = { d: r.d, q: r.q, s: s }; });
    if (!best) return null; var s = best.s, L = M.dist(s.a, s.b), u = [(s.b[0] - s.a[0]) / L, (s.b[1] - s.a[1]) / L], t = M.dist(s.a, best.q); if (L < w + 0.05) return { corto: L };
    t = Math.max(w / 2 + 0.02, Math.min(L - w / 2 - 0.02, t)); if (O.rej && !S.ref) t = Math.max(w / 2, Math.min(L - w / 2, Math.round((t - w / 2) / O.paso) * O.paso + w / 2)); var a = Math.atan2(u[1], u[0]), lado = (p[0] - s.a[0]) * -u[1] + (p[1] - s.a[1]) * u[0] >= 0 ? 1 : -1;
    var e = { t: S.t === 'puerta' ? 'door' : 'win', x: s.a[0] + u[0] * t, y: s.a[1] + u[1] * t, a: a, w: w, e: s.e, l: capaDe(S.t), lv: lv, i: -1 }; if (e.t === 'door') { e.k = O.dk; e.hd = O.dhd; e.sd = O.dsd || lado; } return e;
  }
  /* Muebles: pieza elegida, medidas, muro cercano y repetición en fila */
  function propio(k) { var m = /^propio:(\d+)$/.exec(k); return m ? (doc.propios || [])[+m[1]] : null; }
  function bloque(k) { var q = propio(k); return q ? M.pieza({ k: 'propio', n: q.n, w: q.w, d: q.d, f: q.f }) : M.BLOQUES[k]; }
  function elige(k) { var b = bloque(k); if (!b) return; O.sym = k; O.sw = b.w; O.sd = b.d; O.rot = 0; O.sfx = 0; O.num = 1; O.sep = 0; pon('sim'); $('#boPn').classList.remove('ab'); }
  function vigente() { if (!propio(O.sym) && !M.BLOQUES[O.sym]) { O.sym = 'cama'; O.sw = M.BLOQUES.cama.w; O.sd = M.BLOQUES.cama.d; } } // deshacer puede quitar un mueble propio
  function piezas(p) {
    vigente(); var b = bloque(O.sym), q = propio(O.sym), n = O.num, largo = n * O.sw + (n - 1) * O.sep, s = b.m && O.pegar && S.mano ? alMuro(S.raw || p, largo) : null, a = s ? s.a : O.rot, c = s ? s.p : p, o = [], i;
    for (i = 0; i < n; i++) { var t = -largo / 2 + O.sw / 2 + i * (O.sw + O.sep), e = { t: 'sym', k: q ? 'propio' : O.sym, x: c[0] + Math.cos(a) * t, y: c[1] + Math.sin(a) * t, a: a, w: O.sw, d: O.sd }; if (q) { e.n = q.n; e.f = q.f; } if (O.sfx) e.fx = 1; o.push(e); }
    return o;
  }
  function alMuro(p, largo) { // respaldo contra el muro recto más cercano, sin meterse en los muros que topan con él
    var H = M.tramos(vis()).filter(function (s) { return !s.arc; }), best = null, c = Math.abs(Math.cos(O.rot)), k = Math.abs(Math.sin(O.rot)), W = c * largo + k * O.sd, D = c * O.sd + k * largo;
    H.forEach(function (s) { var r = M.segDist(p, s.a, s.b), h = r.d - s.e / 2; if (h < D / 2 + 0.35 && (!best || h < best.h)) best = { h: h, s: s }; });
    if (!best) return null; var s = best.s, L = M.dist(s.a, s.b), u = [(s.b[0] - s.a[0]) / L, (s.b[1] - s.a[1]) / L], n = [-u[1], u[0]], v = [p[0] - s.a[0], p[1] - s.a[1]]; if (v[0] * n[0] + v[1] * n[1] < 0) n = [-n[0], -n[1]];
    var t = v[0] * u[0] + v[1] * u[1], lo = 0, hi = L, g = s.e / 2;
    H.forEach(function (o) {
      if (o === s) return; var f = function (q) { var x = q[0] - s.a[0], y = q[1] - s.a[1]; return [x * u[0] + y * u[1], x * n[0] + y * n[1]]; }, a = f(o.a), b = f(o.b); if (Math.abs(a[0] - b[0]) > 0.03 || Math.max(a[1], b[1]) < g + 0.01 || Math.min(a[1], b[1]) > g + D) return;
      if (a[0] < t) lo = Math.max(lo, a[0] + o.e / 2); else hi = Math.min(hi, a[0] - o.e / 2);
    });
    if (hi - lo < W - 0.005) return null; if (O.rej && !S.ref) t = Math.round((t - lo - W / 2) / O.paso) * O.paso + lo + W / 2; t = Math.max(lo + W / 2, Math.min(hi - W / 2, t));
    return { p: [s.a[0] + u[0] * t + n[0] * (g + D / 2), s.a[1] + u[1] * t + n[1] * (g + D / 2)], a: Math.atan2(-n[0], n[1]) + O.rot };
  }
  function modoCota(a, b, p) { if (O.cm !== 'auto') return O.cm; var dx = Math.abs(a[0] - b[0]), dy = Math.abs(a[1] - b[1]); if (dx < 1e-3) return 'v'; if (dy < 1e-3) return 'h'; var x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]); if (p[0] >= x0 && p[0] <= x1 && (p[1] < y0 || p[1] > y1)) return 'h'; if (p[1] >= y0 && p[1] <= y1 && (p[0] < x0 || p[0] > x1)) return 'v'; return 'a'; }
  function hazCota(a, b, p) { var e = { t: 'dim', a: r4(a), b: r4(b), m: modoCota(a, b, p), o: 0 }; e.o = M.desfaseCota(e, p); return e; }
  function rect(a, b) { return [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]]; }
  function previo(p) {
    var t = S.t, q = S.pts, n = q.length, L = capaDe(t, O.sym), B = { lv: lv, i: -1, l: L }, mk = function (o) { return Object.assign(o, B); }, a;
    switch (t) {
      case 'linea': return n ? [mk({ t: 'pl', p: [q[n - 1], p] })] : [];
      case 'pl': return n ? [mk({ t: 'pl', p: q.concat([p]) })] : [];
      case 'curva': return n ? [mk({ t: 'sp', p: q.concat([p]) })] : [];
      case 'muro': return n && M.dist(q[n - 1], p) > 0.01 ? [mk({ t: 'wall', p: q.concat([p]), e: O.e })] : n > 1 ? [mk({ t: 'wall', p: q, e: O.e })] : [];
      case 'rec': return n ? [mk({ t: 'pl', p: rect(q[0], p), c: 1 })] : [];
      case 'cuarto': return n && Math.abs(p[0] - q[0][0]) > 0.05 && Math.abs(p[1] - q[0][1]) > 0.05 ? [mk({ t: 'wall', p: rect(q[0], p), c: 1, e: O.e })] : [];
      case 'circ': return n && M.dist(q[0], p) > 0.005 ? [mk({ t: 'circ', c: q[0], r: M.dist(q[0], p) })] : [];
      case 'arco': case 'muroc': a = n === 2 && M.arco3(q[0], q[1], p); return a ? [mk(Object.assign({ t: t === 'arco' ? 'arc' : 'warc', e: O.e }, a))] : [];
      case 'puerta': case 'ventana': a = hueco(S.raw || p); return a && !a.corto ? [a] : [];
      case 'sim': return piezas(p).map(mk);
      case 'espacio': return [mk({ t: 'room', x: p[0], y: p[1], n: O.room })];
      case 'texto': return [mk({ t: 'text', x: p[0], y: p[1], s: O.txt || 'Texto', mm: O.mm })];
      case 'cota': return n === 2 && M.dist(q[0], q[1]) > 0.001 ? [mk(hazCota(q[0], q[1], p))] : [];
      case 'mover': case 'copiar': return n ? conHuecos(elegidas()).map(function (e) { return mv(e, [p[0] - q[0][0], p[1] - q[0][1]]); }) : [];
      case 'girar': return n && M.dist(p, q[0]) > 0.01 ? conHuecos(elegidas()).map(function (e) { return giro(e, q[0], Math.atan2(p[1] - q[0][1], p[0] - q[0][0])); }) : [];
      case 'espejo': return n && M.dist(p, q[0]) > 0.01 ? conHuecos(elegidas()).map(function (e) { return refl(e, q[0], p); }) : [];
      case 'desfase': a = toca(S.raw); a = a && M.desfase(a, O.off, S.raw); return a ? [a] : [];
    }
    return [];
  }
  function toca(p) { var tol = (S.tactil ? 18 : 9) / V.z, best = null; edit().forEach(function (e) { var d = M.distancia(e, p, doc.esc); var k = d + (e.t === 'sym' ? tol * 0.4 : e.t === 'wall' || e.t === 'warc' ? tol * 0.2 : 0); if (d <= tol && (!best || k < best.k)) best = { e: e, k: k }; }); return best && best.e; }
  function punto(p) {
    var t = S.t, q = S.pts, n = q.length, e, a; p = r4(p);
    if (T[t].s && !S.sel.length) { e = toca(S.raw || p); if (e) { S.sel = [e.i]; aviso('Ahora indica el punto base.'); pinta(); pide(); panel(); } else aviso('Primero selecciona lo que quieres ' + T[t].n.toLowerCase() + '.'); return; }
    if (n && M.dist(q[n - 1], p) < 1e-4 && t !== 'cota') return;
    switch (t) {
      case 'linea': if (!n) { S.ini = p; q.push(p); } else { cambio(function () { agrega({ t: 'pl', p: [q[n - 1], p] }); }); S.pts = [p]; if (M.dist(p, S.ini) < 1e-4) S.pts = []; } break;
      case 'pl': case 'curva': case 'muro': if (n > 2 && M.dist(p, q[0]) < 1e-3) { cierra(); return; } q.push(p); break;
      case 'rec': case 'cuarto': if (!n) { q.push(p); break; } if (Math.abs(p[0] - q[0][0]) < 0.02 || Math.abs(p[1] - q[0][1]) < 0.02) return; cambio(function () { agrega(t === 'rec' ? { t: 'pl', p: rect(q[0], p), c: 1 } : { t: 'wall', p: rect(q[0], p), c: 1, e: O.e }, capaDe(t)); }); S.pts = []; break;
      case 'circ': if (!n) q.push(p); else { cambio(function () { agrega({ t: 'circ', c: q[0], r: M.dist(q[0], p) }); }); S.pts = []; } break;
      case 'arco': case 'muroc': if (n < 2) { q.push(p); break; } a = M.arco3(q[0], q[1], p); if (!a) { aviso('Los tres puntos están en línea recta. Elige otro punto final.'); return; } cambio(function () { agrega(Object.assign({ t: t === 'arco' ? 'arc' : 'warc' }, t === 'arco' ? {} : { e: O.e }, a), capaDe(t)); }); S.pts = []; break;
      case 'puerta': case 'ventana': e = hueco(S.raw && S.mano ? S.raw : p); if (!e) { aviso(M.tramos(vis()).some(function (s) { return !s.arc; }) ? 'Señala un muro recto para colocar la ' + t + '.' : 'Primero dibuja un muro: la ' + t + ' se coloca sobre él.'); return; } if (e.corto) { aviso('Ese muro mide ' + n2(e.corto) + ' m y no alcanza para la ' + t + '.'); return; } cambio(function () { var l = e.l; delete e.i; e.x = r4([e.x, 0])[0]; e.y = r4([e.y, 0])[0]; agrega(e, l); }); break;
      case 'sim': a = piezas(p); cambio(function () { a.forEach(function (o) { var q = r4([o.x, o.y]); o.x = q[0]; o.y = q[1]; agrega(o, capaDe(t, O.sym)); }); }); break;
      case 'espacio': cambio(function () { agrega({ t: 'room', x: p[0], y: p[1], n: O.room || 'Espacio', k: M.tipoEspacio(O.room) }, capaDe(t)); }); if (!M.espacioEn(M.espacios(deLv()), p)) aviso('Este punto no está dentro de un cuarto cerrado por muros: el área aparece al cerrarlo.'); break;
      case 'texto': if (!String(O.txt).trim()) { aviso('Escribe el texto en la barra de opciones.'); return; } cambio(function () { agrega({ t: 'text', x: p[0], y: p[1], s: String(O.txt).slice(0, 200), mm: O.mm, a: 0 }, capaDe(t)); }); break;
      case 'cota': if (n < 2) { if (n && M.dist(q[0], p) < 1e-3) return; q.push(p); break; } cambio(function () { agrega(hazCota(q[0], q[1], p), capaDe(t)); }); S.pts = []; break;
      case 'medir': if (!n) q.push(p); else { aviso('Distancia ' + n2(M.dist(q[0], p)) + ' m · ΔX ' + n2(Math.abs(p[0] - q[0][0])) + ' · ΔY ' + n2(Math.abs(p[1] - q[0][1]))); S.pts = []; } break;
      case 'mover': if (!n) q.push(p); else { aplica(function (e) { return mv(e, [p[0] - q[0][0], p[1] - q[0][1]]); }); pon('sel'); return; } break;
      case 'copiar': if (!n) q.push(p); else copia(function (e) { return mv(e, [p[0] - q[0][0], p[1] - q[0][1]]); }); break;
      case 'girar': if (!n) q.push(p); else { var g = Math.atan2(p[1] - q[0][1], p[0] - q[0][0]); aplica(function (e) { return giro(e, q[0], g); }); pon('sel'); return; } break;
      case 'espejo': if (!n) q.push(p); else { copia(function (e) { return refl(e, q[0], p); }); pon('sel'); return; } break;
      case 'desfase': e = toca(S.raw || p); if (!e) { aviso('Señala una línea, un círculo o un muro.'); return; } a = M.desfase(e, O.off, S.raw || p); if (!a) { aviso('A ese objeto no se le puede hacer desfase.'); return; } cambio(function () { delete a.i; agrega(a, e.l); }); break;
      case 'recortar': e = toca(S.raw || p); if (!e) return; a = M.recortar(e, S.raw || p, vis()); if (!a) { aviso('No hay cruces con otras líneas donde recortar.'); return; } cambio(function () { var H = e.t === 'wall' ? huecos([e]) : []; doc.ents = doc.ents.filter(function (x) { return x !== e; }); a.forEach(function (x) { agrega(x, e.l); }); var Tr = M.tramos(deLv()); doc.ents = doc.ents.filter(function (x) { return H.indexOf(x) < 0 || M.anfitrion(x, Tr); }); S.sel = []; }); break;
      case 'borrar': e = toca(S.raw || p); if (e) cambio(function () { quita([e]); S.sel = []; }); break;
    }
    pide(); capaSup();
  }
  function aplica(fn) { var E = conHuecos(elegidas()); cambio(function () { E.forEach(function (e) { var i = doc.ents.indexOf(e); doc.ents[i] = fn(e); }); }); }
  function copia(fn) { var E = conHuecos(elegidas()); cambio(function () { E.forEach(function (e) { var c = fn(e); delete c.i; agrega(c, e.l); }); }); }
  function termina() { // Enter: cierra el trazo en curso con lo que ya se marcó
    var t = S.t, q = S.pts; if ((t === 'pl' || t === 'curva' || t === 'muro') && q.length > 1) cambio(function () { agrega(t === 'pl' ? { t: 'pl', p: q } : t === 'curva' ? { t: 'sp', p: q } : { t: 'wall', p: q, e: O.e }, capaDe(t)); });
    S.pts = []; pide(); capaSup();
  }
  function cierra() { var t = S.t, q = S.pts; if (t === 'linea' && S.ini && q.length && M.dist(q[0], S.ini) > 1e-3) { cambio(function () { agrega({ t: 'pl', p: [q[0], S.ini] }); }); S.pts = []; } else if ((t === 'pl' || t === 'curva' || t === 'muro') && q.length > 2) { cambio(function () { agrega(t === 'muro' ? { t: 'wall', p: q, c: 1, e: O.e } : { t: t === 'pl' ? 'pl' : 'sp', p: q, c: 1 }, capaDe(t)); }); S.pts = []; } else { aviso('Marca al menos tres puntos para cerrar.'); return; } pide(); capaSup(); }
  function pon(t) {
    if (S.pts.length > 1) termina(); S.pts = []; S.drag = null; if (t !== 'sel' && t !== 'mano') S.ult = t; if (!T[t].s && t !== 'sel' && t !== 'mano') S.sel = [];
    if (T[t].s && !S.sel.length) aviso('Toca el objeto que quieres ' + T[t].n.toLowerCase() + ', o selecciónalo antes.');
    S.t = t; $$('[data-t]').forEach(function (b) { var on = b.dataset.t === t; b.setAttribute('aria-pressed', on); if (on && b.scrollIntoView && innerWidth < 900) b.scrollIntoView({ block: 'nearest', inline: 'center' }); });
    $('#boSt').dataset.t = t; opciones(); pide(); pinta(); if (t === 'sim') tab('bloq'); else panel();
  }
  function pide() { var P = T[S.t].p, n = Math.min(S.pts.length, P.length - 1); $('#boPr').innerHTML = '<b>' + T[S.t].n + '</b> ' + esc(T[S.t].s && !S.sel.length ? 'Toca el objeto' : P[n]); $('#boOk').hidden = !(S.pts.length && (['linea', 'pl', 'curva', 'muro', 'copiar'].indexOf(S.t) >= 0)); $('#boEsc2').hidden = S.t === 'sel' && !S.sel.length; }

  /* ---------- Asas de edición ---------- */
  function asas(e) {
    var c = function (fn) { return function (p) { var o = M.clone(e); fn(o, r4(p)); return o; }; };
    if (e.p) return e.p.map(function (q, i) { return { p: q, set: c(function (o, p) { o.p[i] = p; }) }; });
    if (e.t === 'circ') return [0, 1, 2, 3].map(function (i) { return { p: M.pol(e.c, e.r, i * Math.PI / 2), set: c(function (o, p) { o.r = Math.max(0.01, M.dist(p, e.c)); }) }; });
    if (e.t === 'arc' || e.t === 'warc') { var a = M.pol(e.c, e.r, e.a0), m = M.pol(e.c, e.r, (e.a0 + e.a1) / 2), b = M.pol(e.c, e.r, e.a1), f = function (k) { return c(function (o, p) { var g = M.arco3(k ? a : p, k === 1 ? p : m, k === 2 ? p : b); if (g) Object.assign(o, g); }); }; return e.a1 - e.a0 > 6.28 ? [] : [{ p: a, set: f(0) }, { p: m, set: f(1) }, { p: b, set: f(2) }]; }
    if (e.t === 'dim') { var D = M.cota(e); return [{ p: e.a, set: c(function (o, p) { o.a = p; }) }, { p: e.b, set: c(function (o, p) { o.b = p; }) }, { p: M.mid(D.p, D.q), set: c(function (o, p) { o.o = M.desfaseCota(o, p); }) }]; }
    return [];
  }
  // Las puertas y ventanas siguen al muro cuando se estira
  function sigue(antes, ahora) {
    if (antes.t !== 'wall') return; var A = M.tramos([antes]), B = M.tramos([ahora]); if (A.length !== B.length) return;
    huecos([antes]).forEach(function (h) { var x = M.anfitrion(h, A), s = B[A.indexOf(x.s)], L = M.dist(s.a, s.b), k = M.dist(x.s.a, s.a) > 1e-6 && M.dist(x.s.b, s.b) < 1e-6 ? L - (x.L - x.t) : x.t, u = [(s.b[0] - s.a[0]) / L, (s.b[1] - s.a[1]) / L]; k = Math.max(Math.min(h.w / 2, L / 2), Math.min(L - Math.min(h.w / 2, L / 2), k)); h.x = s.a[0] + u[0] * k; h.y = s.a[1] + u[1] * k; h.a = Math.atan2(u[1], u[0]); });
  }

  /* ---------- Cursor: referencias → orto → rejilla ---------- */
  function precisa(p, desde, sin) {
    S.ref = null;
    if (O.ref) { var r = M.referencias(vis().filter(function (e) { return !sin || sin.indexOf(e.i) < 0; }), p, (S.tactil ? 20 : 11) / V.z, desde); if (S.pts.length > 1) S.pts.slice(0, -1).forEach(function (q) { var d = M.dist(q, p); if (d < 11 / V.z && (!r || d < r.s)) r = { p: q, k: 'extremo', s: d }; }); if (r && !(r.k === 'cercano' && ['linea', 'pl', 'muro', 'cota', 'medir', 'arco', 'muroc', 'curva', 'circ', 'rec', 'cuarto'].indexOf(S.t) < 0)) { S.ref = r; return r.p; } }
    if (O.orto !== !!S.shift && desde && ['rec', 'cuarto', 'cota', 'puerta', 'ventana'].indexOf(S.t) < 0) p = Math.abs(p[0] - desde[0]) >= Math.abs(p[1] - desde[1]) ? [red(p[0]), desde[1]] : [desde[0], red(p[1])]; else if (O.rej) p = [red(p[0]), red(p[1])];
    return p;
  }
  function red(v) { return O.rej ? Math.round(v / O.paso) * O.paso : v; }
  function base() { return S.t === 'linea' || S.pts.length ? S.pts[S.pts.length - 1] : null; }
  function mueve(x, y) { S.raw = mt(x, y); S.cur = S.t === 'sel' ? S.raw : precisa(S.raw, base()); if (S.t === 'sel' && !S.drag) S.ref = null; $('#boXY').textContent = n2(S.cur[0]) + ', ' + n2(-S.cur[1]); }

  /* ---------- Línea de comandos ---------- */
  function comando(s) {
    s = String(s || '').trim(); if (!s) { if (S.pts.length) termina(); else if (S.t === 'sel') pon(S.ult); else pon('sel'); return; }
    var B = base() || (S.t === 'circ' && S.pts[0]) || null, u = s.toUpperCase(), m, p;
    if ((m = /^([@#]?)\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)$/.exec(s))) { var x = num(m[2]), y = num(m[3]); p = m[1] === '#' || !B ? [x, -y] : [B[0] + x, B[1] - y]; if (!B && m[1] === '@' && S.cur) p = [S.cur[0] + x, S.cur[1] - y]; dicta(p); return; }
    if ((m = /^@?\s*(-?[\d.]+)\s*<\s*(-?[\d.]+)$/.exec(s))) { if (!B) { aviso('Primero marca un punto de inicio.'); return; } var a = num(m[2]) * Math.PI / 180; dicta([B[0] + num(m[1]) * Math.cos(a), B[1] - num(m[1]) * Math.sin(a)]); return; }
    if (/^-?[\d.]+$/.test(s)) {
      var v = num(s); if (!isFinite(v)) return; if (S.t === 'desfase') { if (v > 0) { O.off = v; opciones(); aviso('Desfase de ' + n2(v) + ' m.'); } return; }
      if (S.t === 'girar' && S.pts.length) { var g = -v * Math.PI / 180, c = S.pts[0]; aplica(function (e) { return giro(e, c, g); }); pon('sel'); return; }
      if (!B) { aviso('Primero marca un punto de inicio y luego escribe la distancia.'); return; }
      var d = S.raw ? [S.cur[0] - B[0], S.cur[1] - B[1]] : [1, 0], L = Math.hypot(d[0], d[1]); if (L < 1e-6) { d = [1, 0]; L = 1; } dicta([B[0] + d[0] / L * v, B[1] + d[1] / L * v]); return;
    }
    if ((u === 'C' || u === 'CERRAR') && S.pts.length && ['linea', 'pl', 'curva', 'muro'].indexOf(S.t) >= 0) { cierra(); return; }
    if (u === 'U') { volver(hist, fut); return; } if (u === 'Z' || u === 'ZE') { ajusta(); return; } if (u === 'BORRA' || u === 'E' || u === 'ERASE') { if (S.sel.length) { borraSel(); return; } }
    if (ALIAS[u]) { pon(ALIAS[u]); return; } aviso('No conozco el comando «' + s + '». Prueba con L, PL, C, A, MU, P, V, CO o TR.');
  }
  function dicta(p) { if (!isFinite(p[0]) || !isFinite(p[1]) || Math.abs(p[0]) > 5000 || Math.abs(p[1]) > 5000) { aviso('Esa coordenada no es válida.'); return; } S.raw = p; S.mano = false; S.cur = p; if (S.t === 'sel' || S.t === 'mano') { aviso('Elige primero una herramienta de dibujo.'); return; } punto(p); }

  /* ---------- Barra de opciones ---------- */
  function sel(id, o, v) { return '<select id="' + id + '">' + o.map(function (q) { return '<option value="' + esc(q[0]) + '"' + (String(q[0]) === String(v) ? ' selected' : '') + '>' + esc(q[1]) + '</option>'; }).join('') + '</select>'; }
  function campo(id, n, v, st, mn) { return '<label class="bo-f"><span>' + n + '</span><input id="' + id + '" type="number" step="' + (st || 0.01) + '" min="' + (mn == null ? 0.01 : mn) + '" value="' + v + '" inputmode="decimal"></label>'; }
  function opciones() {
    var t = S.t, h = '', c = doc.capas.map(function (c) { return [c.id, c.n]; });
    if (t === 'muro' || t === 'cuarto' || t === 'muroc') h = campo('opE', 'Espesor (m)', O.e) + '<div class="bo-ch">' + [0.1, 0.12, 0.15, 0.2, 0.3].map(function (v) { return '<button type="button" data-e="' + v + '" aria-pressed="' + (v === O.e) + '">' + v * 100 + ' cm</button>'; }).join('') + '</div>';
    else if (t === 'puerta') h = campo('opDw', 'Ancho (m)', O.dw) + '<label class="bo-f"><span>Tipo</span>' + sel('opDk', Object.keys(PUERTAS).map(function (k) { return [k, PUERTAS[k]]; }), O.dk) + '</label><button type="button" class="bo-b" id="opHd">Cambiar bisagra</button>';
    else if (t === 'ventana') h = campo('opWw', 'Ancho (m)', O.ww) + '<div class="bo-ch">' + [0.6, 0.9, 1.2, 1.5, 2, 3].map(function (v) { return '<button type="button" data-ww="' + v + '" aria-pressed="' + (v === O.ww) + '">' + v + '</button>'; }).join('') + '</div>';
    else if (t === 'texto') h = '<label class="bo-f bo-gr"><span>Texto</span><input id="opTx" maxlength="200" value="' + esc(O.txt) + '"></label>' + campo('opMm', 'Alto en papel (mm)', O.mm, 0.5, 1);
    else if (t === 'espacio') h = '<label class="bo-f bo-gr"><span>Nombre</span><input id="opRo" list="boEspL" maxlength="40" value="' + esc(O.room) + '"></label><datalist id="boEspL">' + Object.keys(M.ESPACIOS).map(function (k) { return '<option value="' + esc(k) + '">'; }).join('') + '</datalist><div class="bo-ch">' + ['Sala', 'Comedor', 'Cocina', 'Recámara', 'Baño', 'Cochera'].map(function (k) { return '<button type="button" data-ro="' + k + '" aria-pressed="' + (k === O.room) + '">' + k + '</button>'; }).join('') + '</div>';
    else if (t === 'sim') {
      vigente(); var b = bloque(O.sym), V0 = b.v || [], iv = -1; V0.forEach(function (q, i) { if (q[1] === O.sw && q[2] === O.sd) iv = i; });
      h = '<b class="bo-mn">' + esc(b.n) + '</b>' + (V0.length ? '<label class="bo-f"><span>Medida</span>' + sel('opMv', (iv < 0 ? [[-1, 'A mi medida']] : []).concat(V0.map(function (q, i) { return [i, q[0]]; })), iv) + '</label>' : '') + campo('opSw', 'Ancho', O.sw, 0.05) + campo('opSd', 'Fondo', O.sd, 0.05) + '<button type="button" class="bo-b" id="opRt">Girar 90°</button><button type="button" class="bo-b" id="opFx" aria-pressed="' + !!O.sfx + '">Voltear</button>' +
        (b.m ? '<button type="button" class="bo-b" id="opPg" aria-pressed="' + O.pegar + '" title="Acomoda el respaldo contra el muro más cercano">Pegar al muro</button>' : '') + campo('opNu', 'En fila', O.num, 1, 1) + (O.num > 1 ? campo('opSe', 'Separación', O.sep, 0.05, 0) : '');
    }
    else if (t === 'cota') h = '<label class="bo-f"><span>Dirección</span>' + sel('opCm', [['auto', 'Automática'], ['h', 'Horizontal'], ['v', 'Vertical'], ['a', 'Alineada']], O.cm) + '</label><button type="button" class="bo-b" id="opAu">Acotar todos los muros</button>';
    else if (t === 'desfase') h = campo('opOf', 'Distancia (m)', O.off);
    else if (['linea', 'pl', 'rec', 'circ', 'arco', 'curva'].indexOf(t) >= 0) h = '<label class="bo-f"><span>Capa</span>' + sel('opCa', c, doc.capa) + '</label>';
    else if (t === 'sel') h = '<button type="button" class="bo-b" id="opTo">Seleccionar todo</button><button type="button" class="bo-b" id="opAu">Acotar todos los muros</button><span class="bo-tx">Mayús suma a la selección · Supr borra</span>';
    else h = '<span class="bo-tx">' + esc(T[t].p[0]) + '</span>';
    $('#boOp').innerHTML = h;
  }

  /* ---------- Panel: capas, propiedades y bloques ---------- */
  var pes = 'capas'; function tab(k) { pes = k; $$('.bo-tabs [data-p]').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.p === k); }); panel(); }
  function panel() { var b = $('#boPb'), y = b.scrollTop, fb = document.activeElement && document.activeElement.id === 'mbQ'; b.innerHTML = pes === 'capas' ? pCapas() : pes === 'props' ? pProps() : pBloques(); b.scrollTop = y; if (fb && $('#mbQ')) $('#mbQ').focus(); }
  function pCapas() {
    var n = {}; doc.ents.forEach(function (e) { n[e.l] = (n[e.l] || 0) + 1; });
    return '<p class="bo-nt">Lo que dibujas entra en la capa marcada. Muros, puertas, cotas y muebles van solos a la suya.</p>' + (doc.capa === 'A-MOBILIARIO' ? '<button type="button" class="bo-b oro" id="boMb">Agregar muebles</button>' : '') + '<ul class="bo-cp">' + doc.capas.map(function (c, i) {
      return '<li class="' + (c.id === doc.capa ? 'on' : '') + (c.on ? '' : ' off') + '" data-c="' + i + '"><label class="bo-rd"><input type="radio" name="boCapa" value="' + i + '"' + (c.id === doc.capa ? ' checked' : '') + ' aria-label="Dibujar en ' + esc(c.n) + '"></label><input type="color" data-k="c" value="' + (c.c === 'auto' ? (O.luz ? '#18202b' : '#f3f5f7') : c.c) + '" aria-label="Color de ' + esc(c.n) + '"><input class="bo-cn" data-k="n" maxlength="40" value="' + esc(c.n) + '" aria-label="Nombre de la capa"><small>' + (n[c.id] || 0) + '</small><button type="button" class="bo-ib" data-k="on" aria-pressed="' + c.on + '" title="' + (c.on ? 'Ocultar' : 'Mostrar') + '" aria-label="' + (c.on ? 'Ocultar ' : 'Mostrar ') + esc(c.n) + '">' + ic(c.on ? '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/>' : '<path d="M4 4l16 16M9.5 5.8A10 10 0 0 1 12 5.500c6.400 0 10 6.500 10 6.500a17 17 0 0 1-3 3.700M6 7.500A17 17 0 0 0 2 12s3.600 6.500 10 6.500a10 10 0 0 0 4-.8"/>') + '</button><button type="button" class="bo-ib" data-k="lock" aria-pressed="' + c.lock + '" title="' + (c.lock ? 'Desbloquear' : 'Bloquear') + '" aria-label="' + (c.lock ? 'Desbloquear ' : 'Bloquear ') + esc(c.n) + '">' + ic(c.lock ? '<path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>' : '<path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 6.800-1.200"/>') + '</button></li>';
    }).join('') + '</ul><div class="bo-row"><button type="button" class="bo-b" id="boCMas">+ Nueva capa</button><button type="button" class="bo-b" id="boCDel">Eliminar capa</button></div>' + (function () { var c = M.capa(doc, doc.capa); return '<div class="bo-ed"><b>' + esc(c.n) + '</b><small>En AutoCAD: ' + esc(c.id) + '</small><div class="bo-row"><label class="bo-f"><span>Grosor (mm)</span>' + sel('boCw', [0.13, 0.18, 0.2, 0.25, 0.35, 0.4, 0.5, 0.7, 1].map(function (v) { return [v, v.toFixed(2)]; }), c.w) + '</label><label class="bo-f"><span>Línea</span>' + sel('boCd', [[0, 'Continua'], [1, 'Discontinua']], c.dash ? 1 : 0) + '</label></div></div>'; })() +
      '<div class="bo-ed"><b>Nivel</b><label class="bo-f"><span>Nombre</span><input id="boNn" maxlength="30" value="' + esc(doc.niveles[lv]) + '"></label><div class="bo-row">' + (lv ? '<button type="button" class="bo-b" id="boNc">Copiar muros de abajo</button>' : '') + (doc.niveles.length > 1 && lv === doc.niveles.length - 1 ? '<button type="button" class="bo-b" id="boNd">Eliminar nivel</button>' : '') + '</div></div>';
  }
  var NOM = { pl: 'Línea', circ: 'Círculo', arc: 'Arco', sp: 'Curva', wall: 'Muro', warc: 'Muro curvo', door: 'Puerta', win: 'Ventana', dim: 'Cota', text: 'Texto', room: 'Espacio', sym: 'Bloque' };
  function largo(e) { var s = 0; M.tray(e).slice(0, 1).forEach(function (q) { for (var i = 1; i < q.length; i++) s += M.dist(q[i - 1], q[i]); }); return e.t === 'circ' ? 2 * Math.PI * e.r : e.t === 'arc' || e.t === 'warc' ? e.r * (e.a1 - e.a0) : s; }
  function pProps() {
    var E = elegidas(); if (!E.length) { var R = M.resumen(doc, lv), t = 0; R.forEach(function (r) { t += r.m2; }); return '<p class="bo-nt">Selecciona un objeto para ver y cambiar sus medidas.</p><div class="bo-ed"><b>' + esc(doc.niveles[lv]) + '</b>' + (R.length ? '<dl class="bo-dl">' + R.map(function (r) { return '<dt>' + esc(r.n) + '</dt><dd>' + n2(r.m2) + ' m²</dd>'; }).join('') + '<dt><b>Área útil total</b></dt><dd><b>' + n2(t) + ' m²</b></dd></dl>' : '<small>Cierra un cuarto con muros para ver su área.</small>') + '</div>' + listaMuebles(); }
    var e = E[0], uno = E.length === 1, h = '<div class="bo-ed"><b>' + (uno ? esc(e.t === 'sym' ? M.pieza(e).n : e.t === 'pl' && (e.p.length > 2) ? 'Polilínea' : NOM[e.t]) : E.length + ' objetos') + '</b>', mis = E.every(function (x) { return x.t === e.t; });
    h += '<label class="bo-f"><span>Capa</span>' + sel('prL', (E.every(function (x) { return x.l === e.l; }) ? [] : [['', 'Varias']]).concat(doc.capas.map(function (c) { return [c.id, c.n]; })), E.every(function (x) { return x.l === e.l; }) ? e.l : '') + '</label>';
    if (mis && (e.t === 'wall' || e.t === 'warc')) h += campo('prE', 'Espesor (m)', e.e); if (mis && (e.t === 'door' || e.t === 'win')) h += campo('prW', 'Ancho (m)', e.w);
    if (mis && e.t === 'door') h += '<label class="bo-f"><span>Tipo</span>' + sel('prK', Object.keys(PUERTAS).map(function (k) { return [k, PUERTAS[k]]; }), e.k) + '</label><div class="bo-row"><button type="button" class="bo-b" data-pr="hd">Cambiar bisagra</button><button type="button" class="bo-b" data-pr="sd">Abrir al otro lado</button></div>';
    if (uno && e.t === 'circ') h += campo('prR', 'Radio (m)', Math.round(e.r * 1000) / 1000); if (uno && e.t === 'sym') h += '<div class="bo-row">' + campo('prSw', 'Ancho (m)', e.w) + campo('prSd', 'Fondo (m)', e.d) + '</div>' + (M.BLOQUES[e.k] ? '' : '<label class="bo-f"><span>Nombre</span><input id="prT" maxlength="40" value="' + esc(e.n) + '"></label>');
    if (uno && (e.t === 'text' || e.t === 'room')) h += '<label class="bo-f"><span>' + (e.t === 'room' ? 'Nombre' : 'Texto') + '</span><input id="prT" maxlength="200" value="' + esc(e.t === 'room' ? e.n : e.s) + '"></label>'; if (mis && (e.t === 'text' || e.t === 'room')) h += campo('prM', 'Alto en papel (mm)', e.mm || (e.t === 'room' ? 3 : 2.5), 0.5, 1);
    if (uno && ['pl', 'wall', 'arc', 'warc', 'circ', 'sp'].indexOf(e.t) >= 0) h += '<dl class="bo-dl"><dt>' + (e.t === 'circ' || (e.c && !Array.isArray(e.c)) ? 'Perímetro' : 'Longitud') + '</dt><dd>' + n2(largo(e)) + ' m</dd>' + (e.t === 'pl' && e.c ? '<dt>Área</dt><dd>' + n2(Math.abs(M.area(e.p))) + ' m²</dd>' : e.t === 'circ' ? '<dt>Área</dt><dd>' + n2(Math.PI * e.r * e.r) + ' m²</dd>' : '') + '</dl>';
    h += '</div><div class="bo-acs"><button type="button" class="bo-b" data-ir="mover">Mover</button><button type="button" class="bo-b" data-ir="copiar">Copiar</button><button type="button" class="bo-b" data-pr="g90">Girar 90°</button><button type="button" class="bo-b" data-ir="espejo">Espejo</button>' + (E.every(function (x) { return x.t === 'sym'; }) ? '<button type="button" class="bo-b" data-pr="fx">Voltear</button>' : '') + (E.some(function (x) { return ['pl', 'arc', 'circ', 'sp'].indexOf(x.t) >= 0; }) ? '<button type="button" class="bo-b oro" data-pr="muro">Convertir a muro</button>' : '') + '<button type="button" class="bo-b mal" data-pr="del">Borrar</button></div>'; return h;
  }
  /* Catálogo de muebles y símbolos: búsqueda, espacio y piezas propias */
  function llano(t) { return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  var minis = {}, hojaMini = null;
  function mini(k, b, e) {
    if (k && minis[k]) return minis[k]; if (!hojaMini) { hojaMini = M.nuevo(); hojaMini.esc = 1; }
    var P = M.primitivas(hojaMini, [Object.assign({ t: 'sym', x: 0, y: 0, a: 0, w: b.w, d: b.d, l: b.l || 'A-MOBILIARIO' }, e || { k: k })], { luz: false }), h = '<svg viewBox="-27 -27 54 54" aria-hidden="true">' + M.aSvg(P, { k: 44 / Math.max(b.w, b.d), kw: 5 }) + '</svg>'; if (k) minis[k] = h; return h;
  }
  function ficha(k, b, img) { return '<button type="button" data-b="' + k + '" aria-pressed="' + (S.t === 'sim' && O.sym === k) + '">' + img + '<span>' + esc(b.n) + '</span><small>' + n2(b.w) + ' × ' + n2(b.d) + '</small></button>'; }
  function lista() {
    var q = llano(S.busca || '').split(/\s+/).filter(Boolean), g = {}, h = '', n = 0, va = function (t) { t = llano(t); return q.every(function (w) { return t.indexOf(w) >= 0; }); };
    var mios = (doc.propios || []).map(function (p, i) { return { p: p, i: i }; }).filter(function (o) { return va(o.p.n) && (!S.grupo || S.grupo === 'mios'); });
    if (mios.length) h += '<h4 class="bo-h4">Mis muebles</h4><div class="bo-bl">' + mios.map(function (o) { n++; var b = bloque('propio:' + o.i); return '<div class="bo-mio">' + ficha('propio:' + o.i, b, mini('', b, { k: 'propio', n: o.p.n, f: o.p.f })) + '<button type="button" class="bo-mx" data-bx="' + o.i + '" aria-label="Quitar ' + esc(o.p.n) + ' de mis muebles" title="Quitar de la lista">×</button></div>'; }).join('') + '</div>';
    Object.keys(M.BLOQUES).forEach(function (k) { var b = M.BLOQUES[k]; if ((!S.grupo || S.grupo === b.g) && va(b.n + ' ' + b.g + ' ' + (b.s || ''))) (g[b.g] = g[b.g] || []).push(k); });
    (M.ESPACIOS_MUEBLE || Object.keys(g)).forEach(function (t) { if (g[t]) h += '<h4 class="bo-h4">' + t + '</h4><div class="bo-bl">' + g[t].map(function (k) { n++; return ficha(k, M.BLOQUES[k], mini(k, M.BLOQUES[k])); }).join('') + '</div>'; });
    return n ? h : '<p class="bo-nt">' + (S.grupo === 'mios' && !q.length ? 'Todavía no creas muebles propios.' : 'No encontré ese mueble.') + ' Créalo con «Mueble a mi medida».</p>';
  }
  function pBloques() {
    var G = M.ESPACIOS_MUEBLE || []; return '<div class="bo-mb"><input id="mbQ" type="search" placeholder="Buscar: cama, sofá, silla…" aria-label="Buscar muebles" autocomplete="off" value="' + esc(S.busca || '') + '"><select id="mbG" aria-label="Espacio">' + [['', 'Todos los espacios'], ['mios', 'Mis muebles']].concat(G.map(function (t) { return [t, t]; })).map(function (o) { return '<option value="' + o[0] + '"' + ((S.grupo || '') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="bo-b" id="mbNv" aria-expanded="' + !!S.propio + '">+ Mueble a mi medida</button></div>' +
      (S.propio ? '<div class="bo-ed"><label class="bo-f"><span>Nombre</span><input id="mbN" maxlength="40" placeholder="Ej. Barra de café" value="' + esc(S.busca || '') + '"></label><div class="bo-row">' + campo('mbW', 'Ancho (m)', 1.2, 0.05) + campo('mbD', 'Fondo (m)', 0.6, 0.05) + '</div><label class="bo-f"><span>Forma</span>' + sel('mbF', [['r', 'Rectangular'], ['c', 'Redonda'], ['l', 'En L']], 'r') + '</label><button type="button" class="bo-b oro" id="mbOk">Crear y colocar</button></div>' : '') + '<div class="bo-ml" id="mbL">' + lista() + '</div>';
  }
  function creaPropio() {
    var n = $('#mbN').value.trim(), w = num($('#mbW').value), d = num($('#mbD').value), f = $('#mbF').value; if (!n) { aviso('Escribe el nombre del mueble.'); $('#mbN').focus(); return; } if (!(w >= 0.05 && w <= 50 && d >= 0.05 && d <= 50)) { aviso('El ancho y el fondo van de 0.05 a 50 m.'); return; }
    if ((doc.propios || []).length >= 40) { aviso('Ya tienes 40 muebles propios. Quita alguno de la lista para agregar otro.'); return; }
    cambio(function () { doc.propios = (doc.propios || []).concat([{ n: n, w: w, d: d, f: f }]); }); S.propio = false; S.busca = ''; elige('propio:' + (doc.propios.length - 1)); $('#boSt').focus();
  }
  function listaMuebles() {
    var c = {}, k = []; deLv().filter(M.mueble).forEach(function (e) { var n = M.pieza(e).n; if (!c[n]) { c[n] = 0; k.push(n); } c[n]++; }); if (!k.length) return '';
    return '<div class="bo-ed"><b>Muebles del nivel</b><dl class="bo-dl">' + k.sort().map(function (n) { return '<dt>' + esc(n) + '</dt><dd>' + c[n] + '</dd>'; }).join('') + '</dl></div>';
  }

  /* ---------- Lámina y exportación ---------- */
  function anchoTxt() { var g = document.createElement('canvas').getContext('2d'); return function (s, b) { g.font = (b ? 'bold ' : '') + '100px Helvetica, Arial, sans-serif'; return g.measureText(s).width / 100; }; }
  function baja(data, tipo, ext) { var a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: tipo })); a.download = 'boceto-' + [doc.meta.proyecto || 'proyecto', doc.niveles[lv]].map(function (s) { return M.idCapa(s).toLowerCase(); }).join('-') + '.' + ext; dlg.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); }
  function imagen(svg, w, tipo, q) { return new Promise(function (ok, ko) { var u = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })), im = new Image(); im.onload = function () { var c = document.createElement('canvas'), H = M.HOJAS[doc.hoja]; c.width = w; c.height = Math.round(w * H.h / H.w); var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(tipo === 'canvas' ? c : c.toDataURL(tipo, q)); }; im.onerror = function () { URL.revokeObjectURL(u); ko(new Error('imagen')); }; im.src = svg ? u : ''; }); }
  function lamina() {
    if (!vis().length) { aviso('Dibuja algo antes de generar la lámina.'); return; } if (S.pts.length) termina();
    var L = $('#boL'), m = doc.meta, f = function (k, n, ph) { return '<label class="bo-f"><span>' + n + '</span><input data-m="' + k + '" maxlength="60" value="' + esc(m[k] || '') + '" placeholder="' + ph + '"></label>'; };
    L.innerHTML = '<div class="bo-lh"><h4>Lámina y exportar</h4><button type="button" class="bo-ib" id="laX" aria-label="Volver al dibujo">×</button></div><div class="bo-lg"><div class="bo-lp" id="laP"></div><div class="bo-lf"><div class="bo-row"><label class="bo-f"><span>Hoja</span>' + sel('laH', Object.keys(M.HOJAS).map(function (k) { return [k, M.HOJAS[k].n]; }), doc.hoja) + '</label><label class="bo-f"><span>Escala</span>' + sel('laE', M.ESCALAS.map(function (e) { return [e, '1:' + e]; }), doc.esc) + '</label></div><p class="bo-nt" id="laA" role="status"></p>' +
      f('proyecto', 'Proyecto', 'Nombre del proyecto') + f('titulo', 'Plano', 'Boceto arquitectónico') + f('cliente', 'Cliente', 'Nombre del cliente') + '<div class="bo-row">' + f('dibujo', 'Dibujó', 'Tu nombre') + f('clave', 'Clave', 'BO-0' + (lv + 1)) + '</div>' +
      '<div class="bo-ex"><button type="button" class="bo-b oro" data-x="pdf"><b>PDF</b><small>A escala, para imprimir' + (doc.niveles.length > 1 ? ' (todos los niveles)' : '') + '</small></button>' + (op.aDxf ? '<button type="button" class="bo-b" data-x="dxf"><b>AutoCAD · DXF</b><small>1:1 en metros, con capas</small></button>' : '') + '<button type="button" class="bo-b" data-x="png"><b>PNG</b><small>Imagen para compartir</small></button><button type="button" class="bo-b" data-x="svg"><b>SVG</b><small>Vectorial editable</small></button></div></div></div>';
    L.hidden = false; verLamina(); $('#laX').focus();
  }
  function verLamina() { $('#laP').innerHTML = M.laminaSvg(M.lamina(doc, lv)); var ok = M.cabe(doc, lv), id = M.escalaIdeal(doc, lv); $('#laA').innerHTML = ok ? 'El dibujo cabe en la hoja a 1:' + doc.esc + '.' : 'El dibujo no cabe a 1:' + doc.esc + ' en esta hoja. <button type="button" class="bo-lk" id="laI">Usar 1:' + id + '</button>'; }
  function exporta(k) {
    try {
      if (k === 'svg') baja(M.laminaSvg(M.lamina(doc, lv)), 'image/svg+xml', 'svg');
      else if (k === 'pdf') { var Ls = doc.niveles.map(function (_, i) { return i; }).filter(function (i) { return M.visibles(doc, i).length; }).map(function (i) { var d = doc; if (doc.niveles.length > 1 && doc.meta.clave) { d = Object.assign({}, doc, { meta: Object.assign({}, doc.meta, { clave: doc.meta.clave + '.' + (i + 1) }) }); } return M.lamina(d, i); }); baja(M.pdf(Ls, anchoTxt()), 'application/pdf', 'pdf'); }
      else if (k === 'png') { imagen(M.laminaSvg(M.lamina(doc, lv)), 3200, 'canvas').then(function (c) { c.toBlob(function (b) { baja(b, 'image/png', 'png'); aviso('Lámina descargada en PNG.'); }, 'image/png'); }, function () { aviso('No se pudo crear la imagen. Descarga el PDF.'); }); return; }
      else if (k === 'dxf') { var s = new DOMParser().parseFromString(M.svgCad(doc, lv), 'image/svg+xml').documentElement; baja(op.aDxf(s), 'application/dxf', 'dxf'); }
      aviso('Descargado en ' + k.toUpperCase() + '.');
    } catch (e) { aviso('No se pudo exportar: ' + e.message); }
  }

  /* ---------- Cabecera y sesión ---------- */
  function cab() { $('#boNivel').innerHTML = doc.niveles.map(function (n, i) { return '<option value="' + i + '"' + (i === lv ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join(''); $('#boEsc').value = doc.esc; $('#boPaso').value = O.paso; $$('[data-o]').forEach(function (b) { b.setAttribute('aria-pressed', !!O[b.dataset.o]); }); $('#boTit').textContent = op.titulo || doc.meta.proyecto || 'Boceto'; }
  function recuerda() { try { localStorage.setItem('rinova.boceto.opciones', JSON.stringify({ orto: O.orto, ref: O.ref, rej: O.rej, paso: O.paso, hoja: O.hoja, luz: O.luz, e: O.e, pegar: O.pegar })); } catch (e) { } }
  function guarda(quieto) { if (S.pts.length > 1) termina(); if (sucio && op.alGuardar) { op.alGuardar(M.clone(doc)); sucio = false; } recuerda(); if (!quieto) aviso('Boceto guardado en el proyecto.'); }
  function cierraDlg() { guarda(true); dlg.close(); if (op.alCerrar) op.alCerrar(); }
  function nivel(i) { if (S.pts.length > 1) termina(); lv = i; S.sel = []; S.pts = []; cab(); pinta(); panel(); if (M.visibles(doc, lv).length) ajusta(); }
  function abrir(o) {
    op = o || {}; if (!dlg) build(); doc = M.sanear(op.doc); doc.meta = Object.assign({}, op.meta, doc.meta); if (op.meta && op.meta.proyecto) doc.meta.proyecto = op.meta.proyecto;
    lv = 0; hist = []; fut = []; sucio = false; S.sel = []; S.pts = []; S.cur = null; S.t = 'sel'; $('#boLogo').src = op.logo || ''; $('#boLogo').hidden = !op.logo; $('#boUse').hidden = !op.alUsar; $('#boUse span').textContent = op.textoUsar || 'Usar en el proyecto'; $('#boUse').setAttribute('aria-label', op.textoUsar || 'Usar en el proyecto'); $('#boL').hidden = true; $('#boPn').classList.remove('ab');
    if (!dlg.open) dlg.showModal(); cab(); tab('capas'); pon('sel'); ajusta(); $('#boSt').focus(); // el teclado queda listo para la línea de comandos
  }

  /* ---------- Eventos ---------- */
  function eventos() {
    var st = $('#boSt'), toques = {}, pinza = null;
    function loc(e) { var r = st.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    st.addEventListener('contextmenu', function (e) { e.preventDefault(); if (S.pts.length) termina(); });
    st.addEventListener('wheel', function (e) { e.preventDefault(); var p = loc(e); zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaMode ? e.deltaY * 30 : e.deltaY)) * 0.0022), p[0], p[1]); mueve(p[0], p[1]); capaSup(); }, { passive: false });
    st.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button') || e.target.closest('.bo-vacio')) return; var p = loc(e); S.tactil = e.pointerType === 'touch'; S.shift = e.shiftKey; S.mano = true; try { st.setPointerCapture(e.pointerId); } catch (er) { } st.focus({ preventScroll: true });
      toques[e.pointerId] = p; var ids = Object.keys(toques); if (ids.length === 2) { var a = toques[ids[0]], b = toques[ids[1]]; pinza = { d: M.dist(a, b), c: M.mid(a, b) }; S.drag = null; S.cur = null; capaSup(); return; } if (ids.length > 2) return;
      mueve(p[0], p[1]);
      if (e.button === 1 || S.t === 'mano') { S.drag = { k: 'pan', p: p }; e.preventDefault(); return; } if (e.button) return;
      if (S.t === 'sel') {
        var tol = (S.tactil ? 16 : 8) / V.z, E = elegidas(), G = null; if (E.length <= 12) E.forEach(function (x) { asas(x).forEach(function (g) { if (!G && M.dist(g.p, S.raw) < tol && !M.capa(doc, x.l).lock) G = { e: x, g: g }; }); });
        if (G) { S.drag = { k: 'asa', e: G.e, g: G.g }; return; }
        var h = toca(S.raw); if (h) { if (e.shiftKey) S.sel = S.sel.indexOf(h.i) >= 0 ? S.sel.filter(function (i) { return i !== h.i; }) : S.sel.concat([h.i]); else if (S.sel.indexOf(h.i) < 0) S.sel = [h.i]; if (pes !== 'props') tab('props'); else panel(); if (S.sel.indexOf(h.i) >= 0) S.drag = { k: 'mv', a: S.raw, d: [0, 0], E: conHuecos(elegidas()), px: p }; }
        else { if (!e.shiftKey && S.sel.length) { S.sel = []; panel(); } S.drag = S.tactil ? { k: 'pan', p: p } : { k: 'win', a: S.raw, add: e.shiftKey }; } pide(); capaSup(); return;
      }
      if (!S.tactil) punto(S.cur); else { S.drag = { k: 'pt' }; capaSup(); }
    });
    st.addEventListener('pointermove', function (e) {
      var p = loc(e); S.shift = e.shiftKey; if (toques[e.pointerId]) toques[e.pointerId] = p;
      if (pinza) { var ids = Object.keys(toques); if (ids.length < 2) return; var a = toques[ids[0]], b = toques[ids[1]], c = M.mid(a, b), d = M.dist(a, b); V.x += c[0] - pinza.c[0]; V.y += c[1] - pinza.c[1]; zoom(d / (pinza.d || d), c[0], c[1]); pinza = { d: d, c: c }; return; }
      var D = S.drag; if (D && D.k === 'pan') { V.x += p[0] - D.p[0]; V.y += p[1] - D.p[1]; D.p = p; vista(); return; }
      mueve(p[0], p[1]);
      if (D && D.k === 'asa') S.cur = precisa(S.raw, null, [D.e.i]);
      if (D && D.k === 'mv') { if (!D.on && M.dist(p, D.px) < 5) return; D.on = true; var r = null, q = D.E.map(function (x) { return x.i; }); D.d = [red(S.raw[0] - D.a[0]), red(S.raw[1] - D.a[1])]; if (O.orto !== S.shift) D.d = Math.abs(D.d[0]) > Math.abs(D.d[1]) ? [D.d[0], 0] : [0, D.d[1]]; if (O.ref && D.E.length < 30) { D.E.forEach(function (x) { asas(x).forEach(function (g) { var w = [g.p[0] + S.raw[0] - D.a[0], g.p[1] + S.raw[1] - D.a[1]], z = M.referencias(vis().filter(function (y) { return q.indexOf(y.i) < 0; }), w, 9 / V.z); if (z && z.k !== 'cercano' && (!r || z.s < r.s)) r = { s: z.s, d: [z.p[0] - g.p[0], z.p[1] - g.p[1]] }; }); }); if (r) D.d = r.d; } }
      capaSup();
    });
    function fin(e) {
      delete toques[e.pointerId]; if (pinza) { if (!Object.keys(toques).length) pinza = null; S.cur = null; S.drag = null; capaSup(); return; }
      var D = S.drag; S.drag = null; if (!D) return; if (e.type === 'pointercancel') { capaSup(); return; }
      if (D.k === 'pt') { punto(S.cur); if (S.tactil) { S.cur = null; capaSup(); } return; }
      if (D.k === 'asa') { var o = D.g.set(S.cur); if (JSON.stringify(o) !== JSON.stringify(D.e)) cambio(function () { sigue(D.e, o); doc.ents[doc.ents.indexOf(D.e)] = o; }); else capaSup(); return; }
      if (D.k === 'mv') { if (D.on && (D.d[0] || D.d[1])) cambio(function () {
        D.E.forEach(function (x) { var n = mv(x, D.d); if (D.E.length === 1 && (x.t === 'door' || x.t === 'win')) { var H = null; M.tramos(vis()).forEach(function (s) { if (s.arc) return; var r = M.segDist([n.x, n.y], s.a, s.b); if (M.dist(s.a, s.b) >= n.w && (!H || r.d < H.d)) H = { d: r.d, s: s }; }); if (H && H.d < 1) { var L = M.dist(H.s.a, H.s.b), t = M.dist(H.s.a, M.segDist([n.x, n.y], H.s.a, H.s.b).q), u = [(H.s.b[0] - H.s.a[0]) / L, (H.s.b[1] - H.s.a[1]) / L]; t = Math.max(n.w / 2, Math.min(L - n.w / 2, t)); n.x = H.s.a[0] + u[0] * t; n.y = H.s.a[1] + u[1] * t; n.a = Math.atan2(u[1], u[0]); n.e = H.s.e; } } doc.ents[doc.ents.indexOf(x)] = n; }); }); else capaSup(); return; }
      if (D.k === 'win') { var a = D.a, b = S.raw, cr = b[0] < a[0], B = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; if ((B[2] - B[0]) * V.z > 4 || (B[3] - B[1]) * V.z > 4) { var R = rect([B[0], B[1]], [B[2], B[3]]), en = function (p) { return p[0] >= B[0] && p[0] <= B[2] && p[1] >= B[1] && p[1] <= B[3]; }, h = edit().filter(function (x) { var c = M.caja([x], doc.esc); if (c[0] >= B[0] && c[1] >= B[1] && c[2] <= B[2] && c[3] <= B[3]) return true; return cr && M.tray(x).some(function (q) { return q.some(en) || q.some(function (_, i) { return i && R.some(function (r, j) { return M.cruce(q[i - 1], q[i], r, R[(j + 1) % 4]); }); }); }); }).map(function (x) { return x.i; }); S.sel = D.add ? S.sel.concat(h.filter(function (i) { return S.sel.indexOf(i) < 0; })) : h; if (h.length) tab('props'); } pide(); capaSup(); }
    }
    st.addEventListener('pointerup', fin); st.addEventListener('pointercancel', fin);
    st.addEventListener('pointerleave', function () { if (!S.drag && !S.tactil) { S.cur = null; S.ref = null; capaSup(); } });
    st.addEventListener('dblclick', function () { if (S.pts.length && ['pl', 'curva', 'muro', 'linea'].indexOf(S.t) >= 0) termina(); });
    if (window.ResizeObserver) new ResizeObserver(function () { if (dlg.open && doc) capaSup(); }).observe(st);

    dlg.addEventListener('cancel', function (e) { e.preventDefault(); });
    dlg.addEventListener('keydown', function (e) {
      e.stopPropagation(); var k = e.key, en = e.target, cmd = $('#boCmd'), esCmd = en === cmd, campoT = !esCmd && /^(INPUT|SELECT|TEXTAREA)$/.test(en.tagName), ct = e.ctrlKey || e.metaKey, lam = !$('#boL').hidden;
      if (k === 'Escape') { e.preventDefault(); if (lam) { $('#boL').hidden = true; return; } cancela(); cmd.value = ''; $('#boSt').focus(); return; } // el foco nunca sale de la ventana: un segundo Esc no la cierra
      if (ct && /^s$/i.test(k)) { e.preventDefault(); guarda(); return; } if (lam) return;
      if (ct && /^z$/i.test(k) && !campoT) { e.preventDefault(); if (e.shiftKey) volver(fut, hist); else volver(hist, fut); return; } if (ct && /^y$/i.test(k) && !campoT) { e.preventDefault(); volver(fut, hist); return; }
      if (ct && /^a$/i.test(k) && !campoT && !(esCmd && cmd.value)) { e.preventDefault(); todo(); return; }
      var F = { F3: 'ref', F8: 'orto', F9: 'rej' }[k]; if (F) { e.preventDefault(); alterna(F); return; } if (campoT || ct || e.altKey) return;
      if ((k === 'Delete' || (k === 'Backspace' && !(esCmd && cmd.value))) && S.sel.length) { e.preventDefault(); borraSel(); return; }
      if (k === ' ' && !(esCmd && cmd.value) && !(en.tagName === 'BUTTON' && en.matches(':focus-visible'))) { e.preventDefault(); if (S.t === 'puerta') { O.dhd = -O.dhd; capaSup(); } else if (S.t === 'sim') { O.rot = (O.rot + Math.PI / 2) % (2 * Math.PI); capaSup(); } else comando(''); return; }
      if (k === 'Enter' && (esCmd || en.tagName !== 'BUTTON' || !en.matches(':focus-visible'))) { e.preventDefault(); var v = cmd.value; cmd.value = ''; comando(v); return; }
      if (k.length === 1 && !esCmd) cmd.focus();
    });
    function todo() { pon('sel'); S.sel = edit().map(function (x) { return x.i; }); if (innerWidth >= 900) tab('props'); pide(); capaSup(); }
    function cancela() { if (S.pts.length) { termina(); return; } if (S.t !== 'sel') { pon('sel'); return; } if (S.sel.length) { S.sel = []; pide(); panel(); capaSup(); } }
    function alterna(k) { O[k] = !O[k]; cab(); recuerda(); pinta(); }
    dlg.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; var d = b.dataset;
      if (d.t) { pon(d.t); if (T[d.t].s && !S.sel.length) return; return; } if (d.o) { alterna(d.o); return; } if (d.z != null) { if (+d.z) zoom(+d.z > 0 ? 1.35 : 1 / 1.35); else ajusta(); return; }
      if (d.p) { tab(d.p); return; } if (d.e) { O.e = +d.e; opciones(); recuerda(); return; } if (d.ww) { O.ww = +d.ww; opciones(); return; } if (d.ro) { O.room = d.ro; opciones(); return; } if (d.x) { exporta(d.x); return; }
      if (d.b) { elige(d.b); return; } if (d.bx != null) { cambio(function () { doc.propios.splice(+d.bx, 1); }); if (/^propio:/.test(O.sym)) { O.sym = 'cama'; elige('cama'); } panel(); return; } if (d.ir) { pon(d.ir); $('#boPn').classList.remove('ab'); return; } if (d.ini) { if (d.ini === 'ej') { cambio(ejemplo); cab(); ajusta(); aviso('Ejemplo cargado: edítalo o deshaz para empezar en blanco.'); } else pon('cuarto'); return; } if (d.pr) { propAccion(d.pr); return; } if (d.k === 'on' || d.k === 'lock') { var c = doc.capas[+b.closest('li').dataset.c]; cambio(function () { c[d.k] = !c[d.k]; S.sel = S.sel.filter(function (i) { return porId(i).l !== c.id; }); }); return; }
      switch (b.id) {
        case 'boX': cierraDlg(); break; case 'boVid': window.BocetoVideo.abrir(); break; case 'boUndo': volver(hist, fut); break; case 'boRedo': volver(fut, hist); break; case 'boSave': guarda(); break; case 'boLam': lamina(); break; case 'laX': $('#boL').hidden = true; break; case 'laI': doc.esc = M.escalaIdeal(doc, lv); ver(); cab(); pinta(); $('#laE').value = doc.esc; verLamina(); break;
        case 'boUse': if (S.pts.length > 1) termina(); var r = op.alUsar(M.clone(doc)); if (r && r.error) aviso(r.error); else { sucio = false; recuerda(); dlg.close(); } break;
        case 'boLuz': O.luz = !O.luz; recuerda(); pinta(); panel(); break; case 'boOk': termina(); break; case 'boEsc2': S.pts = []; if (S.t === 'sel') { S.sel = []; panel(); } pon('sel'); break; case 'boPt': $('#boPn').classList.add('ab'); break; case 'boPc': $('#boPn').classList.remove('ab'); break;
        case 'opTo': todo(); break; case 'opHd': O.dhd = -O.dhd; capaSup(); aviso('Bisagra cambiada para la próxima puerta.'); break; case 'opRt': O.rot = (O.rot + Math.PI / 2) % (2 * Math.PI); capaSup(); break; case 'opFx': O.sfx = O.sfx ? 0 : 1; opciones(); capaSup(); break; case 'opPg': O.pegar = !O.pegar; recuerda(); opciones(); capaSup(); break; case 'boMb': tab('bloq'); break; case 'mbNv': S.propio = !S.propio; panel(); if (S.propio) $('#mbN').focus(); break; case 'mbOk': creaPropio(); break;
        case 'opAu': var A = M.cotasAuto(vis(), doc.esc); if (!A.length) { aviso('Dibuja muros rectos para acotarlos.'); break; } cambio(function () { doc.ents = doc.ents.filter(function (x) { return !(x.auto && x.lv === lv); }); A.forEach(function (x) { agrega(x, capaDe('cota')); }); }); aviso('Se agregaron ' + A.length + ' cotas a ejes de muro.'); break;
        case 'boNivMas': if (doc.niveles.length >= 8) { aviso('El máximo es de 8 niveles.'); break; } cambio(function () { doc.niveles.push('Nivel ' + doc.niveles.length); }); nivel(doc.niveles.length - 1); tab('capas'); aviso('Nivel nuevo: los muros de abajo se ven tenues como guía.'); break;
        case 'boNc': cambio(function () { M.deNivel(doc, lv - 1).filter(function (x) { return x.t === 'wall' || x.t === 'warc' || (x.t === 'sym' && /^(escalera|columna)/.test(x.k)); }).forEach(function (x) { var o = M.clone(x); delete o.i; agrega(o, x.l); }); }); ajusta(); break;
        case 'boNd': var n = lv; cambio(function () { doc.ents = doc.ents.filter(function (x) { return x.lv !== n; }); doc.niveles.splice(n, 1); lv = n - 1; S.sel = []; }); nivel(lv); aviso('Nivel eliminado. Puedes deshacerlo.'); break;
        case 'boCMas': cambio(function () { var i = 1, id; do { id = 'CAPA-' + i++; } while (doc.capas.some(function (c) { return c.id === id; })); doc.capas.push({ id: id, n: 'Capa ' + (i - 1), c: '#D4AF37', w: 0.25, dash: 0, on: true, lock: false, prop: 1 }); doc.capa = id; }); var z = $$('.bo-cn').pop(); z.focus(); z.select(); break;
        case 'boCDel': var C = M.capa(doc, doc.capa); if (doc.capas.length < 2) { aviso('Debe quedar al menos una capa.'); break; } var q = doc.ents.filter(function (x) { return x.l === C.id; }).length; cambio(function () { doc.ents = doc.ents.filter(function (x) { return x.l !== C.id; }); doc.capas.splice(doc.capas.indexOf(C), 1); doc.capa = doc.capas[Math.min(2, doc.capas.length - 1)].id; S.sel = []; }); aviso('Se eliminó «' + C.n + '»' + (q ? ' con ' + q + ' objetos' : '') + '. Puedes deshacerlo.'); break;
      }
    });
    // Al redibujar un panel, el botón con foco desaparece y el teclado se perdería fuera de la ventana.
    dlg.addEventListener('click', function () { if (dlg.open && $('#boL').hidden && !dlg.contains(document.activeElement)) $('#boSt').focus({ preventScroll: true }); });
    function propAccion(k) {
      var E = elegidas(); if (k === 'del') { borraSel(); return; } if (k === 'g90') { var b = M.caja(E, doc.esc), c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; aplica(function (e) { return giro(e, c, Math.PI / 2); }); return; }
      if (k === 'muro') { cambio(function () { var n = []; E.forEach(function (e) { var w = M.aMuro(e, O.e); if (!w) return; doc.ents = doc.ents.filter(function (x) { return x !== e; }); delete w.l; n.push(agrega(w, capaDe('muro')).i); }); S.sel = n; }); aviso('Convertido a muro de ' + O.e * 100 + ' cm.'); return; }
      cambio(function () { E.forEach(function (e) { if (e.t === 'door') e[k] = -(e[k] || 1); else if (k === 'fx' && e.t === 'sym') { if (e.fx) delete e.fx; else e.fx = 1; } }); });
    }
    dlg.addEventListener('input', function (e) { var i = e.target.id, v = e.target.value; if (i === 'mbQ') { S.busca = v; $('#mbL').innerHTML = lista(); } else if (i === 'opTx') O.txt = v; else if (i === 'opRo') { O.room = v.trim(); } else if (e.target.dataset.m) { doc.meta[e.target.dataset.m] = v; ver(); verLamina(); } });
    dlg.addEventListener('change', function (e) {
      var el = e.target; if (el.tagName === 'SELECT' && $('#boL').hidden) $('#boSt').focus(); var i = el.id, v = el.value, f = num(v), E = elegidas(), li = el.closest && el.closest('.bo-cp li');
      if (li) { var c = doc.capas[+li.dataset.c]; if (el.type === 'radio') { doc.capa = c.id; ver(); opciones(); panel(); } else if (el.dataset.k === 'c') cambio(function () { c.c = v; }); else if (el.dataset.k === 'n') cambio(function () { v = v.trim(); if (!v) return false; c.n = v; if (c.prop) { var id = M.idCapa(v), viejo = c.id; if (id && !doc.capas.some(function (x) { return x !== c && x.id === id; })) { c.id = id; doc.ents.forEach(function (x) { if (x.l === viejo) x.l = id; }); if (doc.capa === viejo) doc.capa = id; } } }); return; }
      var ok = function (a, b) { if (f >= a && f <= b) return true; aviso('Usa un valor entre ' + a + ' y ' + b + '.'); return false; };
      function poner(fn) { cambio(function () { E.forEach(fn); }); }
      switch (i) {
        case 'boNivel': nivel(+v); break; case 'boEsc': case 'laE': cambio(function () { doc.esc = +v; }); cab(); if (i === 'laE') verLamina(); else if (!M.cabe(doc, lv)) aviso('A 1:' + v + ' el dibujo no cabe en la hoja ' + M.HOJAS[doc.hoja].n + '. Con 1:' + M.escalaIdeal(doc, lv) + ' sí.'); break; case 'laH': cambio(function () { doc.hoja = v; }); verLamina(); break; case 'boPaso': O.paso = +v; O.rej = true; cab(); recuerda(); pinta(); break;
        case 'opE': if (ok(0.05, 1)) { O.e = f; recuerda(); } opciones(); break; case 'opDw': if (ok(0.4, 8)) O.dw = f; opciones(); break; case 'opWw': if (ok(0.2, 12)) O.ww = f; opciones(); break; case 'opDk': O.dk = v; if (v === 'po' && O.dw < 2) O.dw = 2.5; else if (v === 'do' && O.dw < 1.2) O.dw = 1.6; else if ((v === 'ab' || v === 'va') && O.dw > 1.5) O.dw = 0.9; opciones(); break; case 'opMm': if (ok(1, 50)) O.mm = f; opciones(); break; case 'opOf': if (ok(0.01, 100)) O.off = f; opciones(); break; case 'opCm': O.cm = v; break; case 'opCa': doc.capa = v; ver(); panel(); break; case 'opRo': opciones(); break;
        case 'mbG': S.grupo = v; $('#mbL').innerHTML = lista(); break; case 'opMv': if (+v >= 0) { var mv0 = bloque(O.sym).v[+v]; O.sw = mv0[1]; O.sd = mv0[2]; } opciones(); capaSup(); break; case 'opSw': if (ok(0.05, 50)) O.sw = f; opciones(); capaSup(); break; case 'opSd': if (ok(0.05, 50)) O.sd = f; opciones(); capaSup(); break; case 'opNu': if (ok(1, 50)) O.num = Math.round(f); opciones(); capaSup(); break; case 'opSe': if (ok(0, 20)) O.sep = f; opciones(); capaSup(); break;
        case 'boCw': cambio(function () { M.capa(doc, doc.capa).w = +v; }); break; case 'boCd': cambio(function () { M.capa(doc, doc.capa).dash = +v; }); break; case 'boNn': if (v.trim()) { cambio(function () { doc.niveles[lv] = v.trim(); }); cab(); } break;
        case 'prL': if (v) poner(function (x) { x.l = v; }); break; case 'prE': if (ok(0.05, 1)) poner(function (x) { huecos([x]).forEach(function (h) { h.e = f; }); x.e = f; }); else panel(); break; case 'prW': if (ok(0.2, 12)) poner(function (x) { x.w = f; }); else panel(); break; case 'prK': poner(function (x) { x.k = v; }); break; case 'prR': if (ok(0.01, 500)) poner(function (x) { x.r = f; }); else panel(); break; case 'prSw': if (ok(0.02, 100)) poner(function (x) { x.w = f; }); else panel(); break; case 'prSd': if (ok(0.02, 100)) poner(function (x) { x.d = f; }); else panel(); break; case 'prM': if (ok(1, 50)) poner(function (x) { x.mm = f; }); else panel(); break;
        case 'prT': if (v.trim()) poner(function (x) { if (x.t === 'room') { x.n = v.trim().slice(0, 40); x.k = M.tipoEspacio(x.n, x.k); } else if (x.t === 'sym') x.n = v.trim().slice(0, 40); else x.s = v; }); break;
      }
    });
    window.addEventListener('pagehide', function () { if (dlg.open && sucio) guarda(true); });
  }

  /* Casa de ejemplo de una planta, con varias disciplinas */
  function ejemplo() {
    var a = function (e, l) { agrega(e, l); }, W = 'A-MUROS', P = 'A-PUERTAS-VENTANAS', H = Math.PI / 2;
    a({ t: 'wall', p: [[0, 0], [10, 0], [10, 8], [0, 8]], c: 1, e: 0.15 }, W); a({ t: 'wall', p: [[0, 3.6], [10, 3.6]], e: 0.12 }, W); a({ t: 'wall', p: [[3.6, 0], [3.6, 3.6]], e: 0.12 }, W); a({ t: 'wall', p: [[5.8, 0], [5.8, 3.6]], e: 0.12 }, W); a({ t: 'wall', p: [[6.6, 3.6], [6.6, 8]], e: 0.12 }, W);
    [[2.9, 3.6, 0, 0.9, -1, 1], [4.7, 3.6, 0, 0.8, -1, 1], [6.3, 3.6, 0, 0.9, -1, -1]].forEach(function (d, i) { a({ t: 'door', x: d[0], y: d[1], a: d[2], w: i === 2 ? 0.8 : d[3], e: 0.12, k: 'ab', sd: d[4], hd: d[5] }, P); });
    a({ t: 'door', x: 1, y: 8, a: 0, w: 1, e: 0.15, k: 'ab', sd: -1, hd: 1 }, P); a({ t: 'door', x: 6.6, y: 4.5, a: H, w: 0.9, e: 0.12, k: 'va', sd: 1, hd: 1 }, P);
    [[1.8, 0, 0, 1.8], [4.7, 0, 0, 0.6], [7.9, 0, 0, 1.8], [4, 8, 0, 2.4], [10, 6, H, 1.5]].forEach(function (w) { a({ t: 'win', x: w[0], y: w[1], a: w[2], w: w[3], e: 0.15 }, P); });
    var s = function (k, x, y, g, l) { var b = M.BLOQUES[k]; a({ t: 'sym', k: k, x: x, y: y, a: g || 0, w: b.w, d: b.d }, l || b.l || 'A-MOBILIARIO'); };
    s('cama', 1.8, 1.1); s('camai', 7.9, 1.05); s('closet', 9.6, 2.5, -H); s('wc', 4.1, 0.45); s('lavabo', 5.35, 1.8, H); s('regadera', 5.25, 0.55); s('sofa', 1.6, 5.1, 0); s('mesa', 5.2, 5.9); s('tarja', 7.6, 7.6, Math.PI); s('estufa', 8.9, 7.6, Math.PI); s('refri', 9.5, 4.1, H);
    s('luz', 3.3, 5.8); s('luz', 8.3, 5.9); s('luz', 3.1, 1.6); s('wifi', 5.6, 4.1); s('camara', 0.5, 7.6, 0); s('nodo', 0.3, 4.4);
    [['Sala · comedor', 3.2, 6.9, 'soc'], ['Cocina', 8.2, 6.4, 'serv'], ['Recámara principal', 1.45, 2.65, 'rec'], ['Baño', 4.5, 1.9, 'bano'], ['Recámara', 7.6, 2.6, 'rec']].forEach(function (r) { a({ t: 'room', x: r[1], y: r[2], n: r[0], k: r[3], mm: 2.5 }, 'A-TEXTO'); });
    a({ t: 'sp', p: [[1, 8.2], [1.3, 9], [0.7, 9.7], [1, 10.4]] }, 'A-DIBUJO'); a({ t: 'sp', p: [[2, 8.2], [2.3, 9], [1.7, 9.7], [2, 10.4]] }, 'A-DIBUJO'); s('arbol', 4.8, 9.6);
    doc.esc = 50; M.cotasAuto(deLv(), 50).forEach(function (d) { a(d, 'A-COTAS'); });
  }
  window.BocetoCAD = { abrir: abrir, imagen: imagen, get doc() { return doc; } };
})();
