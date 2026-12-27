/* RINOVAIA — Fraccionamientos · dibujo del plano: primitivas para pantalla, lámina a escala (PDF, SVG, DXF), miniatura y Excel.
   Reutiliza las salidas del Boceto CAD (BocetoMotor.aSvg y BocetoMotor.pdf). */
(function () {
  'use strict';
  var F = window.FraccMotor, B = window.BocetoMotor; if (!F || !B) return;
  var ESC = [100, 200, 250, 300, 400, 500, 750, 1000, 1250, 1500, 2000, 2500, 3000, 4000, 5000, 7500, 10000];
  var INK = '#0B0F17', GOLD = '#B8932A', MUT = '#5A6475', TIPO = ['#F3DFA8', '#C6DDEE', '#EBC9B8', '#CFE2C4', '#DACBE6', '#E6E0D2', '#BFD9D6', '#F2CFD6'];
  function n0(v) { return Math.round(v).toLocaleString('es-MX'); }
  function n1(v) { return v.toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function n2(v) { return v.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function pc(v, t) { return t ? n1(v / t * 100) + ' %' : '—'; }
  function camino(L) { var d = []; L.forEach(function (p) { p.forEach(function (q, i) { d.push([i ? 'L' : 'M', q[0], q[1]]); }); d.push(['Z']); }); return d; }
  function abierto(p) { return p.map(function (q, i) { return [i ? 'L' : 'M', q[0], q[1]]; }); }
  function aclara(c, k) { var v = parseInt(c.slice(1), 16); return '#' + [v >> 16 & 255, v >> 8 & 255, v & 255].map(function (x) { return ('0' + Math.round(x + (255 - x) * k).toString(16)).slice(-2); }).join(''); }
  /* Contorno de techo de un modelo, centrado en el origen y con el frente hacia +Y */
  var memo = {};
  function techo(m) {
    var k = m.i + '|' + m.w + '|' + m.d + '|' + JSON.stringify(m.niveles || '').length; if (memo[k]) return memo[k];
    var c = function (r) { return [[r[0] - m.w / 2, r[1] - m.d / 2], [r[0] + r[2] - m.w / 2, r[1] - m.d / 2], [r[0] + r[2] - m.w / 2, r[1] + r[3] - m.d / 2], [r[0] - m.w / 2, r[1] + r[3] - m.d / 2]]; }, N = (m.niveles || []).map(function (n) { return n.filter(function (r) { return r[4] !== 'ext'; }).map(c); });
    if (!N.length || !N[0].length) N = [[c([0, 0, m.w, m.d])]]; var todo = F.desfasa(F.desfasa([].concat.apply([], N), 0.05, true), -0.05, true), alto = N.length > 1 && N[N.length - 1].length ? F.desfasa(F.desfasa(N[N.length - 1], 0.05, true), -0.05, true) : [];
    return memo[k] = { base: todo, alto: alto };
  }
  /* o: { der, casas, arboles, nums, areas, ejes, color: 'uso'|'tipo'|'modelo', oscuro, fondo } */
  function dibujo(doc, o) {
    o = o || {}; var P = [], der = o.der || F.capasDe(doc), T = {}, po = function (l, L, f, s, w, x) { if (L.length) P.push(Object.assign({ k: 'p', d: camino(L), f: f, s: s, w: w || 0.1, l: l }, x)); }, tx = function (l, x, y, s, h, x2) { P.push(Object.assign({ k: 't', x: x, y: y, s: String(s), h: h, al: 'm', c: INK, l: l }, x2)); };
    if (doc.terreno.length) po('L-TERRENO', [doc.terreno], o.calca ? null : '#DCE3C6', null);
    doc.clusters.forEach(function (c) { if (!doc.lotes.some(function (l) { return l.cl === c.i; }) && !doc.vias.some(function (v) { return v.cl === c.i; })) po('L-CLUSTERS', [c.p], o.calca ? null : '#EDE7CF', '#B8932A', 0.35, { da: true }); });
    po('V-PAVIMENTO', der.pav, '#8E949E', null); po('V-BANQUETAS', der.banq, '#D5D7DA', '#A9AEB6', 0.08);
    var orden = { lago: 2 }; doc.areas.slice().sort(function (a, b) { return (orden[a.k] || 1) - (orden[b.k] || 1); }).forEach(function (a) { po('A-' + a.k.toUpperCase(), [a.p], F.AREAS[a.k].c, a.k === 'lago' ? '#4F96C4' : '#7E9A55', 0.12); });
    if (o.arboles !== false) F.arboles(doc, 420).forEach(function (t) { P.push({ k: 'c', x: t[0], y: t[1], r: t[2], f: '#6E9E48', s: '#55803A', w: 0.06, l: 'J-ARBOLES' }); });
    if (o.color === 'tipo') F.tipos(doc).forEach(function (t, i) { t.lotes.forEach(function (l) { T[l] = TIPO[i % TIPO.length]; }); });
    doc.lotes.forEach(function (l) { var m = l.m && F.modelo(doc, l.m); po('L-LOTES', [l.p], o.color === 'tipo' ? T[l.i] : o.color === 'modelo' && m ? aclara(m.col, 0.62) : '#FFF9EA', '#4A5262', 0.18); });
    if (o.casas !== false) doc.lotes.forEach(function (l) {
      var m = l.m && F.modelo(doc, l.m), z = m && F.coloca(l, m, doc.res); if (!z) return; var t = techo(m), g = function (L) { return L.map(function (p) { return F.gira(p, z.a).map(function (q) { return [q[0] + z.x, q[1] + z.y]; }); }); };
      po('C-CASAS', g(t.base), aclara(m.col, 0.25), '#4A3F33', 0.1); if (t.alto.length) po('C-CASAS', g(t.alto), m.col, '#4A3F33', 0.08);
      var f = g([[[-0.5, m.d / 2 + 0.25], [0.5, m.d / 2 + 0.25], [0, m.d / 2 + 1]]]); po('C-CASAS', f, '#4A3F33', null);
    });
    if (o.ejes !== false) doc.vias.forEach(function (v) { P.push({ k: 'p', d: abierto(v.p), f: null, s: '#F4F1E6', w: 0.12, da: true, l: 'V-EJES' }); });
    doc.pts.forEach(function (p) { if (p.k === 'acceso') { P.push({ k: 'c', x: p.x, y: p.y, r: 2.6, f: '#D4AF37', s: INK, w: 0.2, l: 'L-ACCESO' }); tx('L-ACCESO', p.x, p.y + 0.9, 'A', 2.4, { b: 1 }); } });
    var conCasas = o.casas !== false; if (o.nums !== false) doc.lotes.forEach(function (l) { var c = F.interior(l.p), md = F.medidas(l), h = Math.max(0.7, Math.min(2.8, Math.min(md.f, md.d) * 0.17)), z = conCasas && l.m; tx('L-NUMEROS', c.q[0], c.q[1] + (z ? h * 0.4 : 0), l.num, h, { b: 1 }); if (!z) tx('L-NUMEROS', c.q[0], c.q[1] + h * 1.15, n0(F.area(l.p)) + ' m²', h * 0.62, { c: '#3B4352' }); });
    if (o.nombres !== false) { doc.areas.forEach(function (a) { var A = F.area(a.p); if (A < 220 || a.k === 'lago') return; var c = F.interior(a.p), h = Math.max(1, Math.min(5, c.d * 0.32, c.d * 2.9 / (a.n || F.AREAS[a.k].n).length)); tx('L-TEXTOS', c.q[0], c.q[1], a.n || F.AREAS[a.k].n, h, { b: 1, c: '#24401A' }); tx('L-TEXTOS', c.q[0], c.q[1] + h * 1.3, n0(A) + ' m²', h * 0.7, { c: '#24401A' }); });
      doc.vias.forEach(function (v) { if (!v.n) return; var L = F.largo(v.p) / 2, i = 1, s; while (i < v.p.length - 1 && (s = F.dist(v.p[i - 1], v.p[i])) < L) { L -= s; i++; } var a = v.p[i - 1], b = v.p[i], q = Math.min(1, L / (F.dist(a, b) || 1)), g = Math.atan2(b[1] - a[1], b[0] - a[0]); if (g > Math.PI / 2 + 0.01) g -= Math.PI; if (g <= -Math.PI / 2 + 0.01) g += Math.PI; var h = Math.min(3, v.w * 0.3); tx('L-TEXTOS', a[0] + (b[0] - a[0]) * q - Math.sin(g) * h * 0.4, a[1] + (b[1] - a[1]) * q + Math.cos(g) * h * 0.4, v.n.toUpperCase(), h, { b: 1, c: '#FFFFFF', rot: g }); }); }
    if (doc.terreno.length) po('L-TERRENO', [doc.terreno], null, '#C0392B', 0.5);
    if (doc.clusters.length > 1 || o.clusters) doc.clusters.forEach(function (c) { if (o.nombres !== false && !doc.lotes.some(function (l) { return l.cl === c.i; })) { var z = F.interior(c.p), h = Math.max(1.5, Math.min(9, z.d * 0.3)); tx('L-TEXTOS', z.q[0], z.q[1], c.n, h, { b: 1, c: '#6E5414' }); tx('L-TEXTOS', z.q[0], z.q[1] + h * 1.3, n0(F.area(c.p)) + ' m²', h * 0.6, { c: '#6E5414' }); } });
    return P;
  }
  function marco(doc) { return F.caja([doc.terreno].concat(doc.clusters.map(function (c) { return c.p; }), doc.lotes.map(function (l) { return l.p; }), doc.areas.map(function (a) { return a.p; }), doc.vias.map(function (v) { return v.p; })).filter(function (p) { return p.length; })) || [0, 0, 60, 40]; }
  function mueve(p, k, x, y) { var q = Object.assign({}, p); if (p.k === 'p') q.d = p.d.map(function (c) { return c.map(function (v, i) { return i ? v * k + (i % 2 ? x : y) : v; }); }); else { q.x = p.x * k + x; q.y = p.y * k + y; if (p.k === 'c') q.r = p.r * k; else q.h = p.h * k; } return q; }
  function zona(H) { var tw = H.w > 500 ? 96 : H.w > 330 ? 80 : 62, m = H.w > 500 ? 12 : 8; return { m: m, tw: tw, x: m + 5, y: m + 5, w: H.w - 2 * m - tw - 10, h: H.h - 2 * m - 10 }; }
  function cabeA(doc, hoja, esc) { var b = marco(doc), z = zona(B.HOJAS[hoja]), k = 1000 / esc; return (b[2] - b[0]) * k <= z.w && (b[3] - b[1]) * k <= z.h; }
  function ideal(doc, hoja) { for (var i = 0; i < ESC.length; i++) if (cabeA(doc, hoja, ESC[i])) return ESC[i]; return ESC[ESC.length - 1]; }
  function filasUso(R) {
    var A = F.AREAS, L = [['Lotes (área vendible)', R.vendible]]; Object.keys(R.areas).forEach(function (k) { L.push([A[k].n.split(' (')[0], R.areas[k]]); }); L.push(['Vialidad', R.vialidad], ['Banquetas', R.banqueta]); if (R.reserva > 0.5) L.push(['Reserva sin lotificar', R.reserva]); return L;
  }
  /* Láminas: plano de lotificación y tablas de lotes. o: { hoja, esc, color } */
  function laminas(doc, o) {
    var H = B.HOJAS[o.hoja], z = zona(H), der = F.capasDe(doc), R = F.resumen(doc, der), k = 1000 / o.esc, b = marco(doc), me = doc.meta || {}, TP = F.tipos(doc), out = [];
    function hoja(titulo, clave) {
      var Q = [], t = { w: H.w, h: H.h, p: Q }, tx = H.w - z.m - z.tw; t.tx = tx; t.x0 = tx + 4; t.wI = z.tw - 8;
      t.A = function (d, s, w, f) { Q.push({ k: 'p', d: d, s: s, w: w || 0.2, f: f || null, l: 'R-CUADRO' }); }; t.R = function (x, y, w, h, s, lw, f) { t.A([['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']], s, lw, f); };
      t.T = function (x, y, s, h, e) { e = e || {}; Q.push({ k: 't', x: x, y: y, s: String(s), h: h * 0.72, al: e.al || 's', b: e.b, c: e.c || INK, l: 'R-CUADRO' }); }; t.corto = function (s, h, w) { s = String(s || ''); var n = Math.floor(w / (h * 0.52)); return s.length > n ? s.slice(0, Math.max(1, n - 1)) + '…' : s; };
      t.marco = function () { t.R(z.m, z.m, H.w - 2 * z.m, H.h - 2 * z.m, INK, 0.6); };
      t.cajon = function () {
        var y = z.m, G = { c: GOLD, b: 1 }; t.R(tx, z.m, z.tw, H.h - 2 * z.m, null, 0, '#FFFFFF'); t.A([['M', tx, z.m], ['L', tx, H.h - z.m]], INK, 0.35); t.R(tx, y, z.tw, 21, null, 0, INK); t.R(tx, y + 21, z.tw, 0.9, null, 0, '#D4AF37'); t.T(tx + z.tw / 2, y + 11, 'R I N O V A I A', 5.2, { al: 'm', b: 1, c: '#FFFFFF' }); t.T(tx + z.tw / 2, y + 16.5, 'Arquitectura · Ingeniería · Construcción', 2.3, { al: 'm', c: '#C0C6D4' }); y += 28;
        [['PROYECTO', me.proyecto || 'Fraccionamiento sin nombre', 4], ['PLANO', titulo, 3.4], ['CLIENTE', me.cliente || '—', 3], ['DIBUJÓ', me.dibujo || '—', 3]].forEach(function (r) { t.T(t.x0, y, r[0], 2, G); y += r[2] + 1.2; t.T(t.x0, y, t.corto(r[1], r[2], t.wI), r[2], { b: r[0] === 'PROYECTO' }); y += 2.2; t.A([['M', t.x0, y], ['L', t.x0 + t.wI, y]], '#DDE2EA', 0.15); y += 3.8; }); t.y = y; t.clave = clave; t.piso = H.h - z.m - 46;
        var gy = H.h - z.m - 37; t.A([['M', tx, gy - 6], ['L', tx + z.tw, gy - 6]], INK, 0.25); return gy;
      }; t.G = { c: GOLD, b: 1 }; return t;
    }
    var L = hoja('Plano de lotificación', me.clave || 'FR-01'), ox = z.x + z.w / 2 - (b[0] + b[2]) / 2 * k, oy = z.y + z.h / 2 - (b[1] + b[3]) / 2 * k;
    dibujo(doc, { der: der, color: o.color || 'uso', casas: o.casas, arboles: o.arboles }).forEach(function (p) { L.p.push(mueve(p, k, ox, oy)); }); L.marco(); var gy = L.cajon(), y = L.y;
    function fila(a, c, e, neg, col) { if (y > L.piso - 1) return; var dx = 0; if (col) { L.R(L.x0, y - 1.9, 2.4, 2.4, INK, 0.1, col); dx = 3.6; } L.T(L.x0 + dx, y, L.corto(a, 2.3, L.wI - 27 - dx), 2.3, { b: neg }); L.T(L.x0 + L.wI - 12, y, c, 2.3, { al: 'e', b: neg }); L.T(L.x0 + L.wI, y, e, 2.3, { al: 'e', b: neg }); y += 3.5; }
    L.T(L.x0, y, 'CUADRO DE ÁREAS', 2, L.G); L.T(L.x0 + L.wI - 12, y, 'm²', 2, { al: 'e', c: MUT }); L.T(L.x0 + L.wI, y, '%', 2, { al: 'e', c: MUT }); y += 4; filasUso(R).forEach(function (r) { fila(r[0], n2(r[1]), pc(r[1], R.terreno).replace(' %', '')); }); fila('Terreno', n2(R.terreno), '100', true); y += 2;
    L.T(L.x0, y, 'LOTES', 2, L.G); y += 4; fila('Total de lotes', n0(R.lotes), '', true); fila('Lote promedio', n1(R.prom) + ' m²', ''); fila('Menor · mayor', n0(R.min) + ' · ' + n0(R.max), ''); fila('Densidad', n1(R.densidad), 'l/ha'); y += 2;
    if (R.modelos.some(function (m) { return m.c; })) { L.T(L.x0, y, 'MODELOS DE CASA', 2, L.G); L.T(L.x0 + L.wI - 12, y, 'm² c/u', 2, { al: 'e', c: MUT }); L.T(L.x0 + L.wI, y, 'casas', 2, { al: 'e', c: MUT }); y += 4; R.modelos.forEach(function (m) { fila(m.n, n0(m.m2), n0(m.c), false, F.modelo(doc, m.i).col); }); y += 2; }
    if (doc.clusters.length > 1) { L.T(L.x0, y, 'CLÚSTERS', 2, L.G); L.T(L.x0 + L.wI, y, 'lotes', 2, { al: 'e', c: MUT }); y += 4; R.cl.forEach(function (c) { fila(c.n, n0(c.m2), n0(c.lotes)); }); }
    var u = [1, 2, 5, 10, 20, 25, 50, 100, 200].filter(function (v) { return v * k * 4 <= L.wI - 18; }).pop() || 1; for (var i = 0; i < 4; i++) L.R(L.x0 + i * u * k, gy, u * k, 1.6, INK, 0.15, i % 2 ? '#FFFFFF' : INK); [0, 2, 4].forEach(function (i) { L.T(L.x0 + i * u * k, gy + 5, (i * u) + (i === 4 ? ' m' : ''), 2.2, { al: i ? 'm' : 's' }); });
    L.T(L.x0, gy + 12.5, 'ESCALA', 2, L.G); L.T(L.x0, gy + 18, '1:' + o.esc, 5, { b: 1 }); L.T(L.x0 + L.wI / 2, gy + 12.5, 'CLAVE', 2, L.G); L.T(L.x0 + L.wI / 2, gy + 18, L.clave, 5, { b: 1 });
    var na = (doc.norte || 0) * Math.PI / 180, nc = [L.x0 + L.wI - 6, gy + 1.5], np = function (x, y) { var q = F.gira([[x, y]], na)[0]; return [nc[0] + q[0], nc[1] + q[1]]; }, P1 = [np(0, -6), np(3, 4), np(0, 2), np(-3, 4)]; L.A(camino([P1]), INK, 0.25, '#D4AF37'); var nt = np(0, -8.4); L.T(nt[0], nt[1] + 1, 'N', 3, { al: 'm', b: 1 });
    L.T(L.x0, gy + 24, 'Medidas en metros · hoja ' + H.n, 2.2, { c: MUT }); L.T(L.x0, gy + 27.6, me.fecha || new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }), 2.2, { c: MUT }); L.T(L.x0, gy + 31.4, 'Anteproyecto: requiere revisión y autorización municipal.', L.wI < 60 ? 1.8 : 2.2, { c: MUT }); out.push(L);
    // Tabla de lotes
    if (o.tabla !== false && doc.lotes.length) {
      var lotes = doc.lotes.slice().sort(function (a, b) { return a.num - b.num; }), tn = {}; TP.forEach(function (t) { t.lotes.forEach(function (l) { tn[l] = t.n; }); }); var cw = 86, nc2 = Math.max(1, Math.floor((H.w - 2 * z.m - 8) / cw)), an = (H.w - 2 * z.m - 8) / nc2, rh = 4.1, nr = Math.floor((H.h - 2 * z.m - 34) / rh), por = nc2 * nr, pg = Math.ceil(lotes.length / por);
      for (var q = 0; q < pg; q++) {
        var h = hoja('', ''); h.marco(); h.R(z.m, z.m, H.w - 2 * z.m, 14, null, 0, INK); h.T(z.m + 5, z.m + 9, 'TABLA DE LOTES', 4.6, { b: 1, c: '#FFFFFF' }); h.T(H.w - z.m - 5, z.m + 9, h.corto(me.proyecto || '', 3.2, 120) + (pg > 1 ? ' · ' + (q + 1) + ' de ' + pg : ''), 3.2, { al: 'e', c: '#E6C65C' });
        for (var c = 0; c < nc2; c++) { var L0 = lotes.slice(q * por + c * nr, q * por + (c + 1) * nr); if (!L0.length) break; var x = z.m + 4 + c * an, yy = z.m + 22; [['Lote', 0], ['Mz.', 0.11], ['Frente', 0.33], ['Fondo', 0.48], ['Área m²', 0.66]].forEach(function (e, j) { h.T(x + e[1] * an, yy, e[0], 2.2, { b: 1, c: GOLD, al: j > 1 ? 'e' : 's' }); }); h.T(x + 0.69 * an, yy, 'Casa', 2.2, { b: 1, c: GOLD }); h.A([['M', x, yy + 1.4], ['L', x + an - 5, yy + 1.4]], GOLD, 0.25);
          L0.forEach(function (l, j) { var m = F.medidas(l), mo = l.m && F.modelo(doc, l.m), y = yy + 5 + j * rh; if (j % 2) h.R(x - 0.6, y - 2.9, an - 4, rh, null, 0, '#F4F1E8'); h.T(x, y, l.num, 2.3, { b: 1 }); h.T(x + 0.11 * an, y, l.mzn || '', 2.3); h.T(x + 0.33 * an, y, n2(m.f), 2.3, { al: 'e' }); h.T(x + 0.48 * an, y, n2(m.d), 2.3, { al: 'e' }); h.T(x + 0.66 * an, y, n2(m.m2), 2.3, { al: 'e' }); h.T(x + 0.69 * an, y, h.corto(mo ? mo.n : '—', 2.1, an * 0.27), 2.1, { c: mo ? INK : MUT }); }); }
        out.push(h);
      }
    }
    return out;
  }
  function svgCad(doc) { var b = marco(doc), k = 10, m = 5, P = dibujo(doc, { arboles: true }).map(function (p) { return p.k === 'p' && p.l !== 'C-CASAS' ? Object.assign({}, p, { f: null, s: p.s || '#808080' }) : Object.assign({}, p, p.k === 't' ? {} : { f: null }); }), w = (b[2] - b[0] + 2 * m) * k, h = (b[3] - b[1] + 2 * m) * k; return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w.toFixed(2) + ' ' + h.toFixed(2) + '" width="' + w.toFixed(2) + '" height="' + h.toFixed(2) + '"><g data-pxm="' + k + '">' + B.aSvg(P, { k: k, x: (m - b[0]) * k, y: (m - b[1]) * k, kw: 1 }) + '</g></svg>'; }
  function miniatura(d, w, h) { var doc = F.sanear(d), b = marco(doc), k = Math.min((w - 24) / (b[2] - b[0]), (h - 24) / (b[3] - b[1])), P = dibujo(doc, { nums: false, nombres: false, ejes: false, arboles: false, color: 'modelo' }); return '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Plano de lotificación"><rect width="' + w + '" height="' + h + '" fill="#141B29"/>' + B.aSvg(P, { k: k, x: w / 2 - (b[0] + b[2]) / 2 * k, y: h / 2 - (b[1] + b[3]) / 2 * k, kw: 1.4 }) + '</svg>'; }
  function hojasExcel(doc) {
    var R = F.resumen(doc), TP = F.tipos(doc), tn = {}, me = doc.meta || {}, cn = {}; TP.forEach(function (t) { t.lotes.forEach(function (l) { tn[l] = t.n; }); }); doc.clusters.forEach(function (c) { cn[c.i] = c.n; }); var h = function (L) { return L.map(function (v) { return { v: v, s: 'head' }; }); }, N = function (v) { return { v: Math.round(v * 100) / 100, s: 'num' }; };
    var a = [[{ v: me.proyecto || 'Fraccionamiento', s: 'title' }], [{ v: 'Cuadro de áreas · RINOVAIA', s: 'sub' }], [], h(['Uso', 'm²', '% del terreno'])]; filasUso(R).forEach(function (r) { a.push([r[0], N(r[1]), { v: R.terreno ? r[1] / R.terreno * 100 : 0, s: 'pct' }]); }); a.push([{ v: 'Terreno', s: 'bold' }, { v: Math.round(R.terreno * 100) / 100, s: 'numB' }, { v: 100, s: 'pct' }], [], h(['Tipo de lote', 'Lotes', 'Frente × fondo (m)'])); TP.forEach(function (t) { a.push([t.n, t.lotes.length, n1(t.f) + ' × ' + n1(t.d)]); }); a.push([], h(['Clúster', 'Lotes', 'Superficie m²'])); R.cl.forEach(function (c) { a.push([c.n, c.lotes, N(c.m2)]); });
    var l = [h(['Lote', 'Manzana', 'Clúster', 'Tipo', 'Frente (m)', 'Fondo (m)', 'Área (m²)', 'Modelo de casa', 'Construcción (m²)'])]; doc.lotes.slice().sort(function (x, y) { return x.num - y.num; }).forEach(function (q) { var m = F.medidas(q), c = q.m && F.modelo(doc, q.m); l.push([q.num, q.mzn || '', cn[q.cl] || '', tn[q.i] || '', N(m.f), N(m.d), N(m.m2), c ? c.n : '', c ? N(c.m2) : '']); });
    var o = [{ name: 'Resumen', cols: [34, 14, 20], rows: a }, { name: 'Lotes', cols: [8, 10, 18, 10, 12, 12, 12, 28, 18], freeze: 1, rows: l }]; if (doc.modelos.length) { var c = [h(['Modelo', 'Frente (m)', 'Fondo (m)', 'Niveles', 'Recámaras', 'Baños', 'm² por casa', 'Casas', 'm² totales'])]; R.modelos.forEach(function (m) { var q = F.modelo(doc, m.i); c.push([q.n, N(q.w), N(q.d), q.niv, q.rec, q.ban, N(q.m2), m.c, N(m.c * q.m2)]); }); o.push({ name: 'Modelos', cols: [30, 12, 12, 10, 12, 10, 14, 10, 14], freeze: 1, rows: c }); } return o;
  }
  window.FraccPlano = { ESC: ESC, TIPO: TIPO, dibujo: dibujo, marco: marco, laminas: laminas, cabe: cabeA, ideal: ideal, svgCad: svgCad, miniatura: miniatura, hojasExcel: hojasExcel, filasUso: filasUso, techo: techo, aclara: aclara, n0: n0, n1: n1, n2: n2, pc: pc };
})();
