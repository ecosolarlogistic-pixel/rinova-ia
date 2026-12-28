/* RINOVAIA — Fraccionamientos · vista 3D del conjunto (three.js, se descarga al abrirla).
   Fracc3D.abrir(contenedor, doc, capas, alCerrar) · cerrar() · imagen(). x del plano = X, y del plano = Z, altura = Y.
   Las casas se arman con los niveles de cada modelo y se repiten como instancias; solo se dibuja cuando algo cambia. */
(function () {
  'use strict';
  var F = window.FraccMotor, T, ren, cen, cam, luz, cielo, raiz, el, doc, foco, alCerrar, noche, sombra, O = { x: 0, y: 0 }, vivo = false, pend = false, mats = {};
  var C = { t: null, r: 300, az: 0.6, el: 0.75 }, giro = false, paseo = null, hora = 'dia', ult = 0, R0 = 200;
  var HORA = {
    dia: { n: 'Día', arr: '#7FB4E3', ab: '#E4EEF4', sol: '#FFF4DE', i: 2.7, h: 1.25, d: [0.55, 0.85, 0.42] },
    tarde: { n: 'Atardecer', arr: '#5C73A8', ab: '#F6B77E', sol: '#FFB169', i: 2.5, h: 0.85, d: [-0.85, 0.34, 0.45] },
    noche: { n: 'Noche', arr: '#0E1838', ab: '#3A4B78', sol: '#A9BEEA', i: 0.9, h: 1.15, d: [0.4, 0.8, -0.5] }
  };
  function $(s) { return el.querySelector(s); }

  /* ---------- Geometría: caras sueltas con color por vértice ---------- */
  function Malla() { this.p = []; this.n = []; this.c = []; }
  Malla.prototype = {
    tri: function (a, b, c, n, k) {
      var u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], x = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2]; if (x < 0) { var t = b; b = c; c = t; }
      this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); for (var i = 0; i < 3; i++) { this.n.push(n[0], n[1], n[2]); this.c.push(k.r, k.g, k.b); }
    },
    quad: function (a, b, c, d, n, k) { this.tri(a, b, c, n, k); this.tri(a, c, d, n, k); },
    tapa: function (p, hs, y, k) { var v = function (L) { return L.map(function (q) { return new T.Vector2(q[0], q[1]); }); }, A = v(p), H = (hs || []).map(v), Q = p.concat.apply(p, hs || []), me = this; T.ShapeUtils.triangulateShape(A, H).forEach(function (t) { me.tri([Q[t[0]][0], y, Q[t[0]][1]], [Q[t[1]][0], y, Q[t[1]][1]], [Q[t[2]][0], y, Q[t[2]][1]], [0, 1, 0], k); }); },
    canto: function (p, y0, y1, k) { for (var i = 0; i < p.length; i++) this.pared(p[i], p[(i + 1) % p.length], y0, y1, k); }, // la cara queda hacia afuera si el contorno es positivo
    pared: function (a, b, y0, y1, k, sale) { var L = F.dist(a, b); if (L < 0.01) return; var n = [(b[1] - a[1]) / L, 0, -(b[0] - a[0]) / L], s = sale || 0, x = n[0] * s, z = n[2] * s; this.quad([a[0] + x, y0, a[1] + z], [b[0] + x, y0, b[1] + z], [b[0] + x, y1, b[1] + z], [a[0] + x, y1, a[1] + z], n, k); },
    prisma: function (p, y0, y1, k, k2) { this.canto(p, y0, y1, k); this.tapa(p, null, y1, k2 || k); },
    caja: function (x0, z0, x1, z1, y0, y1, k) { this.prisma([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, k); },
    geo: function () { var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); return g; }
  };
  function col(h) { return new T.Color(h); }
  function signo(p) { var s = 0; for (var i = 0; i < p.length; i++) { var a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s; }
  function pos(p) { return signo(p) < 0 ? p.slice().reverse() : p; }
  function loc(p) { return p.map(function (q) { return [q[0] - O.x, q[1] - O.y]; }); }
  function piezas(L) { // contornos con sus huecos
    var A = [], H = []; L.forEach(function (p) { (signo(p) > 0 ? A : H).push(p); }); A = A.map(function (p) { return { p: p, h: [], a: F.area(p) }; }).sort(function (a, b) { return a.a - b.a; });
    H.forEach(function (h) { var o = A.filter(function (z) { return z.a > F.area(h) && F.dentro(z.p, h[0]) || z.a > F.area(h) && F.dentro(z.p, F.interior(h).q); })[0]; if (o) o.h.push(h); }); return A;
  }
  function mesh(g, m, s) { var o = new T.Mesh(g, m); o.castShadow = !!(s & 1); o.receiveShadow = !!(s & 2); raiz.add(o); return o; }

  /* ---------- Casa tipo a partir de los niveles del modelo ---------- */
  function casa(m) {
    var M = new Malla(), V = new Malla(), H = 3, muro = col('#EFEBE2'), zoc = col('#B9B2A5'), losa = col('#D9D5CB'), azo = col('#C2BDB2'), ac = col(m.col).lerp(col('#6B4A2C'), 0.35), mad = col('#8A5A33'), cris = col('#FFFFFF'), piso = col('#C9C4B8');
    var c4 = function (r) { return [[r[0] - m.w / 2, r[1] - m.d / 2], [r[0] + r[2] - m.w / 2, r[1] - m.d / 2], [r[0] + r[2] - m.w / 2, r[1] + r[3] - m.d / 2], [r[0] - m.w / 2, r[1] + r[3] - m.d / 2]]; }, une = function (L) { return L.length ? F.desfasa(F.desfasa(L, 0.06, true), -0.06, true).map(pos) : []; };
    var N = (m.niveles || []).filter(function (n) { return n.length; }); if (!N.length) N = [[[0, 0, m.w, m.d, 'soc']]];
    N.forEach(function (n, k) {
      var y0 = k * H, y1 = y0 + H, cerr = une(n.filter(function (r) { return r[4] !== 'ext' && r[4] !== 'coch'; }).map(c4)), coch = n.filter(function (r) { return r[4] === 'coch'; }).map(c4), ult = k === N.length - 1;
      coch.forEach(function (p) {
        if (k) return; M.tapa(p, null, 0.06, piso); if (p[2][1] > m.d / 2 - 1.2) M.caja(p[0][0] + 0.2, p[2][1], p[1][0] - 0.2, m.d / 2 + doc.res.f + 0.6, 0, 0.05, piso); M.prisma(F.desfasa([p], 0.15, true).map(pos)[0], H - 0.28, H, losa, azo);
        [[p[3][0] + 0.15, p[3][1] - 0.15], [p[2][0] - 0.15, p[2][1] - 0.15]].forEach(function (q) { M.caja(q[0] - 0.14, q[1] - 0.14, q[0] + 0.14, q[1] + 0.14, 0, H - 0.28, ac); });
      });
      var puerta = k > 0; cerr.slice().sort(function (a, b) { return F.area(b) - F.area(a); }).forEach(function (p) {
        M.canto(p, y0, y1, muro); if (!k) for (var z = 0; z < p.length; z++) M.pared(p[z], p[(z + 1) % p.length], 0, 0.35, zoc, 0.03);
        for (var i = 0; i < p.length; i++) {
          var a = p[i], b = p[(i + 1) % p.length], L = F.dist(a, b), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], fr = -u[0] > 0.8, at = u[0] > 0.8, en = function (s) { return [a[0] + u[0] * s, a[1] + u[1] * s]; }; if (L < 1.5) continue;
          var ini = 0; if (fr && !puerta && L > 2) { puerta = true; ini = 1.9; M.pared(en(L - 1.6), en(L - 0.45), y0 + 0.05, y0 + 2.4, mad, 0.05); M.pared(en(L - 1.85), en(L - 0.2), y0 + 2.45, y0 + 2.6, ac, 0.55); }
          if (fr && ult && N.length > 1) M.pared(en(0), en(Math.min(L, L * 0.34)), y0 + 0.1, y1, ac, 0.06); // paño de color en la fachada
          var W = L - ini, cada = fr || at ? 3.1 : 4.6, nv = Math.max(1, Math.floor(W / cada)), w = Math.min(fr || at ? 2.2 : 1.1, W / nv - 0.7); if (w < 0.5) continue;
          for (var j = 0; j < nv; j++) { var c = W * (j + 0.5) / nv, bajo = (fr || at) && !k ? 0.25 : 0.95; M.pared(en(c - w / 2 - 0.08), en(c + w / 2 + 0.08), y0 + bajo - 0.08, y0 + 2.48, col('#3A3D42'), 0.04); V.pared(en(c - w / 2), en(c + w / 2), y0 + bajo, y0 + 2.4, cris, 0.07); }
        }
        F.desfasa([p], 0.22, true).map(pos).forEach(function (q) { M.prisma(q, y1 - 0.12, y1 + 0.12, losa, azo); }); if (ult) { M.canto(p, y1 + 0.1, y1 + 0.55, muro); M.canto(p.slice().reverse(), y1 + 0.1, y1 + 0.55, muro); }
      });
      if (ult && m.fv && cerr.length) { var g = cerr.slice().sort(function (a, b) { return F.area(b) - F.area(a); })[0], q = F.interior(g), n2 = Math.min(m.fv, Math.max(2, Math.floor(q.d * q.d * 1.2))), co = Math.max(2, Math.ceil(Math.sqrt(n2 * 1.8))), az = col('#17305C'); for (var s = 0; s < n2; s++) { var x = q.q[0] + (s % co - co / 2) * 1.15, zz = q.q[1] + (Math.floor(s / co) - Math.ceil(n2 / co) / 2) * 2; M.quad([x, y1 + 0.3, zz + 0.1], [x + 1.08, y1 + 0.3, zz + 0.1], [x + 1.08, y1 + 0.75, zz + 1.8], [x, y1 + 0.75, zz + 1.8], [0, 0.96, -0.26], az); } }
    });
    return { m: M.geo(), v: V.geo() };
  }

  /* ---------- Escena ---------- */
  function escena(der) {
    raiz = new T.Group(); cen.add(raiz); var b = F.caja([doc.terreno.length ? doc.terreno : [].concat.apply([], doc.clusters.map(function (c) { return c.p; }))]); O = { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 }; R0 = Math.hypot(b[2] - b[0], b[3] - b[1]) / 2;
    var S = new Malla(), k = function (n) { return col(n); }, g = R0 * 14; S.tapa([[-g, -g], [g, -g], [g, g], [-g, g]], null, -0.35, k('#93A56B')); if (doc.terreno.length) S.prisma(pos(loc(doc.terreno)), -0.35, -0.03, k('#A98F62'), k('#A8B87C'));
    doc.clusters.forEach(function (c) { S.tapa(loc(c.p), null, -0.015, k('#B7BE8A')); });
    piezas(der.pav.map(loc)).forEach(function (z) { S.tapa(z.p, z.h, 0, k('#5B6068')); }); piezas(der.banq.map(loc)).forEach(function (z) { S.tapa(z.p, z.h, 0.13, k('#C6C4BD')); S.canto(z.p, 0, 0.13, k('#E1DFD8')); z.h.forEach(function (h) { S.canto(h, 0, 0.13, k('#E1DFD8')); }); });
    var CA = { verde: '#7FA552', donacion: '#A3AE72', amenidad: '#C8B48C', comercial: '#C9BBAE', reserva: '#A8B080' }, lagos = doc.areas.filter(function (a) { return a.k === 'lago'; }).map(function (a) { return a.p; });
    doc.areas.forEach(function (a) { if (a.k === 'lago') return; var h = k(CA[a.k] || '#7FA552'); if (lagos.length) piezas(F.resta([a.p], lagos, true).map(loc)).forEach(function (z) { S.tapa(z.p, z.h, 0.15, h); S.canto(z.p, 0, 0.15, h); }); else S.prisma(pos(loc(a.p)), 0, 0.15, h); });
    var X = {}; doc.lotes.forEach(function (l, i) { var m = l.m && F.modelo(doc, l.m), z = m && F.coloca(l, m, doc.res); if (z) (X[m.i] = X[m.i] || { m: m, L: [] }).L.push({ z: z, l: l }); S.prisma(pos(loc(l.p)), 0, 0.15, k('#D8CDB2'), k(z ? i % 2 ? '#8DB15C' : '#86AA57' : i % 2 ? '#D9CDA4' : '#D3C79C')); if (z) barda(S, l); });
    doc.vias.forEach(function (v) { var p = loc(v.p), a = 0; for (var i = 1; i < p.length; i++) { var L = F.dist(p[i - 1], p[i]), u = [(p[i][0] - p[i - 1][0]) / L, (p[i][1] - p[i - 1][1]) / L]; for (var s = a ? 6 - a : 0; s < L; s += 6) { var e = Math.min(L, s + 2.6), q = [p[i - 1][0] + u[0] * s, p[i - 1][1] + u[1] * s], r = [p[i - 1][0] + u[0] * e, p[i - 1][1] + u[1] * e], n = [-u[1] * 0.07, u[0] * 0.07]; S.quad([q[0] + n[0], 0.02, q[1] + n[1]], [r[0] + n[0], 0.02, r[1] + n[1]], [r[0] - n[0], 0.02, r[1] - n[1]], [q[0] - n[0], 0.02, q[1] - n[1]], [0, 1, 0], k('#E8E2C8')); } a = (L + a) % 6; } });
    doc.pts.forEach(function (p) { if (p.k !== 'acceso') return; var x = p.x - O.x, z = p.y - O.y; S.caja(x - 1.6, z - 1.6, x + 1.6, z + 1.6, 0, 2.7, k('#EFEBE2')); S.caja(x - 1.5, z - 1.65, x + 1.5, z + 1.65, 1.1, 2.2, k('#4C6379')); S.caja(x - 7, z - 2.3, x + 7, z + 2.3, 3.7, 4.15, k('#B8932A')); [[-6.6, 0], [6.6, 0], [-1.2, 0], [1.2, 0]].forEach(function (q) { S.caja(x + q[0] - 0.2, z - 0.2, x + q[0] + 0.2, z + 0.2, 0, 3.7, k('#8A8F98')); }); });
    mesh(S.geo(), mats.suelo, 3); if (lagos.length) { var A = new Malla(); F.une(lagos).forEach(function (p) { A.tapa(loc(p), null, 0.05, k('#3E86B0')); }); mesh(A.geo(), mats.agua, 2); }
    // Casas y autos
    var D = new T.Object3D(), autos = []; Object.keys(X).forEach(function (i) {
      var x = X[i], g = casa(x.m), I = new T.InstancedMesh(g.m, mats.casa, x.L.length), J = new T.InstancedMesh(g.v, mats.vidrio, x.L.length), co = ((x.m.niveles || [])[0] || []).filter(function (r) { return r[4] === 'coch'; })[0];
      x.L.forEach(function (q, j) { D.position.set(q.z.x - O.x, 0.15, q.z.y - O.y); D.rotation.set(0, -q.z.a, 0); D.scale.set(1, 1, 1); D.updateMatrix(); I.setMatrixAt(j, D.matrix); J.setMatrixAt(j, D.matrix); if (co && (q.l.num * 7) % 5 < 2) { var c = F.gira([[co[0] + Math.min(co[2], 2.9) / 2 - x.m.w / 2, co[1] + co[3] / 2 - x.m.d / 2]], q.z.a)[0]; autos.push([c[0] + q.z.x - O.x, c[1] + q.z.y - O.y, -q.z.a, q.l.num]); } }); I.castShadow = I.receiveShadow = true; raiz.add(I, J);
    });
    if (autos.length) { var B = new Malla(), bl = k('#FFFFFF'); B.caja(-0.88, -2.1, 0.88, 2.1, 0.3, 0.85, bl); B.caja(-0.76, -1.3, 0.76, 1.1, 0.85, 1.42, k('#3B4654')); B.caja(-0.92, -1.6, 0.92, -0.95, 0, 0.55, k('#222222')); B.caja(-0.92, 0.95, 0.92, 1.6, 0, 0.55, k('#222222')); var Z = new T.InstancedMesh(B.geo(), mats.casa, autos.length), P = ['#F2F2F0', '#9BA3AC', '#8C2F2B', '#2F4E78', '#33373D', '#D9D2C0']; autos.forEach(function (a, i) { D.position.set(a[0], 0.2, a[1]); D.rotation.set(0, a[2], 0); D.updateMatrix(); Z.setMatrixAt(i, D.matrix); Z.setColorAt(i, col(P[a[3] % P.length])); }); Z.castShadow = true; raiz.add(Z); }
    arbolado(D); faroles(D);
  }
  function barda(S, l) { // tres lados del lote, sin cerrar el frente
    var u = [Math.cos(l.a || 0), Math.sin(l.a || 0)], p = pos(loc(l.p)), pr = p.map(function (q) { return q[0] * u[0] + q[1] * u[1]; }), lim = Math.max.apply(0, pr) - Math.max(doc.res.f, 1.5), k = col('#DDD6C6');
    p.forEach(function (a, i) { var j = (i + 1) % p.length, b = p[j], A = pr[i], B = pr[j]; if (A > lim && B > lim) return; var c = function (q, r, s, t) { var z = (lim - s) / (t - s); return [q[0] + (r[0] - q[0]) * z, q[1] + (r[1] - q[1]) * z]; }; if (A > lim) a = c(a, b, A, B); else if (B > lim) b = c(a, b, A, B); var L = F.dist(a, b); if (L < 0.4) return; var n = [(b[1] - a[1]) / L * 0.07, -(b[0] - a[0]) / L * 0.07]; S.prisma(pos([[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]]), 0.1, 2.3, k); });
  }
  function arbolado(D) {
    var A = F.arboles(doc, 700).map(function (t) { return [t[0] - O.x, t[1] - O.y, t[2]]; }); doc.lotes.forEach(function (l) { if (!l.m || l.num % 2) return; var m = F.modelo(doc, l.m), z = F.coloca(l, m, doc.res); if (!z) return; var q = F.gira([[m.w * 0.32, m.d / 2 + Math.min(doc.res.f, 4) * 0.55]], z.a)[0]; if (doc.res.f > 1.5) A.push([q[0] + z.x - O.x, q[1] + z.y - O.y, 1.35]); }); if (!A.length) return;
    var h = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), mats.hoja, A.length * 2), t = new T.InstancedMesh(new T.CylinderGeometry(0.09, 0.14, 1, 6), mats.tronco, A.length), V = ['#5E8F3C', '#6C9C45', '#527F37', '#7AA64E'];
    A.forEach(function (a, i) { var r = a[2], s = (i * 37 % 10) / 10; D.rotation.set(0, i, 0); D.position.set(a[0], 0.1 + r * 0.7, a[1]); D.scale.set(r * 0.9, r * 1.6, r * 0.9); D.updateMatrix(); t.setMatrixAt(i, D.matrix); D.position.y = r * 1.9 + s * 0.4; D.scale.set(r * 0.95, r * (0.9 + s * 0.2), r * 0.95); D.updateMatrix(); h.setMatrixAt(i * 2, D.matrix); D.position.set(a[0] + r * 0.25, r * 2.6 + s * 0.4, a[1] - r * 0.2); D.scale.set(r * 0.65, r * 0.65, r * 0.65); D.updateMatrix(); h.setMatrixAt(i * 2 + 1, D.matrix); h.setColorAt(i * 2, col(V[i % 4])); h.setColorAt(i * 2 + 1, col(V[(i + 1) % 4])); }); h.castShadow = t.castShadow = h.receiveShadow = true; raiz.add(h, t);
  }
  function faroles(D) {
    var L = []; doc.vias.forEach(function (v) { var p = loc(v.p), s = 8, lado = 1; for (var i = 1; i < p.length; i++) { var d = F.dist(p[i - 1], p[i]), u = [(p[i][0] - p[i - 1][0]) / d, (p[i][1] - p[i - 1][1]) / d]; for (; s < d; s += 28) { var o = v.w / 2 + 0.35; L.push([p[i - 1][0] + u[0] * s - u[1] * o * lado, p[i - 1][1] + u[1] * s + u[0] * o * lado]); lado = -lado; } s -= d; } });
    L = L.filter(function (q) { return !doc.vias.some(function (v) { var p = loc(v.p); return p.some(function (b, i) { return i && F.segDist(q, p[i - 1], b).d < v.w / 2 + 0.2; }); }); }); // ninguno a media calle en los cruces
    L = L.slice(0, 900); if (!L.length) return;
    var M = new Malla(); M.caja(-0.06, -0.06, 0.06, 0.06, 0, 5.2, col('#3C424C')); var I = new T.InstancedMesh(M.geo(), mats.casa, L.length), J = new T.InstancedMesh(new T.SphereGeometry(0.24, 8, 6), mats.foco, L.length), P = []; D.rotation.set(0, 0, 0); D.scale.set(1, 1, 1); L.forEach(function (q, i) { D.position.set(q[0], 0.1, q[1]); D.updateMatrix(); I.setMatrixAt(i, D.matrix); D.position.y = 5.4; D.updateMatrix(); J.setMatrixAt(i, D.matrix); P.push(q[0], 0.3, q[1]); }); raiz.add(I, J);
    var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,214,140,.75)'); r.addColorStop(1, 'rgba(255,190,100,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    var mt = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, blending: T.AdditiveBlending, depthWrite: false }), pg = new T.PlaneGeometry(17, 17); pg.rotateX(-Math.PI / 2); noche = new T.InstancedMesh(pg, mt, L.length); L.forEach(function (q, i) { D.position.set(q[0], 0.24, q[1]); D.updateMatrix(); noche.setMatrixAt(i, D.matrix); }); noche.visible = false; raiz.add(noche);
  }
  function ponHora(h) {
    hora = h; var q = HORA[h], n = h === 'noche', c = document.createElement('canvas'); c.width = 4; c.height = 256; var g = c.getContext('2d'), r = g.createLinearGradient(0, 0, 0, 256); r.addColorStop(0, q.arr); r.addColorStop(0.62, q.ab); g.fillStyle = r; g.fillRect(0, 0, 4, 256); if (cen.background) cen.background.dispose(); cen.background = new T.CanvasTexture(c); cen.background.colorSpace = T.SRGBColorSpace;
    cen.fog = new T.Fog(col(q.ab), R0 * 3, R0 * 11); luz.color = col(q.sol); luz.intensity = q.i; cielo.color = col(n ? '#5D74B8' : q.arr).lerp(col('#FFFFFF'), n ? 0 : 0.5); cielo.groundColor = col(n ? '#39456B' : '#9A8F72'); cielo.intensity = q.h; mats.vidrio.color = col(n ? '#6B5A35' : '#7FA0B8'); mats.vidrio.emissive = col(n ? '#FFC772' : h === 'tarde' ? '#8A5A2A' : '#000000'); mats.vidrio.emissiveIntensity = n ? 0.95 : 0.5; mats.foco.color = col(n ? '#FFE3A6' : '#F1F1EC'); if (noche) noche.visible = n;
    [].forEach.call(el.querySelectorAll('[data-h]'), function (b) { b.setAttribute('aria-pressed', b.dataset.h === h); }); pide();
  }

  /* ---------- Cámara ---------- */
  function mira() {
    var d; if (paseo) { var a = en(paseo, paseo.s), b = en(paseo, Math.min(paseo.L, paseo.s + 14)), z = Math.atan2(b[1] - a[1], b[0] - a[0]); if (F.dist(a, b) < 0.5) z = paseo.z || 0; var g = paseo.z == null ? z : paseo.z + Math.atan2(Math.sin(z - paseo.z), Math.cos(z - paseo.z)) * 0.12; paseo.z = g; g += paseo.giro; cam.position.set(a[0], 2.4, a[1]); cam.lookAt(a[0] + Math.cos(g) * 20, 2.4 + paseo.alza * 20, a[1] + Math.sin(g) * 20); d = 60; luz.target.position.set(a[0] + Math.cos(g) * 35, 0, a[1] + Math.sin(g) * 35); }
    else { cam.position.set(C.t.x + C.r * Math.cos(C.el) * Math.sin(C.az), C.t.y + C.r * Math.sin(C.el), C.t.z + C.r * Math.cos(C.el) * Math.cos(C.az)); cam.lookAt(C.t); d = Math.min(R0 * 1.05, C.r * 0.75); luz.target.position.copy(C.t); }
    var s = Math.max(45, d), v = HORA[hora].d, k = luz.shadow.camera, t = luz.target.position;
    // la sombra se recalcula solo si cambia la hora o la cámara se aleja de la zona ya calculada: el conjunto no se mueve
    if (sombra && sombra.h === hora && Math.abs(sombra.s / s - 1) < 0.1 && Math.hypot(t.x - sombra.x, t.z - sombra.z) < s * 0.1) { t.x = sombra.x; t.z = sombra.z; s = sombra.s; } else { sombra = { h: hora, s: s, x: t.x, z: t.z }; luz.shadow.needsUpdate = true; }
    s *= 1.12; luz.position.set(luz.target.position.x + v[0] * s * 2, v[1] * s * 2, luz.target.position.z + v[2] * s * 2); if (k.right !== s) { k.left = k.bottom = -s; k.right = k.top = s; k.near = 1; k.far = s * 5; k.updateProjectionMatrix(); luz.shadow.normalBias = s / 700; } cam.near = paseo ? 0.3 : Math.max(0.5, C.r / 200); cam.far = R0 * 16 + C.r; cam.updateProjectionMatrix();
  }
  function en(P, s) { for (var i = 1; i < P.p.length; i++) { var d = F.dist(P.p[i - 1], P.p[i]); if (s <= d || i === P.p.length - 1) { var t = Math.min(1, s / (d || 1)); return [P.p[i - 1][0] + (P.p[i][0] - P.p[i - 1][0]) * t, P.p[i - 1][1] + (P.p[i][1] - P.p[i - 1][1]) * t]; } s -= d; } }
  function encuadra(p, q) { var b = F.caja([loc(p)]), w = b[2] - b[0], h = b[3] - b[1], t = Math.tan(cam.fov * Math.PI / 360); C.t.set((b[0] + b[2]) / 2, 0, (b[1] + b[3]) / 2); C.r = Math.max(h * 0.62, w / 2 / cam.aspect, 12) / t * (q || 1.25); C.az = h > w * 1.3 && cam.aspect > 1 ? Math.PI / 2 - 0.25 : 0.25; if (C.az > 1) C.r = Math.max(w * 0.62, h / 2 / cam.aspect, 12) / t * (q || 1.25); }
  function pide() { if (!vivo || pend) return; pend = true; requestAnimationFrame(cuadro); }
  function cuadro(t) {
    pend = false; if (!vivo) return; var dt = Math.min(0.1, (t - ult) / 1000 || 0.016); ult = t; if (giro && !paseo) C.az += dt * 0.16; if (paseo && paseo.va) { paseo.s += dt * paseo.v; if (paseo.s >= paseo.L) { paseo.s = 0; paseo.z = null; } } mira(); ren.render(cen, cam); if (giro || paseo && paseo.va) pide(); else ult = 0;
  }
  function tam() { if (!vivo) return; var r = $('.fr-lz').getBoundingClientRect(); if (!r.width) return; ren.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); pide(); }
  function calles() { return doc.vias.filter(function (v) { return F.largo(v.p) > 25; }).map(function (v) { // primero las que tienen más casas a los lados
    var n = doc.lotes.filter(function (l) { var c = F.centro(l.p); return l.m && v.p.some(function (p, i) { return i && F.segDist(c, v.p[i - 1], p).d < v.w / 2 + 22; }); }).length; return { v: v, n: n, l: F.largo(v.p) };
  }).sort(function (a, b) { return b.n - a.n || b.l - a.l; }).slice(0, 14).map(function (q) { return q.v; }); }
  function pasea(i) { var v = calles()[i]; if (!v) { aviso('Este trazo no tiene calles para recorrer.'); return; } paseo = { p: loc(v.p), L: F.largo(v.p), s: 0, v: 7, va: true, giro: 0, alza: 0, z: null, i: i }; giro = false; botones(); pide(); }
  function botones() { $('[data-a="giro"]').setAttribute('aria-pressed', giro && !paseo); $('[data-a="pasa"]').setAttribute('aria-pressed', !!paseo); $('[data-a="pausa"]').hidden = !paseo; $('[data-a="pausa"]').textContent = paseo && paseo.va ? 'Pausar' : 'Continuar'; $('.fr-ca2').hidden = !paseo; }
  function aviso(s) { var a = $('.fr-ms'); a.textContent = s; a.hidden = !s; }

  /* ---------- Abrir y cerrar ---------- */
  function abrir(e, d, der, fin) {
    el = e; doc = F.clone(d); alCerrar = fin; giro = false; paseo = null; noche = null; var CL = doc.clusters, v = calles();
    el.innerHTML = '<canvas class="fr-lz" tabindex="0" aria-label="Vista 3D: arrastra para girar"></canvas><p class="fr-ms" role="status">Levantando el fraccionamiento…</p><div class="fr-br"><div class="fr-sg" role="group" aria-label="Hora">' + Object.keys(HORA).map(function (h) { return '<button type="button" data-h="' + h + '">' + HORA[h].n + '</button>'; }).join('') + '</div>' + (CL.length > 1 ? '<label class="bo-f"><span class="bo-sr">Ver</span><select data-a="ver"><option value="">Todo el conjunto</option>' + CL.map(function (c) { return '<option value="' + c.i + '">' + c.n.replace(/[<>&"]/g, '') + '</option>'; }).join('') + '</select></label>' : '') +
      '<button type="button" class="bo-b" data-a="giro">Girar</button>' + (v.length ? '<button type="button" class="bo-b" data-a="pasa">Recorrer calles</button><label class="bo-f fr-ca2" hidden><span class="bo-sr">Calle</span><select data-a="calle">' + v.map(function (c, i) { return '<option value="' + i + '">' + (c.n ? c.n.replace(/[<>&"]/g, '') : 'Calle ' + (i + 1)) + ' · ' + Math.round(F.largo(c.p)) + ' m</option>'; }).join('') + '</select></label>' : '<label class="fr-ca2" hidden></label><button hidden data-a="pasa"></button>') + '<button type="button" class="bo-b" data-a="pausa" hidden>Pausar</button><button type="button" class="bo-b" data-a="foto">Descargar imagen</button><button type="button" class="bo-b oro" data-a="fin">Volver al trazo</button></div>';
    el.onclick = clic; el.onchange = function (z) { var q = z.target; if (q.dataset.a === 'ver') { paseo = null; var c = F.cluster(doc, +q.value); encuadra(c ? c.p : todo()); botones(); pide(); } else if (q.dataset.a === 'calle') pasea(+q.value); };
    var R = window.RinovaRender3D; if (!R || !R.webgl()) { aviso('Este dispositivo no puede mostrar 3D. El trazo, las láminas y las descargas sí funcionan.'); return Promise.resolve(false); }
    return R.load().then(function (t) { if (el.hidden) return false; T = t; monta(der); aviso(doc.lotes.some(function (l) { return l.m; }) ? '' : 'Sin casas todavía: agrégalas en el paso 4 para verlas aquí.'); return true; }).catch(function (x) { console.error(x); aviso(x.message || 'No se pudo abrir la vista 3D.'); return false; });
  }
  function todo() { return doc.clusters.length ? [].concat.apply([], doc.clusters.map(function (c) { return c.p; })) : doc.terreno; }
  function monta(der) {
    var cv = $('.fr-lz'), M = function (o) { return new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.92, side: T.DoubleSide }, o)); }; ren = new T.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); ren.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.12;
    mats = { suelo: M(), casa: M(), agua: M({ roughness: 0.12, metalness: 0.25 }), vidrio: new T.MeshStandardMaterial({ roughness: 0.15, metalness: 0.4, side: T.DoubleSide }), hoja: new T.MeshStandardMaterial({ roughness: 1, flatShading: true }), tronco: new T.MeshStandardMaterial({ color: '#7A5B3E', roughness: 1 }), foco: new T.MeshBasicMaterial() };
    cen = new T.Scene(); cam = new T.PerspectiveCamera(42, 1.6, 1, 5000); luz = new T.DirectionalLight(0xffffff, 2); luz.castShadow = true; var s = Math.min(window.innerWidth, window.innerHeight) < 700 ? 2048 : 4096; luz.shadow.mapSize.set(s, s); luz.shadow.bias = -0.0004; luz.shadow.autoUpdate = false; sombra = null; cielo = new T.HemisphereLight(0xffffff, 0x888888, 1); cen.add(luz, luz.target, cielo); C.t = new T.Vector3(); C.el = 0.72; escena(der); vivo = true; tam(); encuadra(todo()); ponHora(hora); botones(); gestos(cv); if (window.ResizeObserver) { foco = new ResizeObserver(tam); foco.observe(cv); }
  }
  function clic(e) {
    var b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'fin') { var f = alCerrar; cerrar(); if (f) f(); return; } if (!vivo) return; if (b.dataset.h) { ponHora(b.dataset.h); return; }
    switch (b.dataset.a) { case 'giro': giro = !(giro && !paseo); paseo = null; botones(); pide(); break; case 'pasa': if (paseo) { paseo = null; botones(); pide(); } else { var s = $('[data-a="calle"]'); pasea(s ? +s.value : 0); } break; case 'pausa': paseo.va = !paseo.va; botones(); pide(); break; case 'foto': imagen().toBlob(function (z) { var a = document.createElement('a'); a.href = URL.createObjectURL(z); a.download = 'fraccionamiento-3d.jpg'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); }, 'image/jpeg', 0.92); break; }
  }
  function imagen() { mira(); ren.render(cen, cam); return ren.domElement; }
  function pan(dx, dy) { var k = C.r * 2 * Math.tan(cam.fov * Math.PI / 360) / ren.domElement.clientHeight, c = Math.cos(C.az), s = Math.sin(C.az); C.t.x -= (dx * c + dy * s / Math.max(0.35, Math.sin(C.el))) * k; C.t.z -= (-dx * s + dy * c / Math.max(0.35, Math.sin(C.el))) * k; var m = R0 * 1.4; C.t.x = Math.max(-m, Math.min(m, C.t.x)); C.t.z = Math.max(-m, Math.min(m, C.t.z)); }
  function acerca(k) { C.r = Math.max(14, Math.min(R0 * 5, C.r * k)); }
  function gestos(cv) {
    var P = {}, z = null; cv.addEventListener('contextmenu', function (e) { e.preventDefault(); }); cv.addEventListener('wheel', function (e) { e.preventDefault(); if (paseo) paseo.v = Math.max(2, Math.min(16, paseo.v * (e.deltaY < 0 ? 1.15 : 0.87))); else acerca(Math.exp(Math.max(-120, Math.min(120, e.deltaY)) * 0.0016)); pide(); }, { passive: false });
    cv.addEventListener('pointerdown', function (e) { cv.setPointerCapture(e.pointerId); P[e.pointerId] = [e.clientX, e.clientY, e.button === 2 || e.shiftKey]; z = null; if (giro) { giro = false; botones(); } });
    cv.addEventListener('pointermove', function (e) {
      var q = P[e.pointerId]; if (!q) return; var dx = e.clientX - q[0], dy = e.clientY - q[1], K = Object.keys(P); q[0] = e.clientX; q[1] = e.clientY; if (paseo) { paseo.giro += -dx * 0.005; paseo.alza = Math.max(-0.5, Math.min(0.7, paseo.alza + dy * 0.003)); pide(); return; }
      if (K.length > 1) { var a = P[K[0]], b = P[K[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (z) acerca(z / d); z = d; pan(dx / 2, dy / 2); } else if (q[2]) pan(dx, dy); else { C.az -= dx * 0.006; C.el = Math.max(0.09, Math.min(1.54, C.el + dy * 0.005)); } pide();
    });
    ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function (e) { delete P[e.pointerId]; z = null; }); });
    cv.addEventListener('keydown', function (e) { var k = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, 0.07], ArrowDown: [0, -0.07] }[e.key]; if (k) { e.preventDefault(); if (paseo) paseo.giro -= k[0]; else { C.az += k[0]; C.el = Math.max(0.09, Math.min(1.54, C.el + k[1])); } pide(); } else if (e.key === '+' || e.key === '-') { acerca(e.key === '+' ? 0.85 : 1.18); pide(); } });
  }
  function cerrar() { if (!vivo) { if (el) el.innerHTML = ''; return; } vivo = false; giro = false; paseo = null; if (foco) { foco.disconnect(); foco = null; } raiz.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); Object.keys(mats).forEach(function (k) { mats[k].dispose(); }); if (cen.background) cen.background.dispose(); luz.shadow.dispose(); ren.dispose(); if (ren.forceContextLoss) ren.forceContextLoss(); el.innerHTML = ''; }
  // vista(): para el video y las capturas; mueve la cámara sin animación
  window.Fracc3D = { abrir: abrir, cerrar: cerrar, imagen: imagen, vista: function (o) { if (!vivo) return; Object.keys(o).forEach(function (k) { if (k === 'x' || k === 'z') C.t[k] = o[k]; else if (k in C) C[k] = o[k]; }); if (o.hora) ponHora(o.hora); if (paseo && o.s != null) { paseo.s = o.s * paseo.L; paseo.va = false; paseo.z = null; } imagen(); return Object.assign({ x: C.t.x, z: C.t.z, R: R0 }, { r: C.r, az: C.az, el: C.el }); } };
})();
