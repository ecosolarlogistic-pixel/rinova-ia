/* RINOVAIA — Modelo desde la foto real.
   1) recorte(): separa la construcción del cielo en la foto (relleno desde el borde superior), recorta su caja
      y deja el cielo transparente. Ese recorte es la «piel» fotográfica de la propuesta, del render 3D y del
      recorrido: silueta, color y ornamento salen de la foto, píxel por píxel.
   2) build(): arma el volumen 3D con la lectura detallada (cuerpos, torres, naves y remates). El frente lleva la
      foto; las torres llevan su propia franja de la foto en las cuatro caras; los costados y la parte posterior
      repiten una crujía de la misma foto; las cubiertas siguen el remate de cada cuerpo. Sin foto, el frente usa
      el alzado dibujado (SVG) como antes. Lo usan RinovaRender3D (vista 360° y recorrido a pie). */
(function (global) {
  'use strict';
  var cache = {}, pend = {};
  function keyOf(src) { var h = 2166136261, n = src.length, step = Math.max(1, Math.floor(n / 4000)); for (var i = 0; i < n; i += step) { h ^= src.charCodeAt(i); h = Math.imul(h, 16777619); } return n + ':' + (h >>> 0); }
  function fuente() {
    var keys = ['rinova.estudio.v2.fdFoto', 'rinova.estudio.v2.fachadaFoto'];
    for (var i = 0; i < keys.length; i++) { try { var v = JSON.parse(localStorage.getItem(keys[i]) || 'null'); if (v && v.img && /^data:image\//.test(v.img)) return v.img; } catch (e) { } }
    return null;
  }
  function loadImg(src) { return new Promise(function (ok, ko) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ko(new Error('img')); }; i.src = src; }); }
  function hex(c) { return '#' + c.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }

  /* ---------- Recorte de la construcción ---------- */
  function cortar(img) {
    var MW = 1700, k = Math.min(1, MW / Math.max(img.width, img.height)), fw = Math.round(img.width * k), fh = Math.round(img.height * k);
    var full = document.createElement('canvas'); full.width = fw; full.height = fh; full.getContext('2d').drawImage(img, 0, 0, fw, fh);
    // Máscara de cielo a resolución media
    var mw = Math.min(640, fw), mh = Math.max(8, Math.round(fh * mw / fw));
    var sm = document.createElement('canvas'); sm.width = mw; sm.height = mh; var sg = sm.getContext('2d'); sg.drawImage(full, 0, 0, mw, mh);
    var d = sg.getImageData(0, 0, mw, mh).data, n = mw * mh, x, y, i;
    function R(i) { return d[i * 4]; } function G(i) { return d[i * 4 + 1]; } function B(i) { return d[i * 4 + 2]; }
    function L(i) { var a = R(i), b = G(i), c = B(i); return (Math.max(a, b, c) + Math.min(a, b, c)) / 2; }
    function sat(i) { var a = R(i), b = G(i), c = B(i); return Math.max(a, b, c) - Math.min(a, b, c); }
    function azul(i) { return B(i) > R(i) + 18 && B(i) >= G(i) - 2 && L(i) > 80; }
    function skyish(i) { var l = L(i), sa = sat(i); return (B(i) > R(i) + 12 && B(i) >= G(i) - 4 && l > 90) || (l > 205 && sa < 30) || (G(i) > R(i) + 10 && G(i) > B(i) + 6); }
    var sky = new Uint8Array(n), st = [];
    for (x = 0; x < mw; x++) if (skyish(x)) { sky[x] = 1; st.push(x); }
    while (st.length) {
      var q = st.pop(), qx = q % mw, qy = (q / mw) | 0;
      if (qx > 0 && !sky[q - 1] && skyish(q - 1)) { sky[q - 1] = 1; st.push(q - 1); }
      if (qx < mw - 1 && !sky[q + 1] && skyish(q + 1)) { sky[q + 1] = 1; st.push(q + 1); }
      if (qy > 0 && !sky[q - mw] && skyish(q - mw)) { sky[q - mw] = 1; st.push(q - mw); }
      if (qy < mh - 1 && !sky[q + mw] && skyish(q + mw)) { sky[q + mw] = 1; st.push(q + mw); }
    }
    var top = new Int32Array(mw), tm = new Int32Array(mw);
    for (x = 0; x < mw; x++) { top[x] = mh; for (y = 0; y < mh; y++) if (!sky[y * mw + x]) { top[x] = y; break; } }
    for (x = 0; x < mw; x++) { var a = []; for (var j = Math.max(0, x - 3); j <= Math.min(mw - 1, x + 3); j++) a.push(top[j]); a.sort(function (p, r) { return p - r; }); tm[x] = a[a.length >> 1]; }
    // Color dominante del muro y pie del edificio (como la lectura detallada)
    var bins = {};
    for (x = 0; x < mw; x += 2) for (y = tm[x]; y < Math.min(mh, tm[x] + (mh - tm[x]) * 0.6); y += 2) { i = y * mw + x; if (sky[i] || skyish(i) || L(i) < 70) continue; var kk = (R(i) >> 4) + ',' + (G(i) >> 4) + ',' + (B(i) >> 4); bins[kk] = (bins[kk] || 0) + 1; }
    var ks = Object.keys(bins).sort(function (p, r) { return bins[r] - bins[p]; }), c1 = ks.length ? ks[0].split(',').map(function (v) { return (+v << 4) + 8; }) : [200, 198, 192];
    function isWall(i) { return Math.abs(R(i) - c1[0]) + Math.abs(G(i) - c1[1]) + Math.abs(B(i) - c1[2]) < 70; }
    var yb = Math.round(mh * 0.9);
    for (y = mh - 1; y > mh * 0.45; y--) { var nw = 0; for (x = 0; x < mw; x++) if (isWall(y * mw + x)) nw++; if (nw > mw * 0.2) { yb = y; break; } }
    var hg = [], hmax = 1; for (x = 0; x < mw; x++) { hg.push(Math.max(0, yb - tm[x])); if (hg[x] > hmax) hmax = hg[x]; }
    var xa = 0, xb = mw - 1; while (xa < mw - 1 && hg[xa] < hmax * 0.22) xa++; while (xb > xa && hg[xb] < hmax * 0.22) xb--;
    var yt = mh; for (x = xa; x <= xb; x++) yt = Math.min(yt, tm[x]); yt = Math.max(0, yt - 1);
    var bw = xb - xa + 1, bh = Math.max(4, yb - yt + 1), sx = fw / mw;
    // Lienzo recortado con el cielo transparente (máscara suavizada)
    var cw = Math.round(bw * sx), ch = Math.round(bh * sx), out = document.createElement('canvas'); out.width = cw; out.height = ch;
    var og = out.getContext('2d'); og.drawImage(full, xa * sx, yt * sx, cw, ch, 0, 0, cw, ch);
    var mk = document.createElement('canvas'); mk.width = bw; mk.height = bh; var mg = mk.getContext('2d'), md = mg.createImageData(bw, bh);
    for (y = 0; y < bh; y++) for (x = 0; x < bw; x++) { var si = (yt + y) * mw + xa + x, o4 = (y * bw + x) * 4; md.data[o4 + 3] = yt + y < Math.min(top[xa + x], tm[xa + x]) || (sky[si] && azul(si) && yt + y < yb - hmax * 0.62) ? 0 : 255; } // cielo sobre la silueta y el azul entre calados; piedra clara y follaje no abren huecos
    mg.putImageData(md, 0, 0);
    og.globalCompositeOperation = 'destination-in'; og.imageSmoothingEnabled = true; og.imageSmoothingQuality = 'high'; og.drawImage(mk, 0, 0, cw, ch); og.globalCompositeOperation = 'source-over';
    // Perfil: altura de la silueta por columna (0 = pie, 1 = punto más alto del recorte)
    var prof = new Float32Array(bw); for (x = 0; x < bw; x++) prof[x] = Math.max(0, Math.min(1, (yb - tm[xa + x]) / bh));
    return { canvas: out, aspect: ch / cw, cw: cw, ch: ch, prof: prof, muro: hex(c1) };
  }
  function recorte(src) {
    if (!src) return Promise.resolve(null);
    var k = keyOf(src);
    if (cache[k]) return Promise.resolve(cache[k]);
    if (pend[k]) return pend[k];
    pend[k] = loadImg(src).then(function (img) {
      var r = cortar(img);
      return new Promise(function (ok) {
        if (!r.canvas.toBlob) { r.url = r.canvas.toDataURL('image/png'); ok(r); return; }
        r.canvas.toBlob(function (b) { r.url = b ? URL.createObjectURL(b) : r.canvas.toDataURL('image/png'); ok(r); }, 'image/png');
      });
    }).then(function (r) { r.key = k; cache[k] = r; delete pend[k]; return r; }, function () { delete pend[k]; return null; });
    return pend[k];
  }
  function listo(src) { return src ? cache[keyOf(src)] || null : null; }
  function dataUrl(r) { if (!r) return null; if (!r.dataUrl) r.dataUrl = r.canvas.toDataURL('image/png'); return r.dataUrl; }
  // Altura de la silueta (fracción) entre dos posiciones horizontales (fracciones): percentil p
  function perfil(r, f0, f1, p) {
    var n = r.prof.length, a = Math.max(0, Math.floor(f0 * n)), b = Math.min(n - 1, Math.ceil(f1 * n) - 1), v = [];
    for (var x = a; x <= b; x++) v.push(r.prof[x]); if (!v.length) return 0;
    v.sort(function (m, q) { return m - q; }); return v[Math.min(v.length - 1, Math.max(0, Math.round((v.length - 1) * p)))];
  }
  // Franja de la foto (fracciones horizontales f0–f1, verticales desde y0 hasta y1, 0 = arriba del recorte)
  function franja(r, f0, f1, y0, y1, fondo) {
    var c = document.createElement('canvas'), sx = Math.round(f0 * r.cw), sw = Math.max(2, Math.round((f1 - f0) * r.cw)), sy = Math.round((y0 || 0) * r.ch), sh = Math.max(2, Math.round(((y1 == null ? 1 : y1) - (y0 || 0)) * r.ch));
    var k = Math.min(1, 1024 / Math.max(sw, sh)); c.width = Math.max(2, Math.round(sw * k)); c.height = Math.max(2, Math.round(sh * k));
    var g = c.getContext('2d'); if (fondo) { g.fillStyle = fondo; g.fillRect(0, 0, c.width, c.height); }
    g.drawImage(r.canvas, sx, sy, sw, sh, 0, 0, c.width, c.height); return c;
  }

  // Fracción de follaje, sombra profunda o hueco en un recorte (para elegir la crujía más limpia)
  function suciedad(cv) {
    var k = Math.min(1, 48 / cv.width), w = Math.max(1, Math.round(cv.width * k)), h = Math.max(1, Math.round(cv.height * k)), t = document.createElement('canvas'); t.width = w; t.height = h;
    var g = t.getContext('2d'); g.drawImage(cv, 0, 0, w, h); var d = g.getImageData(0, 0, w, h).data, bad = 0;
    for (var i = 0; i < d.length; i += 4) { var r = d[i], gg = d[i + 1], b = d[i + 2]; if (d[i + 3] < 128 || (gg > r + 6 && gg > b) || (r + gg + b) / 3 < 50 || (b > r + 18 && b >= gg)) bad++; }
    return bad / (w * h);
  }
  // Tono real de la piedra: mediana de los píxeles claros y opacos de la banda media del recorte (sin follaje ni cielo)
  function tono(r) {
    if (r.tono) return r.tono;
    var k = Math.min(1, 160 / r.cw), w = Math.max(1, Math.round(r.cw * k)), h = Math.max(1, Math.round(r.ch * k)), t = document.createElement('canvas'); t.width = w; t.height = h;
    var g = t.getContext('2d'); g.drawImage(r.canvas, 0, 0, w, h); var d = g.getImageData(0, Math.round(h * 0.3), w, Math.max(1, Math.round(h * 0.55))).data, R = [], G2 = [], B = [];
    for (var i = 0; i < d.length; i += 4) { var a = d[i], b = d[i + 1], c = d[i + 2], l = (a + b + c) / 3; if (d[i + 3] < 200 || l < 95 || l > 238 || b > a + 6 || c > a + 14) continue; R.push(a); G2.push(b); B.push(c); }
    function med(v) { v.sort(function (x, y) { return x - y; }); return v[v.length >> 1]; }
    r.tono = R.length > 30 ? hex([med(R), med(G2), med(B)]) : r.muro; return r.tono;
  }
  // Piel desde un lienzo vectorial (alzado SVG rasterizado): silueta por canal alfa, como la de la foto
  function piel(cv, muro) {
    if (cv._piel) return cv._piel;
    var k = Math.min(1, 640 / cv.width), w = Math.max(2, Math.round(cv.width * k)), h = Math.max(2, Math.round(cv.height * k)), t = document.createElement('canvas'); t.width = w; t.height = h;
    var g = t.getContext('2d'); g.drawImage(cv, 0, 0, w, h); var d = g.getImageData(0, 0, w, h).data, prof = new Float32Array(w);
    for (var x = 0; x < w; x++) { var y = 0; while (y < h && d[(y * w + x) * 4 + 3] < 100) y++; prof[x] = (h - y) / h; }
    cv._piel = { canvas: cv, cw: cv.width, ch: cv.height, aspect: cv.height / cv.width, prof: prof, muro: muro, tono: muro }; return cv._piel;
  }
  /* ---------- Modelo 3D ----------
     ctx: { T, root, M (material), track, hora, matTexture } · s: especificación (fdSpec de Mejorar fachada) */
  function build(ctx, s) {
    var T = ctx.T, root = ctx.root, M = ctx.M, track = ctx.track, hora = ctx.hora || 'tarde', night = hora === 'noche', dusk = hora === 'tarde';
    var fd = s.fd, cu = s.cuerpos, W = fd.ancho, X0 = -W / 2, D = s.fondo, ZF = D / 2, ph = s.foto || null;
    var C = fd.colores, dk = function (h, k) { var c = new T.Color(h); if (night) c.multiplyScalar(k || 0.55); return c; };
    // Piel vectorial: el alzado dibujado (SVG) del Render es la fuente de fachada, torres y costados; la foto queda solo como referencia
    var vec = false;
    if (!ph && s.texCanvas && s.texReady) { ph = piel(s.texCanvas, C.muro); vec = true; }
    var Hp = ph ? (vec ? s.Hmax : W * ph.aspect) : s.Hmax;
    // Con foto, alturas de cornisa y remate salen de su silueta: el volumen queda dentro de la foto
    var G = cu.map(function (c) {
      var o = Object.assign({}, c);
      if (ph && !vec) { var f0 = c.x0 / W, f1 = c.x1 / W, base = perfil(ph, f0 + (f1 - f0) * 0.08, f1 - (f1 - f0) * 0.08, 0.3) * Hp, pk = perfil(ph, f0, f1, 0.97) * Hp;
        if (base > 2) { o.top = o.torre ? Math.min(base, pk * 0.62) : Math.min(base, c.top * 1.4 + 2); o.apex = Math.max(o.top + 0.5, pk); } }
      return o;
    });
    var H = Math.max.apply(null, G.map(function (c) { return c.apex; }));
    var colliders = [], arcos = [];
    /* Puertas de la portada (las mismas del alzado): vano pasante con jambas, hojas que abren hacia la plaza y,
       al cruzarlas, el interior de los planos. Solo con piel (foto o alzado): sin ella aún no hay dónde recortarlas. */
    var FDm = global.RinovaFachadaDetalle, RD = 1.4, doors = [];
    if (ph && FDm && FDm.puertas && fd.tipo !== 'monumento') {
      var gTorre = function (c) { return c.torre || /aguja|campanario/.test(c.remate); };
      doors = FDm.puertas(fd, G).filter(function (q) { var c = G.filter(function (b) { return b.i === q.cuerpo; })[0]; return c && !gTorre(c) && q.x1 - q.x0 > 0.9; })
        .map(function (q, i) { var hb = Math.max(2.1, Math.min(q.y1, Hp - 0.5)); return { i: i, x0: X0 + q.x0, x1: X0 + q.x1, x: X0 + (q.x0 + q.x1) / 2, w: q.x1 - q.x0, y0: q.y0, h: hb, z: ZF, R: RD, main: !!q.main, vidrio: !!q.vidrio, cuerpo: q.cuerpo, open: 0, leaves: [], meshes: [] }; });
    }
    // Planta baja de estacionamiento: entrada peatonal (vestíbulo) y vehicular de la planta generada, a nivel de calle
    if (s.pbPuertas && s.pbPuertas.length && fd.tipo !== 'monumento') {
      var okB = G.filter(function (c) { return !(c.torre || /aguja|campanario/.test(c.remate)) && !c.arco; });
      doors = s.pbPuertas.map(function (q, i) {
        var xc = q.f * W, c = okB.filter(function (b) { return xc > b.x0 + 0.3 && xc < b.x1 - 0.3; })[0] || okB.slice().sort(function (a, b) { return Math.abs((a.x0 + a.x1) / 2 - xc) - Math.abs((b.x0 + b.x1) / 2 - xc); })[0];
        if (!c) return null; var w = Math.min(q.w, c.x1 - c.x0 - 0.6); xc = Math.max(c.x0 + w / 2 + 0.3, Math.min(c.x1 - w / 2 - 0.3, xc));
        return { i: i, x0: X0 + xc - w / 2, x1: X0 + xc + w / 2, x: X0 + xc, w: w, y0: 0, h: Math.max(2.1, Math.min(q.h, Hp - 0.5)), z: ZF, R: RD, main: !!q.main, vidrio: !!q.vidrio, veh: !!q.veh, cuerpo: c.i, open: 0, leaves: [], meshes: [] };
      }).filter(Boolean).map(function (q, i) { q.i = i; return q; });
    }
    function bodyDoors(c) { return doors.filter(function (q) { return q.cuerpo === c.i; }).sort(function (a, b) { return a.x0 - b.x0; }); }
    function mesh(g, m, x, y, z, noShadow) { var o = new T.Mesh(track(g), m); o.position.set(x, y, z); o.castShadow = !noShadow; o.receiveShadow = true; root.add(o); return o; }
    function box(m, w, h, d, x, y, z) { if (w > 0 && h > 0 && d > 0) return mesh(new T.BoxGeometry(w, h, d), m, x, y, z); }
    function plane(m, w, h, x, y, z, ry, rep) {
      var g = new T.PlaneGeometry(w, h); if (rep) { var uv = g.attributes.uv; for (var i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * rep); }
      var o = mesh(g, m, x, y, z); o.rotation.y = ry || 0; return o;
    }
    // Materiales
    var mMuro = M({ map: track(ctx.matTexture(T, { c: ph ? tono(ph) : C.muro, c2: C.moldura, tex: 'sillar' })), color: dk('#ffffff'), roughness: 0.9 });
    var mAcc = M({ map: track(ctx.matTexture(T, { c: C.acento, c2: C.moldura, tex: 'sillar' })), color: dk('#ffffff'), roughness: 0.9 });
    var mMold = M({ color: dk(C.moldura), roughness: 0.8 });
    var mRoof = M({ color: dk(C.cubierta), roughness: 0.62, metalness: 0.18, side: T.DoubleSide });
    var mConc = M({ color: night ? 0x3a3f47 : 0xD6D1C6, roughness: 0.95 }), mGrass = M({ color: night ? 0x1a2a1e : 0x5d8a4c, roughness: 1 });
    var mLeaf = [M({ color: night ? 0x14231a : 0x4C7444, roughness: 0.9, flatShading: true }), M({ color: night ? 0x1a2c20 : 0x5F8A52, roughness: 0.9, flatShading: true })], mTrunk = M({ color: 0x5A4632, roughness: 0.9 });
    var mWin = night ? M({ color: 0x3a2a14, emissive: 0xF2B65C, emissiveIntensity: 0.8, roughness: 0.3 }) : M({ color: new T.Color(C.vitral), roughness: 0.25, metalness: 0.3 });
    // La foto ya trae su luz: se ve casi tal cual de día (emisiva) y la escena la matiza al atardecer y de noche
    var EI = night ? 0.4 : dusk ? 0.42 : 0.62, TINT = night ? '#E9BE86' : dusk ? '#FFE2C4' : '#FFFFFF';
    function photoMat(canvas, alpha, rep) {
      if (vec) { var tv = track(new T.CanvasTexture(canvas)); tv.colorSpace = T.SRGBColorSpace; tv.anisotropy = 8; if (rep) tv.wrapS = T.RepeatWrapping;
        var ev = track(new T.CanvasTexture(canvas)); ev.colorSpace = T.SRGBColorSpace; if (rep) ev.wrapS = T.RepeatWrapping;
        return M({ map: tv, emissiveMap: ev, emissive: new T.Color(night ? '#E9BE86' : '#FFFFFF'), emissiveIntensity: night ? 0.22 : dusk ? 0.16 : 0.2, color: dk('#ffffff', 0.6), roughness: 0.82, metalness: 0, alphaTest: alpha ? 0.4 : 0, side: T.DoubleSide }); }
      var t = track(new T.CanvasTexture(canvas)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = T.RepeatWrapping; }
      var e = track(new T.CanvasTexture(canvas)); e.colorSpace = T.SRGBColorSpace; e.anisotropy = 8; if (rep) { e.wrapS = T.RepeatWrapping; }
      return M({ map: t, emissiveMap: e, emissive: new T.Color(TINT), emissiveIntensity: EI, color: new T.Color(TINT).multiplyScalar(night ? 0.35 : 0.55), roughness: 0.95, metalness: 0, alphaTest: alpha ? 0.5 : 0, transparent: false, side: T.DoubleSide });
    }
    // Terreno y plaza
    var ground = new T.Mesh(track(new T.PlaneGeometry(1400, 1400)), M({ color: night ? 0x11151b : 0x8d9188, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; root.add(ground);
    var PL = Math.max(14, W * 0.4, H * 0.5), LW = W + 30, LD = D + PL + 12;
    var mPav = M({ map: track(ctx.matTexture(T, { c: night ? '#3B4048' : '#D9D3C6', c2: night ? '#30353C' : '#C3BCAE', tex: 'tablero' })), roughness: 0.92 });
    var pav = box(mPav, LW, 0.08, PL, 0, 0.03, ZF + PL / 2); if (pav) { var uvp = pav.geometry.attributes.uv; for (var u = 0; u < uvp.count; u++) uvp.setXY(u, uvp.getX(u) * LW / 4.8, uvp.getY(u) * PL / 4.8); pav.material.map.wrapS = pav.material.map.wrapT = T.RepeatWrapping; }
    box(mGrass, LW, 0.05, D + 14, 0, 0.01, ZF - (D + 14) / 2);
    // Crujía de la foto para costados y parte posterior: cuerpo lateral más ancho (sin torre ni portada)
    var donor = null, bayTex = null, bayW = 6, bayFr = 0.62;
    if (ph) {
      donor = G.filter(function (c) { return !c.torre && !c.portal && !c.arco; }).sort(function (a, b) { return b.w - a.w; })[0] || G.filter(function (c) { return !c.torre; })[0] || G[0];
      var nv = Math.max(1, Math.min(6, donor.vanos || Math.round(donor.w / 5))); bayW = Math.max(3.5, Math.min(donor.w * 0.9, donor.w / nv));
      var f0 = (donor.x0 + donor.w * 0.05) / W, f1 = Math.min(donor.x1 / W, f0 + bayW / W), yTop = 1 - donor.top / Hp;
      // Banda de ventanales más limpia (sin árboles, gente ni cielo) entre los cuerpos que no son torre
      var best = null;
      var cand = G.filter(function (c) { return !c.torre && !/aguja|campanario/.test(c.remate); }), sinRos = cand.filter(function (c) { return !c.roseton && !c.portal && !c.arco; });
      (sinRos.length ? sinRos : cand).forEach(function (c) {
        var nv2 = Math.max(1, Math.min(6, c.vanos || Math.round(c.w / 5))), bw2 = Math.max(3.5, Math.min(c.w * 0.9, c.w / nv2)), yT = Math.max(0, 1 - c.top / Hp);
        for (var a = c.x0 + c.w * 0.04; a + bw2 <= c.x1 + 0.01; a += bw2 * 0.5) [0.62, 0.42].forEach(function (fr) {
          var cv = franja(ph, a / W, (a + bw2) / W, yT, yT + (1 - yT) * fr, null), sc = suciedad(cv) - fr * 0.08 - c.w / W * 0.05;
          if (!best || sc < best.sc) best = { sc: sc, x: a, w: bw2, yT: yT, fr: fr, c: c };
        });
      });
      if (best && (vec || best.sc < 0.2)) { bayW = best.w; donor = best.c; bayTex = franja(ph, best.x / W, (best.x + best.w) / W, best.yT, best.yT + (1 - best.yT) * best.fr, C.muro); bayFr = best.fr; }
    }
    var mBay = bayTex ? photoMat(bayTex, false, true) : null;
    // Volúmenes por cuerpo
    G.forEach(function (c) {
      var w = c.w, cx = X0 + c.x0 + w / 2, torre = c.torre || /aguja|campanario/.test(c.remate);
      var d = torre ? Math.min(D, Math.max(w, 4)) : D, zc = ZF - d / 2, mat = c.mat === 'acento' ? mAcc : mMuro, top = c.top;
      colliders.push({ x0: cx - w / 2 - 0.2, x1: cx + w / 2 + 0.2, z0: ZF - d - 0.2, z1: ZF + 0.5 });
      if (vec && torre) {
        box(mat, w * 0.96, top, d * 0.96, cx, top / 2, zc);
        var yT0 = Math.max(0, 1 - top / Hp), tcv = franja(ph, c.x0 / W, c.x1 / W, yT0, 1, C.muro), mtv = photoMat(tcv, false);
        plane(mtv, d, top, cx - w / 2, top / 2, zc, -Math.PI / 2); plane(mtv, d, top, cx + w / 2, top / 2, zc, Math.PI / 2); plane(mtv, w, top, cx, top / 2, ZF - d, Math.PI);
        box(mMold, w + 0.4, 0.5, d + 0.4, cx, top + 0.1, zc);
        var rh2 = c.apex - top;
        if (rh2 > 0.3) {
          if (c.remate === 'campanario') { var bh2 = rh2 * 0.45, bw = w * 0.78; box(mat, bw, bh2, bw, cx, top + bh2 / 2, zc);
            [-1, 1].forEach(function (sd) { box(mWin, bw * 0.34, bh2 * 0.62, 0.1, cx, top + bh2 * 0.45, zc + sd * (bw / 2 + 0.02)); box(mWin, 0.1, bh2 * 0.62, bw * 0.34, cx + sd * (bw / 2 + 0.02), top + bh2 * 0.45, zc); });
            box(mMold, bw + 0.3, 0.35, bw + 0.3, cx, top + bh2, zc);
            var sp = mesh(new T.ConeGeometry(bw * 0.58, rh2 - bh2, 8), mRoof, cx, top + bh2 + (rh2 - bh2) / 2, zc); sp.rotation.y = Math.PI / 8; }
          else { var sp2 = mesh(new T.ConeGeometry(Math.min(w, d) * 0.5, rh2, 8), mRoof, cx, top + rh2 / 2, zc); sp2.rotation.y = Math.PI / 8; }
          if (fd.pinaculos) [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { mesh(new T.ConeGeometry(0.35, Math.min(3.2, rh2 * 0.35), 6), mMold, cx + q[0] * (w / 2 - 0.3), top + 0.35 + Math.min(3.2, rh2 * 0.35) / 2, zc + q[1] * (d / 2 - 0.3)); });
          if (fd.cruz) { box(mMold, 0.18, 1.6, 0.18, cx, c.apex + 0.8, zc); box(mMold, 0.9, 0.16, 0.16, cx, c.apex + 1.05, zc); }
        }
        return;
      }
      if (ph && torre) {
        // Torre: fuste macizo y su franja de la foto (con aguja, campanario y pináculos) en las cuatro caras
        box(mat, w * 0.92, top * 0.98, d * 0.92, cx, top * 0.49, zc);
        var tc = franja(ph, c.x0 / W, c.x1 / W, 0, 1), mt = photoMat(tc, true), Ht = Hp;
        plane(mt, d, Ht, cx - w / 2, Ht / 2, zc, -Math.PI / 2); plane(mt, d, Ht, cx + w / 2, Ht / 2, zc, Math.PI / 2); plane(mt, w, Ht, cx, Ht / 2, ZF - d, Math.PI);
        return;
      }
      if (c.arco && c.arcoAlto > 1) { // arco pasante: machones y dovela con el vano abierto de frente a fondo (se camina a través)
        var aw = Math.min(w * 0.94, w * (c.arcoAncho || 0.6)), ah = Math.min(top - 0.8, c.arcoAlto), ar = aw / 2, sh0 = new T.Shape();
        sh0.moveTo(-w / 2, 0); sh0.lineTo(-aw / 2, 0); sh0.lineTo(-aw / 2, Math.max(0, ah - ar)); sh0.absarc(0, Math.max(0, ah - ar), ar, Math.PI, 0, true); sh0.lineTo(aw / 2, 0); sh0.lineTo(w / 2, 0); sh0.lineTo(w / 2, top); sh0.lineTo(-w / 2, top); sh0.lineTo(-w / 2, 0);
        var ag = new T.ExtrudeGeometry(sh0, { depth: d, bevelEnabled: false, curveSegments: 24 }); mesh(ag, mat, cx, 0, ZF - d);
        colliders.pop(); colliders.push({ x0: cx - w / 2 - 0.2, x1: cx - aw / 2 + 0.2, z0: ZF - d - 0.2, z1: ZF + 0.5 }, { x0: cx + aw / 2 - 0.2, x1: cx + w / 2 + 0.2, z0: ZF - d - 0.2, z1: ZF + 0.5 });
        arcos.push({ cx: cx, aw: aw, ah: ah });
      } else if (fd.pbAbierta && fd.pbAlto > 1 && fd.pbAlto < top * 0.6 && !bodyDoors(c).some(function (q) { return q.veh; })) {
        // Planta baja abierta: el volumen se apoya en columnas sobre un núcleo de vidrio retranqueado (estacionamiento bajo el edificio)
        var pbh = fd.pbAlto, mCol = M({ color: dk(C.estructura || C.muro), roughness: 0.6, metalness: 0.3 });
        box(mat, w, top - pbh, d, cx, pbh + (top - pbh) / 2, zc);
        box(mWin, w * 0.5, pbh, d * 0.5, cx, pbh / 2, ZF - d * 0.6);
        var nc = Math.max(2, Math.round(w / 7.5) + 1), nz = Math.max(2, Math.round(d / 7.5) + 1);
        for (var ci = 0; ci < nc; ci++) for (var cz = 0; cz < nz; cz++) box(mCol, 0.6, pbh, 0.6, cx - w / 2 + 0.5 + (w - 1) * ci / (nc - 1), pbh / 2, ZF - 0.5 - (d - 1) * cz / (nz - 1));
      } else if (bodyDoors(c).length && d > RD + 1) {
        // Portada con vanos pasantes: muro de fachada con jambas (fondo RD) y el cuerpo detrás; la colisión deja libre cada vano
        var bd = bodyDoors(c), mJamb = M({ color: dk(C.moldura), roughness: 0.85 }), xa = cx - w / 2, zs = ZF - RD / 2;
        box(mat, w, top, d - RD, cx, top / 2, ZF - RD - (d - RD) / 2);
        colliders.pop(); colliders.push({ x0: cx - w / 2 - 0.2, x1: cx + w / 2 + 0.2, z0: ZF - d - 0.2, z1: ZF - RD });
        bd.forEach(function (q) {
          if (q.x0 - xa > 0.01) { box(mJamb, q.x0 - xa, top, RD, (xa + q.x0) / 2, top / 2, zs); colliders.push({ x0: xa - (xa === cx - w / 2 ? 0.2 : 0), x1: q.x0, z0: ZF - RD, z1: ZF + 0.5 }); }
          box(mJamb, q.w, top - q.h, RD, q.x, q.h + (top - q.h) / 2, zs);
          xa = q.x1;
        });
        if (cx + w / 2 - xa > 0.01) { box(mJamb, cx + w / 2 - xa, top, RD, (xa + cx + w / 2) / 2, top / 2, zs); colliders.push({ x0: xa, x1: cx + w / 2 + 0.2, z0: ZF - RD, z1: ZF + 0.5 }); }
      } else box(mat, w, top, d, cx, top / 2, zc);
      if (ph && !vec) box(mMold, w + 0.3, 0.45, d + 0.1, cx, top - 0.2, ZF - 0.15 - (d + 0.1) / 2); else box(mMold, w + 0.3, 0.45, d + 0.3, cx, top - 0.2, zc); // cornisa (con foto, detrás de la imagen: la cornisa real ya está en ella)
      if (mBay) { // costados (los que quedan ocultos dentro del vecino no se ven) y parte posterior con la crujía de la foto
        var rs = d / bayW, rb = w / bayW, hb = Math.min(top * bayFr, fd.pbAbierta && !c.arco ? top - fd.pbAlto : top), yb2 = top - hb / 2; // zócalo de cantera abajo, crujía de la foto arriba
        plane(mBay, d, hb, cx - w / 2 - 0.03, yb2, zc, -Math.PI / 2, rs); plane(mBay, d, hb, cx + w / 2 + 0.03, yb2, zc, Math.PI / 2, rs);
        if (!c.arco) plane(mBay, w, hb, cx, yb2, ZF - d - 0.03, Math.PI, rb);
      }
      var rh = c.apex - top, y0 = top;
      if (rh > 0.3) {
        if (c.remate === 'aguja' || c.remate === 'piramide') { var cone = mesh(new T.ConeGeometry(Math.min(w, d) * 0.5 * (c.remate === 'aguja' ? 0.92 : 1.3), rh, 4), mRoof, cx, y0 + rh / 2, zc); cone.rotation.y = Math.PI / 4; }
        else if (c.remate === 'campanario') { var bh = rh * 0.55; box(mat, w * 0.8, bh, d * 0.8, cx, y0 + bh / 2, zc); var cp = mesh(new T.ConeGeometry(w * 0.45, rh - bh, 8), mRoof, cx, y0 + bh + (rh - bh) / 2, zc); cp.rotation.y = Math.PI / 8; }
        else if (c.remate === 'cupula') { var tb = rh * 0.3, zz = zc - Math.max(0, d / 2 - w * 0.5); mesh(new T.CylinderGeometry(w * 0.36, w * 0.36, tb, 24), mat, cx, y0 + tb / 2, zz); var dm = mesh(new T.SphereGeometry(w * 0.36, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mRoof, cx, y0 + tb, zz); dm.scale.y = Math.max(0.6, (rh - tb) / (w * 0.36)); }
        else if (c.remate === 'hastial' || c.remate === 'fronton') { // cubierta a dos aguas a lo largo del fondo, con hastial posterior
          var rr = ph ? Math.min(rh, w * 0.55) : rh, sh = new T.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(0, rr); sh.lineTo(w / 2, 0); sh.lineTo(-w / 2, 0);
          mesh(new T.ExtrudeGeometry(sh, { depth: d - 0.4, bevelEnabled: false }), mRoof, cx, y0, ZF - d + 0.2);
          var gs = new T.Shape(); gs.moveTo(-w / 2, 0); gs.lineTo(0, rr); gs.lineTo(w / 2, 0); gs.lineTo(-w / 2, 0);
          mesh(new T.ShapeGeometry(gs), mat, cx, y0, ZF - d - 0.02).rotation.y = Math.PI;
        }
        else if (c.remate === 'escalonado') { for (var k = 0; k < 3; k++) box(mat, w * (1 - k * 0.25), rh / 3, d * 0.5, cx, y0 + rh / 3 * (k + 0.5), ZF - d * 0.25); }
        else if (!ph || vec) box(mMold, w, Math.min(rh, 1.2), 0.4, cx, y0 + Math.min(rh, 1.2) / 2, ZF - 0.2); // pretil (con foto ya viene en la imagen)
      }
      // Sin foto: ventanas y contrafuertes en los costados de naves y alas largas
      if (!mBay && !torre && d > 12) {
        var nn = Math.floor((d - 6) / 6), wh = Math.min(top * 0.45, 9);
        [c.i === 0 ? -1 : 0, c.i === cu.length - 1 ? 1 : 0].forEach(function (side) { if (!side) return; for (var j = 0; j < nn; j++) box(mWin, 0.12, wh, 1.4, cx + side * (w / 2 + 0.04), top * 0.42, ZF - 6 - j * 6); });
      }
      if (fd.contrafuertes && !torre && d > 12 && (c.i === 0 || c.i === cu.length - 1)) {
        var sd = c.i === 0 ? -1 : 1;
        for (var j2 = 0; j2 <= Math.floor((d - 4) / 6); j2++) box(mMold, 1.0, top * 0.8, 0.8, cx + sd * (w / 2 + 0.5), top * 0.4, ZF - 3 - j2 * 6);
      }
    });
    // Frente: la foto recortada (o el alzado dibujado) con la silueta exacta
    var mFront;
    if (ph && arcos.length) {
      var fc = document.createElement('canvas'); fc.width = ph.cw; fc.height = ph.ch; var fg = fc.getContext('2d'); fg.drawImage(ph.canvas, 0, 0);
      var kx = ph.cw / W, ky = ph.ch / Hp; fg.globalCompositeOperation = 'destination-out'; fg.beginPath();
      arcos.forEach(function (a) { var x0a = (a.cx - X0 - a.aw / 2) * kx, x1a = (a.cx - X0 + a.aw / 2) * kx, r = a.aw / 2 * kx, yS = ph.ch - Math.max(0, a.ah - a.aw / 2) * ky;
        fg.moveTo(x0a, ph.ch + 2); fg.lineTo(x0a, yS); fg.ellipse((x0a + x1a) / 2, yS, r, a.aw / 2 * ky, 0, Math.PI, 0); fg.lineTo(x1a, ph.ch + 2); fg.closePath(); });
      fg.fill(); fg.globalCompositeOperation = 'source-over'; mFront = photoMat(fc, true);
    } else if (ph) mFront = photoMat(ph.canvas, true);
    else { var tex = track(new T.CanvasTexture(s.texCanvas)); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; mFront = M({ map: tex, transparent: true, alphaTest: 0.35, roughness: 0.85, color: dk('#ffffff', 0.6), side: T.DoubleSide }); s.onTexMat = tex; }
    // Vanos de las puertas: se recortan de la piel del frente; la piel original (con las puertas dibujadas) viste las hojas
    if (doors.length && ph) {
      var skin = mFront.map && mFront.map.image ? mFront.map.image : ph.canvas, dc = document.createElement('canvas'); dc.width = skin.width; dc.height = skin.height;
      var dg = dc.getContext('2d'); dg.drawImage(skin, 0, 0); dg.globalCompositeOperation = 'destination-out';
      var kxd = dc.width / W, kyd = dc.height / Hp;
      doors.forEach(function (q) { dg.fillRect((q.x0 - X0) * kxd, dc.height - q.h * kyd, q.w * kxd, q.h * kyd + 2); });
      dg.globalCompositeOperation = 'source-over';
      var mLeafSkin = photoMat(skin, true); mFront = photoMat(dc, true);
      var mWood = M({ color: dk(C.puerta || '#5B3A22'), roughness: 0.6 }), mGlassL = M({ color: dk('#2B3440'), roughness: 0.2, metalness: 0.4 }), mFloorIn = M({ color: night ? 0x3a3530 : 0xCFC6B6, roughness: 0.7 });
      // Asomo del interior: nave en penumbra cálida al fondo del vano
      var ic = document.createElement('canvas'); ic.width = 256; ic.height = 256; var ig = ic.getContext('2d'), gr = ig.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#120c08'); gr.addColorStop(0.5, night ? '#5a3e1f' : '#3d2b1b'); gr.addColorStop(1, night ? '#b38a52' : '#7d6448'); ig.fillStyle = gr; ig.fillRect(0, 0, 256, 256);
      var lg = ig.createRadialGradient(128, 118, 4, 128, 118, 70); lg.addColorStop(0, 'rgba(255,222,160,.85)'); lg.addColorStop(1, 'rgba(255,222,160,0)'); ig.fillStyle = lg; ig.fillRect(0, 0, 256, 256); // luz del fondo de la nave
      ig.fillStyle = 'rgba(255,226,170,.22)'; ig.beginPath(); ig.moveTo(70, 256); ig.lineTo(116, 150); ig.lineTo(140, 150); ig.lineTo(186, 256); ig.fill(); // pasillo central
      if (fd.tipo === 'iglesia') { // nave: columnas y bancas
      ig.fillStyle = 'rgba(20,12,6,.75)'; [[0.08, 1], [0.24, 0.62], [0.34, 0.42]].forEach(function (c2) { var hw = 9 * c2[1] + 2; [c2[0] * 256, 256 - c2[0] * 256 - hw].forEach(function (x) { ig.fillRect(x, 150 - 130 * c2[1], hw, 106 + 130 * c2[1]); }); }); // columnas
      ig.fillStyle = 'rgba(40,24,12,.6)'; for (var bi = 0; bi < 5; bi++) { var yy = 250 - bi * 18, ww2 = 54 - bi * 8; ig.fillRect(64 - (54 - ww2) * 0.2 + bi * 9, yy, ww2, 7); ig.fillRect(256 - 64 - ww2 + (54 - ww2) * 0.2 - bi * 9, yy, ww2, 7); } // bancas
      }
      var it = track(new T.CanvasTexture(ic)); it.colorSpace = T.SRGBColorSpace;
      var mIn = M({ map: it, emissiveMap: it, emissive: new T.Color('#ffffff'), emissiveIntensity: night ? 0.9 : 0.55, color: 0x111111, roughness: 1 });
      // asomo del estacionamiento: concreto gris con luminarias
      var vc = document.createElement('canvas'); vc.width = 256; vc.height = 256; var vg = vc.getContext('2d'), gv = vg.createLinearGradient(0, 0, 0, 256);
      gv.addColorStop(0, '#16181c'); gv.addColorStop(0.45, '#2c3036'); gv.addColorStop(1, '#6d7178'); vg.fillStyle = gv; vg.fillRect(0, 0, 256, 256);
      vg.fillStyle = 'rgba(255,244,214,.75)'; for (var vi2 = 0; vi2 < 4; vi2++) { var vy = 40 + vi2 * 22, vw2 = 40 - vi2 * 8; vg.fillRect(128 - vw2 / 2, vy, vw2, 3); }
      vg.fillStyle = 'rgba(226,194,27,.8)'; for (var vd = 0; vd < 5; vd++) vg.fillRect(126, 150 + vd * 22, 4, 12);
      var vt = track(new T.CanvasTexture(vc)); vt.colorSpace = T.SRGBColorSpace;
      var mInV = M({ map: vt, emissiveMap: vt, emissive: new T.Color('#ffffff'), emissiveIntensity: night ? 0.8 : 0.5, color: 0x111111, roughness: 1 });
      doors.forEach(function (q) {
        box(mFloorIn, q.w + 0.02, 0.08 + q.y0, RD + 0.12, q.x, 0.03 + q.y0 / 2, ZF - RD / 2);
        q.meshes.push(mesh(new T.PlaneGeometry(q.w, q.h), q.veh ? mInV : mIn, q.x, q.h / 2, ZF - RD + 0.02, true));
        if (s.pbPuertas) { // planta de estacionamiento: marco claro y marquesina para que cada acceso se lea sobre la fachada
          var mMarco = M({ color: night ? 0x9aa0a6 : 0xE4E6E8, roughness: 0.4, metalness: 0.5 }), fw = 0.14, mq = q.veh ? 0.6 : 1.4;
          box(mMarco, fw, q.h, 0.22, q.x0 - fw / 2, q.h / 2, ZF + 0.08); box(mMarco, fw, q.h, 0.22, q.x1 + fw / 2, q.h / 2, ZF + 0.08);
          box(mMarco, q.w + fw * 2, fw, 0.22, q.x, q.h + fw / 2, ZF + 0.08);
          box(mMarco, q.w + mq, 0.16, q.veh ? 0.5 : 1.8, q.x, q.h + 0.35, ZF + (q.veh ? 0.25 : 0.9));
        }
        if (q.veh) { // entrada vehicular: vano abierto con dintel y franja amarilla en el piso
          box(M({ color: 0xE2C21B, roughness: 0.6 }), q.w, 0.02, 0.25, q.x, 0.09, ZF + 0.35); return;
        }
        // Hojas: dos (una si el vano es angosto), con bisagra en la jamba; abren hacia la plaza
        var nL = q.w > 1.5 ? 2 : 1, lw = q.w / nL, yb = q.y0, lh = q.h - yb;
        for (var k = 0; k < nL; k++) {
          var left = k === 0, hx = left ? q.x0 : q.x1, sg = left ? 1 : -1, piv = new T.Group(); piv.position.set(hx, 0, ZF + 0.075); root.add(piv);
          var bk = new T.Mesh(track(new T.BoxGeometry(lw - 0.02, lh, 0.07)), q.vidrio ? mGlassL : mWood); bk.position.set(sg * lw / 2, yb + lh / 2, -0.04); bk.castShadow = true; piv.add(bk);
          var fg = track(new T.PlaneGeometry(lw - 0.02, lh)), uv = fg.attributes.uv, pp = fg.attributes.position;
          for (var vi = 0; vi < uv.count; vi++) { var lx = pp.getX(vi) + sg * lw / 2, ly = pp.getY(vi) + yb + lh / 2; uv.setXY(vi, (hx + lx - X0) / W, ly / Hp); }
          var fm = new T.Mesh(fg, mLeafSkin); fm.position.set(sg * lw / 2, yb + lh / 2, 0); piv.add(fm);
          q.leaves.push({ g: piv, sg: sg }); q.meshes.push(bk, fm);
          // hoja abierta: estorba junto a la jamba (solo cuenta abierta)
          colliders.push({ x0: hx - (left ? 0.08 : 0.02), x1: hx + (left ? 0.02 : 0.08), z0: ZF + 0.05, z1: ZF + lw, door: q });
        }
      });
    }
    var front = mesh(new T.PlaneGeometry(W, Hp), mFront, 0, Hp / 2, ZF + 0.06, true); front.receiveShadow = !ph || vec;
    if (vec && arcos.length) { var back2 = mesh(new T.PlaneGeometry(W, Hp), mFront, 0, Hp / 2, ZF - D - 0.06, true); back2.rotation.y = Math.PI; }
    if (ph && !vec && arcos.length) { var back = mesh(new T.PlaneGeometry(W, Hp), mFront, 0, Hp / 2, ZF - D - 0.06, true); back.rotation.y = Math.PI; } // arco pasante: la otra cara es simétrica
    // Escalinata, árboles, bancas, luminarias y personas a escala
    if (fd.escalinata) for (var st2 = 0; st2 < 3; st2++) box(mConc, W * 0.5 - st2 * 0.6, 0.18, 1.2 - st2 * 0.35, 0, 0.09 + st2 * 0.18, ZF + 0.6 - st2 * 0.18);
    function tree(x, z, k) {
      box(mTrunk, 0.3 * k, 2.8 * k, 0.3 * k, x, 1.4 * k, z);
      mesh(new T.IcosahedronGeometry(1.9 * k, 1), mLeaf[0], x, 4 * k, z); mesh(new T.IcosahedronGeometry(1.2 * k, 1), mLeaf[1], x + 0.7 * k, 4.9 * k, z - 0.3 * k);
      colliders.push({ x0: x - 0.4, x1: x + 0.4, z0: z - 0.4, z1: z + 0.4 });
    }
    var tk = Math.min(1.8, 1 + W / 80);
    [-1, 1].forEach(function (sd) { tree(sd * (W / 2 + 5), ZF + PL * 0.55, tk); tree(sd * (W / 2 + 9), ZF + PL * 0.2, tk * 0.85); tree(sd * (W / 2 + 7), ZF - D * 0.45, tk); });
    var mPost = M({ color: 0x23272E, roughness: 0.5, metalness: 0.6 }), mLamp = M({ color: 0xfff1d6, emissive: 0xffc670, emissiveIntensity: night ? 2.2 : dusk ? 0.8 : 0, roughness: 0.4 });
    for (var lp = 0; lp < 4; lp++) { var lx = (lp % 2 ? 1 : -1) * (W / 2 + 2.5), lz = ZF + PL * (lp < 2 ? 0.3 : 0.78); box(mPost, 0.12, 3.6, 0.12, lx, 1.8, lz); box(mLamp, 0.36, 0.5, 0.36, lx, 3.8, lz); }
    var mBench = M({ color: night ? 0x3b2e22 : 0x7A5A3E, roughness: 0.8 });
    [-1, 1].forEach(function (sd) { box(mBench, 2.2, 0.45, 0.6, sd * W * 0.22, 0.25, ZF + PL * 0.72 - 1.2); });
    if (s.jardineras) [-1, 1].forEach(function (sd) { var jx = sd * W * 0.32; if (doors.some(function (q) { return q.x1 + 1.2 > jx - W * 0.125 && q.x0 - 1.2 < jx + W * 0.125; })) return; box(M({ color: night ? 0x4A4F57 : 0xB7B0A3, roughness: 0.9 }), W * 0.25, 0.6, 1.2, jx, 0.3, ZF + 2.2); box(mLeaf[1], W * 0.24, 0.5, 1.0, jx, 0.8, ZF + 2.2); colliders.push({ x0: jx - W * 0.125, x1: jx + W * 0.125, z0: ZF + 1.5, z1: ZF + 2.9 }); });
    var mP = [0x2E3A4C, 0x7A4B3A, 0x44506A, 0x5B6B4A].map(function (c) { return M({ color: night ? 0x11151b : c, roughness: 0.8 }); });
    [[-0.12, 4], [0.1, 6], [0.3, 3.2], [-0.32, 7.5]].forEach(function (q, i) { var px = q[0] * W, pz = ZF + q[1]; box(mP[i], 0.45, 1.25, 0.3, px, 0.95, pz); mesh(new T.SphereGeometry(0.13, 12, 8), mP[i], px, 1.72, pz); });
    var pvN = 0;
    // Azotea dibujada en el boceto: cuartos (escalera, cuarto eléctrico), pérgola solar y tinacos, a la escala de la cubierta del modelo
    var azF = s.az && s.pvRef && global.RinovaAzotea3D ? s.az : null;
    if (azF) {
      var Ta = pvT(), planos = G.filter(function (c) { return !(c.torre || /aguja|campanario|cupula|hastial|fronton|piramide|escalonado/.test(c.remate)); });
      if (!planos.length) azF = null;
      else {
        var yA = Math.max.apply(null, planos.map(function (c) { return c.top; })), xA = X0 + Ta.ox, zA = ZF - D + Ta.oz, e = Ta.k;
        global.RinovaAzotea3D.build({
          box: function (m, w, h, d, x, y, z, rx) { var b = box(m, w * e, h * e, d * e, xA + x * e, yA + (y + h / 2) * e, zA + z * e); if (b && rx) b.rotation.x = rx; return b; },
          cyl: function (m, r, h, x, y, z) { return mesh(new T.CylinderGeometry(r * e, r * e, h * e, 20), m, xA + x * e, yA + (y + h / 2) * e, zA + z * e); }
        }, azF, { x0: 0, z0: 0, y: 0, pv: s.pv, m: global.RinovaAzotea3D.materiales(T, night) });
        pvN = (s.pv || []).length;
      }
    }
    // Paneles solares en la azotea (acomodo de la lámina FV-01 llevado al ancho y fondo del modelo) sobre los cuerpos de cubierta plana
        function pvT() { var rw = s.pvRef && s.pvRef.W > 0 ? s.pvRef.W : W, rd = s.pvRef && s.pvRef.D > 0 ? s.pvRef.D : D, k = Math.min(W / rw, D / rd); return { k: k, ox: (W - rw * k) / 2, oz: (D - rd * k) / 2 }; }
    if (s.pv && s.pv.length) {
      var T0 = pvT();
      var mPV = M({ color: night ? 0x15284a : 0x2E5A96, roughness: 0.18, metalness: 0.35, emissive: night ? 0x050c18 : 0x0a1a33 }), mRack = M({ color: 0xB9BEC6, roughness: 0.5, metalness: 0.6 });
      var plano = G.filter(function (c) { return !(c.torre || /aguja|campanario|cupula|hastial|fronton|piramide|escalonado/.test(c.remate)); });
      // mismo acomodo que el plano de azotea: escala uniforme (módulos sin deformar), centrado en la cubierta
      s.pv.forEach(function (q) {
        if (q.alt != null && azF) return; // los de la azotea dibujada van con su pérgola
        var qw = q.w * T0.k, qh = q.h * T0.k, qx = T0.ox + q.x * T0.k + qw / 2, qz = T0.oz + q.y * T0.k + qh / 2;
        var c = plano.filter(function (b) { return qx >= b.x0 && qx <= b.x1; })[0]; if (!c) return;
        var y = c.top + 0.45 + (q.top ? (q.hz || 2.6) * T0.k : 0), cx = X0 + qx, cz = ZF - D + qz, pm = mesh(new T.BoxGeometry(qw, 0.04, qh), mPV, cx, y, cz); pm.rotation.x = q.cp != null ? q.cp : 0.17; pvN++;
        if (q.cp == null) box(mRack, 0.05, 0.45, 0.05, cx, c.top + 0.22, cz + qh / 2 - 0.1);
      });
    }
    // Obstáculos de la azotea: volúmenes 50 cm más altos que los paneles; pérgolas con su cubierta bajo los paneles
    if (s.pvObst && s.pvObst.length) {
      var T1 = pvT();
      var mOb = M({ color: night ? 0x3a3d44 : 0xC9C4BA, roughness: 0.85 }), mPg = M({ color: night ? 0x2a2c31 : 0x8E8A82, roughness: 0.7 });
      var planoO = G.filter(function (c) { return !(c.torre || /aguja|campanario|cupula|hastial|fronton|piramide|escalonado/.test(c.remate)); });
      s.pvObst.forEach(function (o) {
        var ox = T1.ox + o.x * T1.k, ow = o.w * T1.k, oz = T1.oz + o.y * T1.k, od = o.h * T1.k, mx = ox + ow / 2;
        var c = planoO.filter(function (b) { return mx >= b.x0 && mx <= b.x1; })[0]; if (!c) return;
        var cx = X0 + mx, cz = ZF - D + oz + od / 2;
        if (!o.top) { var hh = 0.45 + 0.5 + 0.05; box(mOb, ow, hh, od, cx, c.top + hh / 2, cz); return; }
        var inOb = function (L, x, y) { return (L || []).some(function (b) { return !b.top && x > b.x - 0.1 && x < b.x + b.w + 0.1 && y > b.y - 0.1 && y < b.y + b.h + 0.1; }); }; // columna sobre un obstáculo: se omite (la viga pasa por encima)
        if (o.cp) { // carport: columnas de la altura de inicio (frente) a la final (fondo), vigas y largueros inclinados
          var c0 = 0.45 + o.hz * T1.k - 0.1, c1 = 0.45 + (o.hz1 || o.hz) * T1.k - 0.1, cpx = Math.max(1, Math.ceil((ow - 0.2) / 4)), cpz = Math.max(1, Math.ceil((od - 0.2) / 4));
          var hAt = function (zz) { return c0 + (c1 - c0) * (oz + od - zz) / od; }, ang = Math.atan2(c1 - c0, od), len = Math.hypot(od, c1 - c0);
          for (var kx = 0; kx <= cpx; kx++) {
            var xx = X0 + ox + 0.1 + kx / cpx * (ow - 0.2);
            for (var kz = 0; kz <= cpz; kz++) { var zz = oz + 0.1 + kz / cpz * (od - 0.2), hc = hAt(zz); if (inOb(s.pvObst, o.x + (kx / cpx) * o.w, o.y + (kz / cpz) * o.h)) continue; box(mPg, 0.2, hc, 0.2, xx, c.top + hc / 2, ZF - D + zz); }
            var rf = box(mPg, 0.12, 0.2, len, xx, c.top + (c0 + c1) / 2 - 0.1, cz); if (rf) rf.rotation.x = ang;
          }
          for (var kz2 = 0; kz2 <= cpz; kz2++) { var z2 = oz + 0.1 + kz2 / cpz * (od - 0.2); box(mPg, ow, 0.16, 0.14, cx, c.top + hAt(z2) - 0.08, ZF - D + z2); }
          return;
        }
        var ph = 0.45 + (o.hz || 2.6) * T1.k - 0.1, nx = Math.max(1, Math.ceil((ow - 0.2) / 4)), nz = Math.max(1, Math.ceil((od - 0.2) / 4));
        for (var ix = 0; ix <= nx; ix++) for (var iz = 0; iz <= nz; iz++) box(mPg, 0.18, ph, 0.18, X0 + ox + 0.1 + ix / nx * (ow - 0.2), c.top + ph / 2, ZF - D + oz + 0.1 + iz / nz * (od - 0.2));
        box(mPg, ow, 0.1, od, cx, c.top + ph + 0.05, cz);
      });
    }
    // Cargadores para autos eléctricos en la plaza, con su cajón pintado
    var evN = Math.max(0, Math.min(12, s.evs | 0)), evPos = null;
    if (evN) {
      var mEV = M({ color: night ? 0x1d2026 : 0x2B2F36, roughness: 0.4, metalness: 0.5 }), mEVg = M({ color: 0x2FBF71, emissive: 0x2FBF71, emissiveIntensity: night ? 1.6 : 0.6, roughness: 0.4 });
      var mStall = M({ color: night ? 0x1f4a33 : 0x3E8E5E, roughness: 0.9 }), mLine = M({ color: 0xF2F2EE, roughness: 0.8 });
      var mCar = [0xE9ECEF, 0x8A929C, 0x2F3A4C].map(function (c) { return M({ color: night ? 0x2a2e35 : c, roughness: 0.35, metalness: 0.5 }); }), mTire = M({ color: 0x151515, roughness: 0.9 }), mGl = M({ color: 0x1b222c, roughness: 0.1, metalness: 0.4 });
      // cajones perpendiculares al frente, en la esquina derecha de la plaza: cargador al fondo del cajón y un auto cargando
      var sw = 2.6, sl = 5.0, z0 = ZF + 3.4, xr = W / 2 - 0.4;
      for (var ei = 0; ei < evN; ei++) {
        var xc = xr - sw * (ei + 0.5), zc2 = z0 + sl / 2;
        box(mStall, sw - 0.1, 0.02, sl, xc, 0.09, zc2); box(mLine, 0.08, 0.025, sl, xc - sw / 2, 0.095, zc2); box(mLine, 0.08, 0.025, sl, xc + sw / 2, 0.095, zc2);
        var px = xc + sw / 2 - 0.35; box(mEV, 0.34, 1.4, 0.24, px, 0.7, z0 + 0.2); box(mEVg, 0.22, 0.06, 0.26, px, 1.42, z0 + 0.2); box(mEVg, 0.05, 0.5, 0.26, px - 0.1, 0.9, z0 + 0.33);
        colliders.push({ x0: px - 0.3, x1: px + 0.3, z0: z0, z1: z0 + 0.5 });
        if (ei < 2) { var cz0 = z0 + 0.9 + 2.2, mc = mCar[ei % 3]; box(mc, 1.8, 0.62, 4.4, xc, 0.55, cz0); box(mc, 1.6, 0.5, 2.3, xc, 1.1, cz0 + 0.2); box(mGl, 1.62, 0.36, 2.0, xc, 1.12, cz0 + 0.2);
          [[-0.82, -1.4], [0.82, -1.4], [-0.82, 1.4], [0.82, 1.4]].forEach(function (w) { var t = mesh(new T.CylinderGeometry(0.33, 0.33, 0.24, 16), mTire, xc + w[0], 0.33, cz0 + w[1]); t.rotation.z = Math.PI / 2; });
          colliders.push({ x0: xc - 1, x1: xc + 1, z0: cz0 - 2.3, z1: cz0 + 2.3 }); }
      }
      var ex0 = xr - sw * evN / 2, ez = z0 + sl / 2;
      evPos = { x: ex0, z: ez };
    }
    // Puntos de interés para recorrerlo a pie
    var portal = G.filter(function (c) { return c.portal || c.arco; })[0] || G[Math.floor(G.length / 2)], pxc = X0 + portal.x0 + portal.w / 2;
    var far = Math.max(14, H * 0.95, W * 0.62), side = Math.max(10, D * 0.35);
    var pois = [
      { n: 'Plaza · vista de conjunto', x: 0, z: ZF + far, tx: 0, ty: H * 0.42, tz: ZF },
      { n: 'Portada principal', x: pxc, z: ZF + Math.max(12, portal.top * 1.05), tx: pxc, ty: Math.min(portal.top * 0.55, 9), tz: ZF },
      { n: 'Esquina izquierda', x: X0 - Math.max(12, far * 0.45), z: ZF + Math.max(16, far * 0.7), tx: X0 + W * 0.35, ty: H * 0.35, tz: ZF - D * 0.3 },
      { n: 'Costado izquierdo', x: X0 - side, z: ZF - D * 0.5, tx: X0, ty: H * 0.3, tz: ZF - D * 0.5 },
      { n: 'Parte posterior', x: X0 * 0.3, z: ZF - D - Math.max(18, H * 0.9), tx: 0, ty: H * 0.35, tz: ZF - D },
      { n: 'Costado derecho', x: -X0 + side, z: ZF - D * 0.5, tx: -X0, ty: H * 0.3, tz: ZF - D * 0.5 },
      { n: 'Esquina derecha', x: -X0 + Math.max(12, far * 0.45), z: ZF + Math.max(16, far * 0.7), tx: -X0 - W * 0.35, ty: H * 0.35, tz: ZF - D * 0.3 }
    ];
    // Acceso al interior: la puerta de la portada (un arco pasante no tiene interior; un monumento tampoco)
    var puerta = doors.length ? { x: doors[0].x, z: ZF, w: doors[0].w, i: 0 } : !portal.arco && fd.tipo !== 'monumento' ? { x: pxc, z: ZF, w: Math.max(1.6, Math.min(portal.w * 0.45, 6)) } : null;
    if (doors.length) pxc = doors[0].x;
    if (evPos) pois.push({ n: 'Cargadores para autos eléctricos', x: evPos.x - 4, z: evPos.z + 9, tx: evPos.x, ty: 0.9, tz: evPos.z - 1.5 });
    if (pvN) pois.push({ n: 'Paneles solares en azotea', x: X0 - Math.max(14, far * 0.5), z: ZF + Math.max(20, far * 0.8), tx: 0, ty: H, tz: ZF - D * 0.5 });
    var conVeh = doors.some(function (q) { return q.veh; });
    // con estacionamiento, la vista peatonal mira de frente a la puerta del vestíbulo, un poco más atrás
    if (puerta) pois.splice(2, 0, conVeh ? { n: 'Acceso peatonal · vestíbulo', x: pxc, z: ZF + 6, tx: pxc, ty: 1.8, tz: ZF - 2, puerta: true }
      : { n: 'Acceso · puerta principal', x: pxc, z: ZF + 3.2, tx: pxc, ty: 2.2, tz: ZF, puerta: true });
    doors.filter(function (q) { return q.veh; }).forEach(function (q) { pois.splice(3, 0, { n: 'Entrada vehicular · estacionamiento', x: q.x, z: ZF + 5, tx: q.x, ty: 1.4, tz: ZF - 4 }); });
    return { pvN: pvN, evN: evN, W: W, D: D, H: H, Hp: Hp, ZF: ZF, X0: X0, LW: LW, LD: LD, PL: PL, colliders: colliders, pois: pois, foto: !!ph, puerta: puerta, puertas: doors,
      bounds: { x0: X0 - 40, x1: -X0 + 40, z0: ZF - D - 40, z1: ZF + PL + 30 } };
  }

  global.RinovaModeloFoto = { fuente: fuente, recorte: recorte, listo: listo, dataUrl: dataUrl, perfil: perfil, franja: franja, build: build };
})(window);
