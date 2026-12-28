/* RINOVAIA — Fraccionamientos · motor de trazo (sin interfaz). Usa Clipper (assets/js/vendor/clipper.js) para unir, restar y
   desplazar polígonos. Documento en METROS, con Y hacia abajo, igual que el Boceto CAD.
     doc = { v, meta, norte, terreno: [[x,y]…], clusters: [{ i, n, p, op }], vias: [{ i, n, p, w, b, cl, gen }],
             lotes: [{ i, num, cl, mz, p, a, m }], areas: [{ i, k, n, p, cl, gen }], pts: [{ i, k, x, y }],
             modelos: [{ i, n, w, d, niv, rec, ban, est, m2, col, niveles: [[[x,y,w,h,tipo]…]…], pid, img, fv }], res: { f, l, b }, sig }
   Lo que queda dentro de un clúster y no es lote, área ni banqueta es vialidad: por eso cualquier edición recalcula sola las calles.
   El ángulo «a» de un lote apunta del lote hacia su calle. */
(function (root, make) {
  var M = make(typeof module === 'object' && module.exports ? require('./vendor/clipper.js') : root.ClipperLib);
  if (typeof module === 'object' && module.exports) module.exports = M; else root.FraccMotor = M;
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  var PI = Math.PI, K = 1000;
  var AREAS = { verde: { n: 'Área verde', c: '#9CC46B', v: 1 }, lago: { n: 'Lago o espejo de agua', c: '#7CBBE3', v: 1 }, amenidad: { n: 'Casa club y amenidades', c: '#E9C88A' }, donacion: { n: 'Donación / equipamiento', c: '#C9B6E4' }, comercial: { n: 'Comercial', c: '#F0A58F' }, servicio: { n: 'Servicios (pozo, planta, caseta)', c: '#B9C2CF' }, plaza: { n: 'Plaza o andador', c: '#D9D2C3' } };
  var TIPOS = { malla: 'Manzanas rectas', anillo: 'Anillos con parque central', privada: 'Privada con una calle' };
  var OP = { tipo: 'malla', f: 10, d: 20, calle: 7, banq: 1.5, mz: 120, verde: 10, perim: true, ang: null, inv: false, retorno: true };
  var COL = ['#D8B26A', '#7FA7C9', '#C98A6B', '#8DB08A', '#B59BC4', '#C7B7A3', '#6F8F9E', '#D59AA0'];

  /* ---------- Geometría básica ---------- */
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  function area2(p) { var s = 0; for (var i = 0, n = p.length; i < n; i++) { var a = p[i], b = p[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
  function area(p) { return Math.abs(area2(p)); }
  function centro(p) { var s = 0, x = 0, y = 0, o = p[0]; for (var i = 0, n = p.length; i < n; i++) { var a = p[i], b = p[(i + 1) % n], c = (a[0] - o[0]) * (b[1] - o[1]) - (b[0] - o[0]) * (a[1] - o[1]); s += c; x += (a[0] + b[0] - 2 * o[0]) * c; y += (a[1] + b[1] - 2 * o[1]) * c; } return Math.abs(s) < 1e-9 ? p[0].slice() : [o[0] + x / (3 * s), o[1] + y / (3 * s)]; }
  function dentro(p, q) { var r = false; for (var i = 0, j = p.length - 1; i < p.length; j = i++) { var a = p[i], b = p[j]; if ((a[1] > q[1]) !== (b[1] > q[1]) && q[0] < (b[0] - a[0]) * (q[1] - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; }
  function caja(ps) { var b = [1e9, 1e9, -1e9, -1e9]; ps.forEach(function (p) { p.forEach(function (q) { if (q[0] < b[0]) b[0] = q[0]; if (q[1] < b[1]) b[1] = q[1]; if (q[0] > b[2]) b[2] = q[0]; if (q[1] > b[3]) b[3] = q[1]; }); }); return b[2] < b[0] ? null : b; }
  function gira(p, a, c) { var k = Math.cos(a), s = Math.sin(a); c = c || [0, 0]; return p.map(function (q) { var x = q[0] - c[0], y = q[1] - c[1]; return [c[0] + x * k - y * s, c[1] + x * s + y * k]; }); }
  function segDist(p, a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0, q = [a[0] + t * dx, a[1] + t * dy]; return { d: dist(p, q), q: q, t: t }; }
  function borde(p, q) { var m = 1e9; for (var i = 0; i < p.length; i++) m = Math.min(m, segDist(q, p[i], p[(i + 1) % p.length]).d); return m; }
  function perimetro(p) { var s = 0; for (var i = 0; i < p.length; i++) s += dist(p[i], p[(i + 1) % p.length]); return s; }
  function largo(p) { var s = 0; for (var i = 1; i < p.length; i++) s += dist(p[i - 1], p[i]); return s; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function red(p) { return p.map(function (q) { return [r2(q[0]), r2(q[1])]; }); }
  // Punto interior más alejado del borde (para rótulos y parques en polígonos cóncavos)
  function interior(p) {
    var c = centro(p), b = caja([p]), best = dentro(p, c) ? { q: c, d: borde(p, c) * 1.15 } : { q: c, d: -1 }, s = Math.max(b[2] - b[0], b[3] - b[1]) / 14;
    for (var x = b[0] + s / 2; x < b[2]; x += s) for (var y = b[1] + s / 2; y < b[3]; y += s) { var q = [x, y]; if (dentro(p, q)) { var d = borde(p, q); if (d > best.d) best = { q: q, d: d }; } } return best;
  }

  /* ---------- Operaciones entre polígonos (Clipper trabaja en milímetros enteros) ---------- */
  function aC(p) { var o = p.map(function (q) { return { X: Math.round(q[0] * K), Y: Math.round(q[1] * K) }; }); if (!C.Clipper.Orientation(o)) o.reverse(); return o; }
  function deC(p) { return p.map(function (q) { return [q.X / K, q.Y / K]; }); }
  function op(t, A, B) {
    var c = new C.Clipper(), o = new C.Paths(); if (!A.length) return [];
    c.AddPaths(A.map(aC), C.PolyType.ptSubject, true); if (B && B.length) c.AddPaths(B.map(aC), C.PolyType.ptClip, true);
    c.Execute(t, o, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero); C.Clipper.CleanPolygons(o, 6); return o.filter(function (p) { return p.length > 2; });
  }
  // Resultado como contornos exteriores (sin huecos); con true regresa también los huecos, con sentido contrario
  function sal(o, h) { return o.filter(function (p) { return h || C.Clipper.Orientation(p); }).map(deC).filter(function (p) { return area(p) > 0.05; }); }
  function une(A, h) { return sal(op(C.ClipType.ctUnion, A), h); }
  function resta(A, B, h) { return sal(op(C.ClipType.ctDifference, A, B), h); }
  function cruza(A, B, h) { return sal(op(C.ClipType.ctIntersection, A, B), h); }
  function desfasa(A, d, recto, h) { var f = new C.ClipperOffset(3, 0.02 * K), o = new C.Paths(); f.AddPaths(op(C.ClipType.ctUnion, A), recto ? C.JoinType.jtMiter : C.JoinType.jtRound, C.EndType.etClosedPolygon); f.Execute(o, d * K); return sal(o, h); }
  function franja(p, w) { var f = new C.ClipperOffset(2, 0.02 * K), o = new C.Paths(); f.AddPath(p.map(function (q) { return { X: Math.round(q[0] * K), Y: Math.round(q[1] * K) }; }), C.JoinType.jtRound, C.EndType.etOpenButt); f.Execute(o, w / 2 * K); return sal(o); }
  function mayor(L) { var b = null, m = 0; L.forEach(function (p) { var a = area(p); if (a > m) { m = a; b = p; } }); return b; }
  function suma(L) { return L.reduce(function (s, p) { return s + area2(p); }, 0); } // con huecos en sentido contrario
  function neta(L) { return Math.abs(suma(L)); }
  function funde(A) { return desfasa(desfasa(A, 0.12, true), -0.12, true); } // une vecinos aunque tengan una rendija
  function limpia(p) { var o = p.filter(function (q, i) { return dist(q, p[(i + 1) % p.length]) > 0.03; }), n; do { n = o.length; o = o.filter(function (q, i) { if (o.length < 4) return true; var a = o[(i + o.length - 1) % o.length], b = o[(i + 1) % o.length]; return segDist(q, a, b).d > 0.015; }); } while (o.length < n && o.length > 3); return red(o); }
  function recorridoDentro(p, polis) { // tramos de una línea que caen dentro de alguno de los polígonos
    var o = [], cur = null; for (var i = 1; i < p.length; i++) { var L = dist(p[i - 1], p[i]), n = Math.max(1, Math.ceil(L / 1.5)); for (var j = i === 1 ? 0 : 1; j <= n; j++) { var t = j / n, q = [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t], ok = polis.some(function (z) { return dentro(z, q); }); if (ok) { if (!cur) { cur = []; o.push(cur); } cur.push(q); } else cur = null; } }
    return o.filter(function (r) { return largo(r) > 6; }).map(function (r) { return simplifica(r, 0.05); });
  }
  function simplifica(p, e) { if (p.length < 3) return p; var m = 0, k = 0; for (var i = 1; i < p.length - 1; i++) { var d = segDist(p[i], p[0], p[p.length - 1]).d; if (d > m) { m = d; k = i; } } return m <= e ? [p[0], p[p.length - 1]] : simplifica(p.slice(0, k + 1), e).slice(0, -1).concat(simplifica(p.slice(k), e)); }

  /* ---------- Documento ---------- */
  function nuevo() { return { v: 1, meta: {}, norte: 0, terreno: [], clusters: [], vias: [], lotes: [], areas: [], pts: [], modelos: [], res: { f: 3, l: 0, b: 2 }, capas: {}, sig: 1 }; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function sanear(d) {
    var o = nuevo(); if (!d || typeof d !== 'object') return o; d = clone(d);
    var pol = function (p, n) { return Array.isArray(p) && p.length >= n && p.every(function (q) { return Array.isArray(q) && isFinite(q[0]) && isFinite(q[1]) && q[0] !== null && q[1] !== null; }); };
    if (pol(d.terreno, 3)) o.terreno = d.terreno; ['meta', 'capas'].forEach(function (k) { if (d[k] && typeof d[k] === 'object') o[k] = d[k]; }); o.norte = +d.norte || 0;
    if (d.res) ['f', 'l', 'b'].forEach(function (k) { if (d.res[k] >= 0 && d.res[k] <= 30) o.res[k] = +d.res[k]; });
    ['clusters', 'lotes', 'areas'].forEach(function (k) { o[k] = (d[k] || []).filter(function (e) { return e && pol(e.p, 3); }); }); o.vias = (d.vias || []).filter(function (e) { return e && pol(e.p, 2) && e.w > 0; });
    o.pts = (d.pts || []).filter(function (e) { return e && isFinite(e.x) && isFinite(e.y); }); o.modelos = (d.modelos || []).filter(function (m) { return m && m.w > 0 && m.d > 0; }); if (d.fondo && d.fondo.src && /^data:image\//.test(d.fondo.src)) o.fondo = d.fondo;
    var s = 0, all = o.clusters.concat(o.vias, o.lotes, o.areas, o.pts, o.modelos); all.forEach(function (e) { if (e.i > s) s = e.i; }); all.forEach(function (e) { if (!(e.i > 0)) e.i = ++s; }); o.sig = s + 1;
    o.areas.forEach(function (a) { if (!AREAS[a.k]) a.k = 'verde'; }); o.clusters.forEach(function (c) { c.op = Object.assign({}, OP, c.op); if (!TIPOS[c.op.tipo]) c.op.tipo = 'malla'; });
    var ids = {}; o.modelos.forEach(function (m) { ids[m.i] = 1; }); o.lotes.forEach(function (l) { if (l.m && !ids[l.m]) delete l.m; }); return o;
  }
  function mete(doc, k, e) { e.i = doc.sig++; doc[k].push(e); return e; }
  function vacio(doc) { return !doc.terreno.length && !doc.clusters.length && !doc.lotes.length; }
  function cluster(doc, i) { return doc.clusters.filter(function (c) { return c.i === i; })[0]; }
  function modelo(doc, i) { return doc.modelos.filter(function (m) { return m.i === i; })[0]; }
  function opAuto(p) { // parámetros de arranque según el tamaño del clúster
    var a = area(p), o = Object.assign({}, OP), t = local(p), w = Math.min(t.L, t.W);
    if (w < 62 || a < 6000) { o.tipo = 'privada'; o.f = a < 3000 ? 8 : 10; o.d = Math.max(10, Math.min(20, Math.round((w - 9) / 2))); o.calle = a < 3000 ? 5 : 6; o.banq = a < 3000 ? 1 : 1.2; o.verde = 0; o.perim = false; o.retorno = a > 3000; } else if (a < 16000) o.perim = false; else if (a > 90000) { o.f = 12; o.d = 25; o.calle = 8; o.mz = 140; }
    return o;
  }
  function creaCluster(doc, p, n) { var q = p; if (doc.terreno.length) q = mayor(cruza([p], [doc.terreno])); if (q && doc.clusters.length) q = mayor(resta([q], doc.clusters.map(function (c) { return c.p; }))); if (!q || area(q) < 60) return null; q = limpia(q); return mete(doc, 'clusters', { n: n || 'Clúster ' + letra(doc.clusters.length), p: q, op: opAuto(q) }); }
  function letra(n) { var s = ''; n++; while (n > 0) { s = String.fromCharCode(65 + (n - 1) % 26) + s; n = Math.floor((n - 1) / 26); } return s; }
  // Eje largo de un polígono: ángulo de su arista dominante y medidas de la caja girada
  function local(p, ang) {
    var a = ang, b; if (a == null) { var best = null; p.forEach(function (q, i) { var r = p[(i + 1) % p.length], l = dist(q, r); if (l < 2) return; var t = Math.atan2(r[1] - q[1], r[0] - q[0]), g = caja([gira(p, -t)]), s = (g[2] - g[0]) * (g[3] - g[1]) / (1 + l * 1e-4); if (!best || s < best.s) best = { s: s, a: t }; }); a = best ? best.a : 0; b = caja([gira(p, -a)]); if (b[3] - b[1] > b[2] - b[0]) a += PI / 2; while (a > PI / 2 + 1e-6) a -= PI; while (a <= -PI / 2 + 1e-6) a += PI; }
    b = caja([gira(p, -a)]); return { a: a, b: b, L: b[2] - b[0], W: b[3] - b[1] };
  }

  /* ---------- Reparto del terreno en clústers con una avenida entre ellos ---------- */
  function reparte(doc, n, av, banq) {
    if (doc.terreno.length < 3) return 0; var t = local(doc.terreno), T = gira(doc.terreno, -t.a), tot = area(T), s = av + 2 * banq, x0 = t.b[0], cortes = [], i;
    var izq = function (x) { return suma(cruza([T], [[[t.b[0] - 9, t.b[1] - 9], [x, t.b[1] - 9], [x, t.b[3] + 9], [t.b[0] - 9, t.b[3] + 9]]])); };
    for (i = 1; i < n; i++) { var lo = x0, hi = t.b[2], ob = tot * i / n; for (var k = 0; k < 40; k++) { var m = (lo + hi) / 2; if (Math.abs(izq(m)) < ob) lo = m; else hi = m; } cortes.push(lo); }
    var X = [t.b[0] - 1].concat(cortes, [t.b[2] + 1]), h = 0; doc.clusters = []; doc.lotes = []; doc.vias = []; doc.areas = doc.areas.filter(function (a) { return !a.gen; });
    for (i = 0; i < n; i++) { var a0 = X[i] + (i ? s / 2 : 0), a1 = X[i + 1] - (i < n - 1 ? s / 2 : 0), q = mayor(cruza([T], [[[a0, t.b[1] - 9], [a1, t.b[1] - 9], [a1, t.b[3] + 9], [a0, t.b[3] + 9]]])); if (q && area(q) > 60) { q = limpia(gira(q, t.a)); mete(doc, 'clusters', { n: 'Clúster ' + letra(h++), p: q, op: opAuto(q) }); } }
    cortes.forEach(function (x, j) { recorridoDentro(gira([[x, t.b[1] - 5], [x, t.b[3] + 5]], t.a), [doc.terreno]).forEach(function (p) { mete(doc, 'vias', { n: n > 2 ? 'Avenida ' + (j + 1) : 'Avenida principal', p: red(p), w: av, b: banq, av: 1 }); }); });
    return h;
  }

  /* ---------- Lotificación de un clúster ---------- */
  function libera(doc, cl) { doc.lotes = doc.lotes.filter(function (l) { return l.cl !== cl.i; }); doc.areas = doc.areas.filter(function (a) { return !(a.cl === cl.i && a.gen); }); doc.vias = doc.vias.filter(function (v) { return !(v.cl === cl.i && v.gen); }); }
  function lotifica(doc, cl) {
    var o = cl.op, s = o.calle + 2 * o.banq, viejos = doc.lotes.filter(function (l) { return l.cl === cl.i && l.m; }); libera(doc, cl);
    var base = [cl.p], fijas = doc.areas.filter(function (a) { return cruza([a.p], [cl.p]).length; }).map(function (a) { return a.p; }), vias = doc.vias.filter(function (v) { return !v.gen; });
    if (o.perim && o.tipo !== 'privada') base = desfasa(base, -s, true);
    if (fijas.length) base = resta(base, fijas); if (vias.length) base = resta(base, [].concat.apply([], vias.map(function (v) { return franja(v.p, v.w + 2 * v.b); })));
    base = base.filter(function (p) { return area(p) > o.f * o.d * 0.5; }); if (!base.length) return { lotes: 0, error: 'El clúster es muy chico para esa calle y ese lote. Baja el ancho de calle o la medida del lote.' };
    var R = { L: [], V: [], S: [] }, t = local(cl.p, o.ang);
    (o.tipo === 'anillo' ? anillo : o.tipo === 'privada' ? privada : malla)(base, o, s, t, R, cl);
    if (o.perim && o.tipo !== 'privada') { var e = mayor(desfasa([cl.p], -s / 2, true)); if (e) R.V.push(e.concat([e[0]])); }
    // sobrantes: se suman al vecino si no lo deforman; si no, quedan como área verde
    var meta = o.f * o.d, min = meta * 0.62, ok = R.L.filter(function (l) { return area(l.p) >= min && ancho(l.p, l.a) >= o.f * 0.55; }), resto = R.L.filter(function (l) { return ok.indexOf(l) < 0; });
    resto.forEach(function (l) { var A = area(l.p); if (A < 1) return; var v = ok.filter(function (q) { return q.fila === l.fila && Math.abs(q.k - l.k) === 1 && area(q.p) + A < meta * 1.7; })[0], u = v && funde([v.p, l.p]); if (u && u.length === 1 && area(u[0]) < area(cierre(u[0])) * 1.16) v.p = u[0]; else R.S.push(l.p); });
    // parque: manzanas (o partes) más cercanas al centro hasta llegar al porcentaje pedido
    var goal = area(cl.p) * o.verde / 100, hay = R.S.reduce(function (q, p) { return q + area(p); }, 0) + fijas.reduce(function (q, p) { return q + neta(cruza([p], [cl.p])); }, 0), c0 = interior(cl.p).q, bl = {}, par = [];
    if (o.tipo !== 'anillo' && goal - hay > meta) {
      ok.forEach(function (l) { (bl[l.mz] = bl[l.mz] || []).push(l); }); var orden = Object.keys(bl).map(function (k) { var cs = bl[k].map(function (l) { return centro(l.p); }), m = [0, 0]; cs.forEach(function (q) { m[0] += q[0] / cs.length; m[1] += q[1] / cs.length; }); return { k: k, c: m, d: dist(m, c0) }; }).sort(function (a, b) { return a.d - b.d; });
      for (var i = 0; i < orden.length && goal - hay > meta * 0.5; i++) { var g = bl[orden[i].k].slice().sort(function (a, b) { return dist(centro(a.p), orden[i].c) - dist(centro(b.p), orden[i].c); }); for (var j = 0; j < g.length && goal - hay > meta * 0.5; j++) { par.push(g[j]); hay += area(g[j].p); } }
      ok = ok.filter(function (l) { return par.indexOf(l) < 0; });
    }
    var nv = 0; funde(par.map(function (l) { return l.p; })).forEach(function (p) { mete(doc, 'areas', { k: 'verde', n: nv++ ? 'Parque ' + (nv) : 'Parque', p: limpia(p), cl: cl.i, gen: 1 }); });
    (R.P || []).forEach(function (p) { mete(doc, 'areas', { k: 'verde', n: 'Parque central', p: limpia(p), cl: cl.i, gen: 1 }); });
    if (R.S.length) funde(R.S).forEach(function (p) { if (area(p) > 4) mete(doc, 'areas', { k: 'verde', n: 'Área verde', p: limpia(p), cl: cl.i, gen: 1 }); });
    ok.forEach(function (l) { mete(doc, 'lotes', { cl: cl.i, mz: l.mz, p: limpia(l.p), a: Math.round(l.a * 1e4) / 1e4 }); });
    R.V.forEach(function (p) { mete(doc, 'vias', { n: '', p: red(simplifica(p, 0.05)), w: o.calle, b: o.banq, cl: cl.i, gen: 1 }); });
    numera(doc, true); if (viejos.length) asigna(doc, 'mezcla', cl.i); return { lotes: ok.length };
  }
  function cierre(p) { var q = p.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }), f = function (L) { var h = []; L.forEach(function (r) { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (r[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (r[0] - h[h.length - 2][0]) <= 0) h.pop(); h.push(r); }); h.pop(); return h; }; return f(q).concat(f(q.slice().reverse())); }
  function pieza(base, q) { return cruza([q], base); }
  function caja4(x0, y0, x1, y1) { return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }

  // Manzanas rectas: franjas de lotes espalda con espalda, separadas por calles
  function malla(base, o, s, t, R) {
    var B = base.map(function (p) { return gira(p, -t.a); }), b = caja(B), W = b[2] - b[0], H = b[3] - b[1], filas = [], calles = [], d = o.d, y, k, i, mz = 0;
    if (o.perim) { k = Math.max(1, Math.floor((H + s) / (2 * d + s))); var solo = H - (k * (2 * d + s) - s) >= d * 0.8 + s ? 1 : 0; d = Math.min(d * 1.15, (H - (k - 1) * s - solo * s) / (2 * k + solo)); y = b[1] + Math.max(0, (H - (2 * k + solo) * d - (k - 1 + solo) * s) / 2);
      for (i = 0; i < k; i++) { filas.push([y, y + d, -1, 1], [y + d, y + 2 * d, 1, 0]); y += 2 * d; if (i < k - 1 || solo) { calles.push(y + s / 2); y += s; } } if (solo) filas.push([y, y + d, -1, 1]);
    } else if (H < 2 * d * 0.8 + s) { filas.push([b[1], b[3] - s, 1, 1]); calles.push(b[3] - s / 2);
    } else { k = Math.max(0, Math.floor((H - 2 * d - s) / (2 * d + s) + 0.12)); d = (H - (k + 1) * s) / (2 * k + 2); if (d > o.d * 1.3) d = o.d * 1.3; y = b[1]; filas.push([y, y + d, 1, 1, 1]); y += d; for (i = 0; i <= k; i++) { calles.push(y + s / 2); y += s; if (i < k) { filas.push([y, y + d, -1, 1], [y + d, y + 2 * d, 1, 0]); y += 2 * d; } } filas.push([y, y + d, -1, 1, 1]); if (b[3] - y - d > 0.5) R.S.push.apply(R.S, pieza(B, caja4(b[0], y + d, b[2], b[3])).map(function (p) { return gira(p, t.a); })); }
    var cruzan = o.perim || filas.length > 2, nc = Math.max(1, Math.round((W + s) / (o.mz + s))); if (!o.perim && cruzan) nc = Math.max(2, nc); var bw = (W - (nc - 1) * s) / nc, x, c;
    filas.forEach(function (f, fi) {
      if (f[3]) mz++; var cols = f[4] ? 1 : nc, w = f[4] ? W : bw; if (!f[4]) f.m0 = f[3] ? mz : filas[fi - 1].m0;
      for (c = 0; c < cols; c++) { x = b[0] + c * (bw + s); var n = Math.max(1, Math.floor(w / o.f + 0.02)), q = w / n; for (i = 0; i < n; i++) pieza(B, caja4(x + i * q, f[0], x + (i + 1) * q, f[1])).forEach(function (p) { R.L.push({ p: gira(p, t.a), a: t.a + f[2] * PI / 2, mz: (f[4] ? mz * 100 : f.m0 * 100 + c), fila: fi + '|' + c, k: i }); }); }
    });
    calles.forEach(function (y) { R.V.push.apply(R.V, recorridoDentro([[b[0], y], [b[2], y]], B).map(function (p) { return gira(p, t.a); })); });
    if (cruzan) for (c = 1; c < nc; c++) { x = b[0] + c * bw + (c - 0.5) * s; var y0 = o.perim ? b[1] : calles[0], y1 = o.perim ? b[3] : calles[calles.length - 1]; if (y1 - y0 > 1) R.V.push.apply(R.V, recorridoDentro([[x, y0], [x, y1]], B).map(function (p) { return gira(p, t.a); })); }
    if (o.perim && filas[0][0] - b[1] > 0.5) [[b[1], filas[0][0]], [filas[filas.length - 1][1], b[3]]].forEach(function (z) { R.S.push.apply(R.S, pieza(B, caja4(b[0], z[0], b[2], z[1])).map(function (p) { return gira(p, t.a); })); });
  }

  // Anillos alrededor de un parque central (redondo u oblongo), con calles radiales
  function anillo(base, o, s, t, R, cl) {
    var B = base.map(function (p) { return gira(p, -t.a); }), G = mayor(B), ce = interior(G), b = caja(B), W = b[3] - b[1], L = b[2] - b[0], cx, cy;
    cx = L > W * 1.25 ? (b[0] + b[2]) / 2 : ce.q[0]; cy = L > W * 1.25 ? (b[1] + b[3]) / 2 : ce.q[1]; if (!dentro(G, [cx, cy])) { cx = ce.q[0]; cy = ce.q[1]; }
    var a = L > W * 1.25 ? (L - W) / 2 * 0.98 : 0, Ap = area(cl.p) * Math.max(3, o.verde) / 100, r0 = (-4 * a + Math.sqrt(16 * a * a + 4 * PI * Ap)) / (2 * PI), Rm = 0, d = o.d; r0 = Math.max(8, Math.min(r0, W / 2 - 2 * d));
    B.forEach(function (p) { p.forEach(function (q) { var dx = Math.max(0, Math.abs(q[0] - cx) - a); Rm = Math.max(Rm, Math.hypot(dx, q[1] - cy)); }); });
    // ajusta el fondo para que el último anillo llegue a la orilla
    var lib = W / 2 - r0 - d - s, nv = Math.max(0, Math.round((lib + s) / (2 * d + s))); if (nv > 0) { var dd = (W / 2 - r0 - nv * s) / (2 * nv + 1); if (dd > d * 0.85 && dd < d * 1.25) d = dd; }
    function punto(sg, u, r) { return sg === 0 ? [cx - a + u, cy - r] : sg === 1 ? [cx + a + Math.sin(u) * r, cy - Math.cos(u) * r] : sg === 2 ? [cx + a - u, cy + r] : [cx - a - Math.sin(u) * r, cy + Math.cos(u) * r]; }
    function nor(sg, u) { return sg === 0 ? -PI / 2 : sg === 1 ? u - PI / 2 : sg === 2 ? PI / 2 : u + PI / 2; }
    var rad = [], sgs = a > 0.5 ? [0, 1, 2, 3] : [1, 3], rmed = (r0 + W / 2) / 2;
    sgs.forEach(function (sg) { var tot = sg % 2 ? PI : 2 * a, len = sg % 2 ? PI * rmed : 2 * a, n = sg % 2 ? Math.max(1, Math.round(len / Math.max(35, o.mz * 0.6))) : Math.max(0, Math.round(len / Math.max(35, o.mz * 0.6)) - 1); if (sg % 2 && n % 2 === 0) n++; for (var i = 0; i < n; i++) rad.push({ sg: sg, u: tot * (sg % 2 ? (i + 0.5) / n : (i + 1) / (n + 1)), main: sg % 2 && i === (n - 1) / 2 }); });
    var anillos = [[r0, r0 + d, 1, 0]], r = r0 + d, mz = 1, calles = [r + s / 2]; r += s; while (r < Rm - 4 && anillos.length < 40) { mz++; anillos.push([r, r + d, -1, mz], [r + d, r + 2 * d, 1, mz]); r += 2 * d; if (r < Rm) calles.push(r + s / 2); r += s; }
    var tiras = {}; rad.forEach(function (q, i) { var p0 = punto(q.sg, q.u, q.main ? r0 - 1 : r0 + d + 0.01), p1 = punto(q.sg, q.u, Rm + 5); tiras[i] = franja([p0, p1], s); R.V.push.apply(R.V, recorridoDentro([p0, p1], B).map(function (p) { return gira(p, t.a); })); });
    var TT = [].concat.apply([], Object.keys(tiras).map(function (k) { return tiras[k]; }));
    anillos.forEach(function (A, ai) {
      var rm = (A[0] + A[1]) / 2;
      sgs.forEach(function (sg) {
        var tot = sg % 2 ? PI : 2 * a, m = rad.filter(function (q) { return q.sg === sg && (ai || q.main); }).map(function (q) { return q.u; }).sort(function (x, y) { return x - y; }), E = [0].concat(m, [tot]), hw = sg % 2 ? s / 2 / rm : s / 2;
        for (var j = 0; j + 1 < E.length; j++) { var u0 = E[j] + (j ? hw : 0), u1 = E[j + 1] - (j + 2 < E.length ? hw : 0), len = (u1 - u0) * (sg % 2 ? rm : 1); if (len < o.f * 0.4) { if (len > 0.5) sector(sg, E[j], E[j + 1], A, 0, 1, ai, j, 1); continue; } var n = Math.max(1, Math.floor(len / o.f + 0.05)); for (var i = 0; i < n; i++) sector(sg, i ? u0 + (u1 - u0) * i / n : E[j], i < n - 1 ? u0 + (u1 - u0) * (i + 1) / n : E[j + 1], A, i, n, ai, j); }
      });
    });
    function sector(sg, u0, u1, A, i, n, ai, j, sob) {
      var st = sg % 2 ? Math.max(1, Math.ceil((u1 - u0) / 0.07)) : 1, p = [], q; for (q = 0; q <= st; q++) p.push(punto(sg, u0 + (u1 - u0) * q / st, A[1])); for (q = st; q >= 0; q--) p.push(punto(sg, u0 + (u1 - u0) * q / st, A[0]));
      resta(cruza([p], B), TT).forEach(function (z) { z = gira(z, t.a); if (sob) { R.S.push(z); return; } R.L.push({ p: z, a: nor(sg, (u0 + u1) / 2) + (A[2] < 0 ? PI : 0) + t.a, mz: 1000 + A[3] * 100 + sg * 20 + j, fila: ai + '|' + sg + '|' + j, k: i }); });
    }
    function lazo(r) { var p = [], q; if (a > 0.5) p.push(punto(0, 0, r)); for (q = 0; q <= 24; q++) p.push(punto(1, PI * q / 24, r)); for (q = 0; q <= 24; q++) p.push(punto(3, PI * q / 24, r)); p.push(p[0]); return p; }
    calles.forEach(function (r) { R.V.push.apply(R.V, recorridoDentro(lazo(r), B).map(function (p) { return gira(p, t.a); })); });
    R.P = cruza([lazo(r0).slice(0, -1)], B).map(function (p) { return gira(p, t.a); });
  }

  // Privada: una sola calle al centro, lotes a ambos lados y, si cabe, retorno y lotes de cabecera
  function privada(base, o, s, t, R) {
    var B = base.map(function (p) { return gira(p, -t.a - (o.inv ? PI : 0)); }), an = t.a + (o.inv ? PI : 0), b = caja(B), L = b[2] - b[0], yc = centro(mayor(B))[1], g = function (p) { return gira(p, an); }, ex = [], i;
    for (i = 0; i <= 20; i++) { var tr = recorridoDentro([[b[0] + 1 + (L - 2) * i / 20, b[1] - 1], [b[0] + 1 + (L - 2) * i / 20, b[3] + 1]], B)[0]; if (tr) ex.push((tr[0][1] + tr[tr.length - 1][1]) / 2); } if (ex.length) { ex.sort(function (x, y) { return x - y; }); yc = ex[ex.length >> 1]; }
    var W = Math.min(b[3] - yc, yc - b[1]), cab = L > o.d * 2 + 14 && W * 2 > o.f * 1.8 ? 1 : 0, rt = o.retorno && L > 45 && W > s / 2 + 7 ? Math.max(s / 2 + 2, 8.5) : 0, x1 = b[2] - (cab ? Math.min(o.d, L * 0.3) : 0), ctr = [x1 - rt, yc], calle = [caja4(b[0] - 2, yc - s / 2, rt ? ctr[0] : x1, yc + s / 2)];
    if (rt) { var c = []; for (i = 0; i < 40; i++) c.push([ctr[0] + Math.cos(i * PI / 20) * rt, yc + Math.sin(i * PI / 20) * rt]); calle.push(c); }
    [[-1, b[1] - 1, yc], [1, yc, b[3] + 1]].forEach(function (z, zi) {
      var n = Math.max(1, Math.round((x1 - b[0]) / o.f - 0.3)), f = (x1 - b[0]) / n; for (i = 0; i < n; i++) resta(pieza(B, caja4(b[0] + i * f, z[1], b[0] + (i + 1) * f, z[2])), calle).forEach(function (p) {
        var h = caja([p]), dp = h[3] - h[1], fr = yc + z[0] * s / 2; if (dp > o.d * 1.8) { var c = fr + z[0] * o.d; cruza([p], [caja4(b[0] - 9, Math.min(c, z[0] * 1e4), b[2] + 9, Math.max(c, z[0] * 1e4))]).forEach(function (q) { R.S.push(g(q)); }); resta([p], [caja4(b[0] - 9, Math.min(c, z[0] * 1e4), b[2] + 9, Math.max(c, z[0] * 1e4))]).forEach(function (q) { alta(q, i); }); } else alta(p, i);
        function alta(q, i) { R.L.push({ p: g(q), a: an - z[0] * PI / 2, mz: zi + 1, fila: 'z' + zi, k: i }); }
      });
    });
    if (cab) { var H = pieza(B, caja4(x1, b[1] - 1, b[2] + 1, b[3] + 1)), h = caja(H.length ? H : [[[x1, yc], [x1, yc]]]), m = Math.max(1, Math.floor((h[3] - h[1]) / o.f)), q = (h[3] - h[1]) / m; for (i = 0; i < m; i++) { var y0 = h[1] + i * q, y1 = y0 + q, toca = y1 > yc - Math.max(rt, s / 2) * 0.9 && y0 < yc + Math.max(rt, s / 2) * 0.9; cruza(H, [caja4(x1, y0, b[2] + 1, y1)]).forEach(function (p) { if (toca) R.L.push({ p: g(p), a: an + PI, mz: 3, fila: 'c', k: i }); else R.S.push(g(p)); }); } }
    R.V.push(g([[b[0], yc], [ctr[0], yc]]));
  }

  /* ---------- Frente, fondo, tipos y numeración ---------- */
  function enFrente(p, a) { return gira(p, PI / 2 - a); } // con el frente hacia +Y
  function corte(q, y) { var x = []; for (var i = 0; i < q.length; i++) { var a = q[i], b = q[(i + 1) % q.length]; if ((a[1] > y) !== (b[1] > y)) x.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } return x.length ? [Math.min.apply(null, x), Math.max.apply(null, x)] : null; }
  function ancho(p, a) { var q = enFrente(p, a), b = caja([q]), h = b[3] - b[1], z = [0.12, 0.3, 0.5].map(function (t) { var c = corte(q, b[3] - h * t); return c ? c[1] - c[0] : 0; }); return Math.max(z[0], Math.min(z[1], z[2])); }
  function medidas(l, a) { var q = enFrente(l.p, a == null ? l.a || 0 : a), b = caja([q]), h = b[3] - b[1], c = corte(q, b[3] - Math.min(3, h * 0.2)); return { f: c ? c[1] - c[0] : b[2] - b[0], d: h, m2: area(l.p) }; }
  // Frente de un lote dibujado a mano: la arista más larga que da a la calle
  function orienta(doc) {
    var sin = doc.lotes.filter(function (l) { return l.a == null; }); if (!sin.length) return; var ob = doc.lotes.concat(doc.areas).map(function (e) { return { e: e, b: caja([e.p]) }; }), vias = doc.vias.filter(function (v) { return !v.gen; }).map(function (v) { return { v: v, z: franja(v.p, v.w + 2 * v.b)[0] }; }).filter(function (v) { return v.z; });
    sin.forEach(function (l) {
      var cl = cluster(doc, l.cl), w = area2(l.p) > 0 ? 1 : -1, sc = {}, best = null, ce = centro(l.p);
      l.p.forEach(function (a, i) { var b = l.p[(i + 1) % l.p.length], L = dist(a, b); if (L < 0.4) return; var n = [(b[1] - a[1]) / L * w, -(b[0] - a[0]) / L * w], ab = 0, N = Math.max(1, Math.round(L / 3)); for (var j = 0; j < N; j++) { var t = (j + 0.5) / N, q = [a[0] + (b[0] - a[0]) * t + n[0] * 2.6, a[1] + (b[1] - a[1]) * t + n[1] * 2.6], calle = (cl && dentro(cl.p, q)) || vias.some(function (v) { return dentro(v.z, q); }); if (calle && !ob.some(function (o) { return o.e !== l && q[0] > o.b[0] && q[0] < o.b[2] && q[1] > o.b[1] && q[1] < o.b[3] && dentro(o.e.p, q); })) ab += L / N; } if (!ab) return; var g = Math.atan2(n[1], n[0]), k = Object.keys(sc).filter(function (h) { return Math.cos(g - sc[h].g) > 0.82; })[0]; if (k == null) sc[i] = { g: g, s: ab, x: n[0] * ab, y: n[1] * ab }; else { sc[k].s += ab; sc[k].x += n[0] * ab; sc[k].y += n[1] * ab; } });
      Object.keys(sc).forEach(function (k) { if (!best || sc[k].s > best.s) best = sc[k]; }); if (best && best.s > 1.5) { l.a = Math.atan2(best.y, best.x); return; }
      var P = cl && doc.areas.filter(function (x) { return dentro(cl.p, centro(x.p)); }).sort(function (x, y) { return area(y.p) - area(x.p); })[0], c = P ? interior(P.p).q : cl ? centro(cl.p) : [ce[0], ce[1] - 1], lo = null; if (P) { var m = 1e9; P.p.forEach(function (q, i) { var r = segDist(ce, q, P.p[(i + 1) % P.p.length]); if (r.d < m) { m = r.d; c = r.q; } }); }
      l.p.forEach(function (a, i) { var b = l.p[(i + 1) % l.p.length], L = dist(a, b); if (L < 2) return; var n = [(b[1] - a[1]) / L * w, -(b[0] - a[0]) / L * w], v = [ce[0] - c[0], ce[1] - c[1]], s = (n[0] * v[0] + n[1] * v[1]) / (Math.hypot(v[0], v[1]) || 1); if (!lo || s > lo.s) lo = { s: s, a: Math.atan2(n[1], n[0]) }; }); l.a = lo ? lo.a : 0;
    });
  }
  // todo = true renumera desde 1 (por clúster y manzana); si no, conserva los números y solo completa los que faltan
  function numera(doc, todo) {
    orienta(doc); var o = {}, mz = {}, c = 0, usados = {}, n = 0; doc.clusters.forEach(function (k, i) { o[k.i] = i; }); if (doc.lotes.every(function (l) { return !l.num; })) todo = true;
    doc.lotes.map(function (l, i) { return [l, i]; }).sort(function (a, b) { return (o[a[0].cl] == null ? 99 : o[a[0].cl]) - (o[b[0].cl] == null ? 99 : o[b[0].cl]) || (a[0].mz || 0) - (b[0].mz || 0) || a[1] - b[1]; }).forEach(function (x) { var l = x[0], k = l.cl + '|' + l.mz; if (!mz[k]) mz[k] = ++c; l.mzn = mz[k]; if (todo) l.num = ++n; else if (usados[l.num]) l.num = 0; else if (l.num) { usados[l.num] = 1; n = Math.max(n, l.num); } });
    if (!todo) doc.lotes.forEach(function (l) { if (!l.num) l.num = ++n; });
  }
  function tipos(doc) {
    var T = []; doc.lotes.map(function (l) { return { l: l, m: medidas(l) }; }).sort(function (a, b) { return b.m.m2 - a.m.m2; }).forEach(function (x) { var t = T.filter(function (t) { return Math.abs(x.m.f - t.f) <= Math.max(0.6, t.f * 0.09) && Math.abs(x.m.d - t.d) <= Math.max(0.8, t.d * 0.09); })[0]; if (!t) T.push({ f: x.m.f, d: x.m.d, l: [x.l], fm: x.m.f, dm: x.m.d, s: x.m.m2 }); else { t.l.push(x.l); t.fm = Math.min(t.fm, x.m.f); t.dm = Math.min(t.dm, x.m.d); t.s += x.m.m2; } });
    T.sort(function (a, b) { return b.l.length - a.l.length; }); return T.map(function (t, i) { return { n: 'Tipo ' + letra(i), f: Math.floor(t.fm * 10 + 0.01) / 10, d: Math.floor(t.dm * 10 + 0.01) / 10, m2: t.s / t.l.length, lotes: t.l.map(function (l) { return l.i; }) }; });
  }

  /* ---------- Casas en los lotes ---------- */
  function rectDentro(q, x0, y0, x1, y1) { var e = 0.02, P = [[x0 + e, y0 + e], [x1 - e, y0 + e], [x1 - e, y1 - e], [x0 + e, y1 - e]]; if (!P.every(function (p) { return dentro(q, p); })) return false; for (var i = 0; i < q.length; i++) { var a = q[i], b = q[(i + 1) % q.length]; for (var j = 0; j <= 4; j++) { var x = a[0] + (b[0] - a[0]) * j / 4, y = a[1] + (b[1] - a[1]) * j / 4; if (x > x0 + e && x < x1 - e && y > y0 + e && y < y1 - e) return false; } } return true; }
  // Lugar de la casa dentro del lote respetando restricciones; null si no cabe
  function coloca(l, m, res) {
    var z = colocaEn(l, m, res, l.a || 0); if (z) return z; var t = medidas(l); if (t.f < t.d * 1.15) return null; // lote más ancho que hondo: la casa puede ir de lado
    return colocaEn(l, m, res, (l.a || 0) + PI / 2) || colocaEn(l, m, res, (l.a || 0) - PI / 2);
  }
  function colocaEn(l, m, res, an) {
    var q = enFrente(l.p, an), b = caja([q]), w = m.w + 2 * res.l, h = m.d + res.f + res.b, y, i; if (b[3] - b[1] < h - 0.05 || b[2] - b[0] < w - 0.05) return null;
    var lim = Math.min(9, b[3] - b[1] - h) + 0.001; for (y = 0; y <= lim + 0.25; y += 0.25) { var y1 = b[3] - Math.min(y, Math.max(0, lim)), c = corte(q, y1 - h / 2); if (!c) continue; var cx = (c[0] + c[1]) / 2, sl = Math.max(0, (c[1] - c[0] - w) / 2); for (i = 0; i <= 8; i++) { var dx = (i % 2 ? 1 : -1) * Math.ceil(i / 2) / 4 * sl, x0 = cx + dx - w / 2; if (rectDentro(q, x0, y1 - h, x0 + w, y1)) { var p = gira([[cx + dx, y1 - res.f - m.d / 2]], an - PI / 2)[0]; return { x: p[0], y: p[1], a: an - PI / 2 }; } } }
    return null;
  }
  function cabe(doc, l, m) { return !!coloca(l, m, doc.res); }
  /* modo: 'mezcla' reparte los modelos que caben, alternados y según su porcentaje (m.pct) · id de modelo: solo ese · 0: quita */
  function asigna(doc, modo, cl, ids) {
    var n = 0, no = 0, U = {}, prev = null; doc.lotes.slice().sort(function (a, b) { return a.num - b.num; }).forEach(function (l) {
      if (cl && l.cl !== cl) return; if (ids && ids.indexOf(l.i) < 0) return; if (modo === 0) { delete l.m; return; }
      var ok = doc.modelos.filter(function (m) { return (modo === 'mezcla' ? m.pct !== 0 : m.i === modo) && cabe(doc, l, m); }); if (!ok.length) { no++; delete l.m; prev = null; return; }
      ok.sort(function (a, b) { return peso(a) - peso(b); }); l.m = ok[0].i; U[l.m] = (U[l.m] || 0) + 1; prev = l.m; n++;
    });
    function peso(m) { return ((U[m.i] || 0) + 1) / (m.pct || 100) + (m.i === prev && modo === 'mezcla' ? 1e-4 : 0); } return { si: n, no: no };
  }
  // Casa rápida: volumetría sencilla a partir de medidas (para armar el conjunto antes de tener los planos)
  function casaRapida(o) {
    var w = o.w, d = o.d, niv = o.niv || 2, co = Math.min(w * 0.48, 2.9 * Math.max(1, o.est || 1)), L = [[[0, 0, w, d - 5.2, 'soc'], [0, d - 5.2, co, 5.2, 'coch'], [co, d - 5.2, w - co, 4.2, 'soc']]], i; if (d < 9) L = [[[0, 0, w, d, 'soc']]];
    for (i = 1; i < niv; i++) L.push([[0, i > 1 ? d * 0.3 : 0, w, (i > 1 ? d * 0.7 : d) - (i > 1 ? 2.2 : 1), 'rec']]); var m2 = 0; L.forEach(function (n) { n.forEach(function (c) { m2 += c[2] * c[3]; }); });
    return { n: o.n, w: r2(w), d: r2(d), niv: niv, rec: o.rec || 3, ban: o.ban || 2, est: o.est || 1, m2: Math.round(m2), niveles: L.map(function (n) { return n.map(function (c) { return [r2(c[0]), r2(c[1]), r2(c[2]), r2(c[3]), c[4]]; }); }), rap: 1 };
  }
  function creaModelo(doc, m) { m.col = m.col || COL[doc.modelos.length % COL.length]; return mete(doc, 'modelos', m); }

  /* ---------- Edición ---------- */
  function areaCl(doc, p) { var c = interior(p).q, k = doc.clusters.filter(function (z) { return dentro(z.p, c); })[0]; return k ? k.i : 0; }
  function creaLote(doc, p) { var q = [p]; if (doc.terreno.length) q = cruza(q, [doc.terreno]); q = mayor(resta(q, doc.lotes.concat(doc.areas.filter(function (a) { return a.k !== 'verde'; })).map(function (e) { return e.p; }))); if (!q || area(q) < 8) return null; q = limpia(q); restaAreas(doc, [q], 'verde'); var c = areaCl(doc, q), l = mete(doc, 'lotes', { cl: c, mz: 9000, p: q }); numera(doc); return l; }
  function restaAreas(doc, Z, k) { var N = []; doc.areas.forEach(function (a) { if (k && a.k !== k) { N.push(a); return; } if (!cruza([a.p], Z).length) { N.push(a); return; } resta([a.p], Z).filter(function (p) { return area(p) > 4; }).forEach(function (p, i) { var e = i ? Object.assign({}, a, { i: doc.sig++ }) : a; e = Object.assign(e, { p: limpia(p) }); N.push(e); }); }); doc.areas = N; }
  function creaArea(doc, p, k, n) { var q = doc.terreno.length ? mayor(cruza([p], [doc.terreno])) : p; if (!q || area(q) < 4) return null; q = limpia(q); if (k !== 'lago') { recorta(doc, [q]); restaAreas(doc, [q]); } var a = mete(doc, 'areas', { k: k, n: n || AREAS[k].n.split(' (')[0], p: q, cl: areaCl(doc, q) }); numera(doc); return a; }
  // Quita una zona a los lotes: el pedazo grande sigue siendo el lote; los pedazos chicos pasan a área verde
  function recorta(doc, Z) { var N = [], t = 0; doc.lotes.forEach(function (l) { var A = area(l.p); if (Math.abs(neta(cruza([l.p], Z))) < 0.3) { N.push(l); return; } t++; resta([l.p], Z).forEach(function (p) { var s = area(p); if (s >= A * 0.45 && s > 40) N.push(Object.assign({}, l, { i: N.indexOf(l) < 0 && !N.some(function (x) { return x.i === l.i; }) ? l.i : doc.sig++, p: limpia(p), a: undefined })); else if (s > 6) mete(doc, 'areas', { k: 'verde', n: 'Área verde', p: limpia(p), cl: l.cl, gen: 1 }); }); }); N.forEach(function (l) { if (l.a === undefined) delete l.a; }); doc.lotes = N; return t; }
  function creaVia(doc, p, w, b, n) { var z = franja(p, w + 2 * b); if (!z.length) return null; if (doc.terreno.length && !cruza(z, [doc.terreno]).length) return null; var t = recorta(doc, z); restaAreas(doc, z); var v = mete(doc, 'vias', { n: n || '', p: red(p), w: w, b: b }); numera(doc); quitaCasas(doc); v.toca = t; return v; }
  function quitaCasas(doc) { doc.lotes.forEach(function (l) { var m = l.m && modelo(doc, l.m); if (l.m && (!m || !cabe(doc, l, m))) delete l.m; }); }
  function divide(doc, a, b) { var L = dist(a, b) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1] * 1e4, u[0] * 1e4], p0 = [a[0] - u[0] * 1e4, a[1] - u[1] * 1e4], p1 = [a[0] + u[0] * 1e4, a[1] + u[1] * 1e4], H = [p0, p1, [p1[0] + n[0], p1[1] + n[1]], [p0[0] + n[0], p0[1] + n[1]]], N = [], t = 0;
    doc.lotes.forEach(function (l) { var s = l.p.map(function (q) { return (q[0] - a[0]) * -u[1] + (q[1] - a[1]) * u[0]; }), c = [], toca; // c: dónde cruza el lote la línea, en metros desde a; se divide si el trazo cubre casi todo el cruce
      l.p.forEach(function (q, i) { var j = (i + 1) % l.p.length, r = l.p[j]; if (s[i] * s[j] < 0) { var k = s[i] / (s[i] - s[j]); c.push((q[0] + (r[0] - q[0]) * k - a[0]) * u[0] + (q[1] + (r[1] - q[1]) * k - a[1]) * u[1]); } });
      var c0 = Math.min.apply(0, c), c1 = Math.max.apply(0, c); toca = c.length > 1 && Math.min(L, c1) - Math.max(0, c0) > (c1 - c0) * 0.8; var A = toca && cruza([l.p], [H]), B = toca && resta([l.p], [H]); if (!toca || !A.length || !B.length || Math.min(neta(A), neta(B)) < 10) { N.push(l); return; } t++; A.concat(B).filter(function (p) { return area(p) > 5; }).forEach(function (p, i) { var e = Object.assign({}, l, { p: limpia(p), i: i ? doc.sig++ : l.i }); delete e.m; N.push(e); }); }); doc.lotes = N; numera(doc); return t; }
  function junta(doc, ids) { var S = doc.lotes.filter(function (l) { return ids.indexOf(l.i) >= 0; }); if (S.length < 2) return 'Elige dos o más lotes que se toquen.'; var u = funde(S.map(function (l) { return l.p; })); if (u.length !== 1) return 'Los lotes elegidos no se tocan entre sí.'; var l = S[0]; l.p = limpia(u[0]); delete l.m; doc.lotes = doc.lotes.filter(function (x) { return x === l || S.indexOf(x) < 0; }); numera(doc); return ''; }
  function aVerde(doc, ids, k) { var S = doc.lotes.filter(function (l) { return ids.indexOf(l.i) >= 0; }); doc.lotes = doc.lotes.filter(function (l) { return S.indexOf(l) < 0; }); funde(S.map(function (l) { return l.p; })).forEach(function (p) { mete(doc, 'areas', { k: k || 'verde', n: AREAS[k || 'verde'].n.split(' (')[0], p: limpia(p), cl: S[0].cl }); }); numera(doc); }

  /* ---------- Banquetas, vialidad y cuadro de áreas ---------- */
  function capasDe(doc) { // geometría derivada: pavimento, banquetas
    var P = [], Q = [], solido = doc.lotes.concat(doc.areas).map(function (e) { return e.p; });
    doc.clusters.forEach(function (c) { if (!doc.lotes.some(function (l) { return l.cl === c.i; }) && !doc.vias.some(function (v) { return v.cl === c.i; })) return; P.push(c.p); });
    var libres = doc.vias.filter(function (v) { return !v.gen; }), z = [], zi = []; libres.forEach(function (v) { z = z.concat(franja(v.p, v.w + 2 * v.b)); zi = zi.concat(franja(v.p, v.w)); }); if (doc.terreno.length) z = z.length ? cruza(z, [doc.terreno], true) : z;
    P.forEach(function (p) { var c = doc.clusters.filter(function (k) { return k.p === p; })[0], s = solido.length ? cruza(solido, [p], true) : [], b = c.op.banq; if (!s.length) return; var u = une(s); if (b > 0) Q = Q.concat(resta(cruza(desfasa(u, b), [p]), solido.concat(zi), true)); });
    if (z.length) Q = Q.concat(resta(resta(z, zi, true), solido.concat(P), true)); var todo = P.length || z.length ? une(P.concat(z)) : []; return { pav: todo, banq: Q, solido: solido };
  }
  function resumen(doc, der) {
    der = der || capasDe(doc); var T = doc.terreno.length ? area(doc.terreno) : 0, o = { terreno: T, lotes: doc.lotes.length, vendible: 0, por: {}, areas: {}, verde: 0, cl: [], modelos: [], min: 1e9, max: 0 }, ocup = 0;
    doc.lotes.forEach(function (l) { var a = area(l.p); o.vendible += a; o.min = Math.min(o.min, a); o.max = Math.max(o.max, a); }); if (!doc.lotes.length) o.min = 0; o.prom = o.lotes ? o.vendible / o.lotes : 0;
    var lagos = doc.areas.filter(function (a) { return a.k === 'lago'; }).map(function (a) { return a.p; }), LG = lagos.length ? neta(une(lagos)) : 0; Object.keys(AREAS).forEach(function (k) { var L = doc.areas.filter(function (a) { return a.k === k; }).map(function (a) { return a.p; }); if (!L.length) return; var v = k === 'lago' ? LG : neta(lagos.length ? resta(L, lagos, true) : une(L, true)); o.areas[k] = v; ocup += v; if (AREAS[k].v) o.verde += v; });
    o.banqueta = neta(der.banq); var pt = der.pav.length ? neta(resta(der.pav, der.solido, true)) : 0; o.vialidad = Math.max(0, pt - o.banqueta); o.reserva = Math.max(0, T - o.vendible - ocup - o.banqueta - o.vialidad); if (T && o.reserva < T * 0.0005) o.reserva = 0;
    o.densidad = T ? o.lotes / (T / 1e4) : 0; o.casas = doc.lotes.filter(function (l) { return l.m; }).length;
    doc.clusters.forEach(function (c) { var L = doc.lotes.filter(function (l) { return l.cl === c.i; }); o.cl.push({ i: c.i, n: c.n, m2: area(c.p), lotes: L.length, vend: L.reduce(function (s, l) { return s + area(l.p); }, 0), casas: L.filter(function (l) { return l.m; }).length }); });
    doc.modelos.forEach(function (m) { o.modelos.push({ i: m.i, n: m.n, m2: m.m2, c: doc.lotes.filter(function (l) { return l.m === m.i; }).length }); }); o.construccion = o.modelos.reduce(function (s, m) { return s + m.c * m.m2; }, 0); o.vialm = doc.vias.reduce(function (s, v) { return s + largo(v.p); }, 0); return o;
  }

  /* ---------- Cuadro de construcción: rumbos y distancias, o coordenadas ---------- */
  function cuadro(txt) {
    var P = [[0, 0]], xy = [], rum = 0, err = null, t = String(txt || '').replace(/[’′´`]/g, "'").replace(/[”″“]|''/g, '"');
    t.split(/\n|;/).forEach(function (li, i) {
      li = li.trim(); if (!li || err) return; var m = /\b([NS])\s*(\d{1,3})(?:\s*[°ºd\s]\s*(\d{1,2}(?:\.\d+)?))?(?:\s*['\s]\s*(\d{1,2}(?:\.\d+)?))?\s*["']?\s*([EWO])\b[^\d-]*(\d[\d,]*\.?\d*)/i.exec(li);
      if (m) { var g = +m[2] + (+m[3] || 0) / 60 + (+m[4] || 0) / 3600, d = +m[6].replace(/,/g, ''); if (g > 90 || !(d > 0)) { err = 'Revisa el renglón ' + (i + 1) + ': el rumbo va de 0 a 90° y la distancia debe ser mayor que cero.'; return; } var a = g * PI / 180, q = P[P.length - 1], N = /n/i.test(m[1]) ? 1 : -1, E = /e/i.test(m[5]) ? 1 : -1; P.push([q[0] + E * d * Math.sin(a), q[1] - N * d * Math.cos(a)]); rum++; return; }
      var v = (li.match(/-?\d[\d,]*\.?\d*/g) || []).map(function (s) { return +(/,\d{3}(\D|$)/.test(s) ? s.replace(/,/g, '') : s.replace(/,$/, '').replace(',', '.')); }); if (/,\s/.test(li) === false && v.length === 1 && /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(li)) v = li.split(',').map(Number); if (v.length === 3) v = v.slice(1); if (v.length === 2) xy.push(v); else if (/\d/.test(li) && !/[a-z]{4}/i.test(li)) err = 'No entendí el renglón ' + (i + 1) + ': «' + li.slice(0, 40) + '».';
    });
    if (err) return { error: err };
    if (rum >= 2) { var ce = dist(P[0], P[P.length - 1]), cerrado = rum >= 3 && ce < Math.max(1, largo(P) * 0.02); if (cerrado) { P.pop(); } if (P.length < 3) return { error: 'Escribe al menos tres lados.' }; if (area(P) < 1) return { error: 'Con esos rumbos el polígono no encierra superficie.' }; return { p: norma(P), cierre: ce, cerrado: cerrado, lados: rum }; }
    if (xy.length >= 3) { var utm = xy.every(function (v) { return v[0] > 1e6 && v[1] < 1e6; }), q = xy.map(function (v) { return utm ? [v[1], -v[0]] : [v[0], -v[1]]; }); if (dist(q[0], q[q.length - 1]) < 0.02) q.pop(); if (q.length < 3 || area(q) < 1) return { error: 'Con esas coordenadas el polígono no encierra superficie.' }; return { p: norma(q), cierre: 0, cerrado: true, lados: q.length }; }
    return { error: 'Escribe un lado por renglón, por ejemplo: N 45°30\' E 25.40, o las coordenadas X, Y de cada vértice.' };
  }
  function norma(p) { var b = caja([p]); return p.map(function (q) { return [Math.round((q[0] - b[0]) * 1000) / 1000, Math.round((q[1] - b[1]) * 1000) / 1000]; }); }

  /* ---------- Árboles: siembra regular con variación fija ---------- */
  function arboles(doc, max) {
    var o = [], L = doc.areas.filter(function (a) { return a.k === 'lago' || a.k === 'amenidad' || a.k === 'comercial'; }), V = doc.areas.filter(function (a) { return a.k === 'verde'; }), tot = V.reduce(function (s, a) { return s + area(a.p); }, 0), s = Math.max(6.5, Math.sqrt(tot / (max || 500)));
    V.forEach(function (a) { var b = caja([a.p]), k = 0; for (var x = b[0] + s / 2; x < b[2]; x += s) for (var y = b[1] + s / 2; y < b[3]; y += s) { k++; var h = Math.sin(k * 127.1 + a.i * 311.7) * 43758.5453, u = h - Math.floor(h), g = Math.sin(k * 269.5 + a.i * 183.3) * 43758.5453, v = g - Math.floor(g), q = [x + (u - 0.5) * s * 0.7, y + (v - 0.5) * s * 0.7], r = 1.5 + u * 1.5; if (dentro(a.p, q) && borde(a.p, q) > r * 0.8 && !L.some(function (z) { return dentro(z.p, q) || borde(z.p, q) < r; })) o.push([r2(q[0]), r2(q[1]), r2(r)]); } });
    doc.pts.forEach(function (p) { if (p.k === 'arbol') o.push([p.x, p.y, 2.6]); }); return o;
  }

  return { AREAS: AREAS, TIPOS: TIPOS, OP: OP, COL: COL, nuevo: nuevo, sanear: sanear, clone: clone, vacio: vacio, cluster: cluster, modelo: modelo, dist: dist, area: area, centro: centro, dentro: dentro, caja: caja, gira: gira, segDist: segDist, borde: borde, perimetro: perimetro, largo: largo, interior: interior, une: une, resta: resta, cruza: cruza, desfasa: desfasa, franja: franja, neta: neta, limpia: limpia, local: local, letra: letra,
    creaCluster: creaCluster, opAuto: opAuto, reparte: reparte, lotifica: lotifica, libera: libera, numera: numera, orienta: orienta, medidas: medidas, tipos: tipos, coloca: coloca, cabe: cabe, asigna: asigna, quitaCasas: quitaCasas, casaRapida: casaRapida, creaModelo: creaModelo, creaLote: creaLote, creaArea: creaArea, creaVia: creaVia, divide: divide, junta: junta, aVerde: aVerde, capasDe: capasDe, resumen: resumen, cuadro: cuadro, arboles: arboles, mete: mete, enFrente: enFrente };
});
