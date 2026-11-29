/* RINOVAIA — Fachada vectorial fiel a la foto.
   La foto de referencia se convierte en un alzado 100 % vectorial que conserva la composición, las proporciones,
   los colores y el ornamento de la construcción real (no es una plantilla):
     1) RinovaModeloFoto.recorte() separa la construcción del cielo.
     2) Se recorta a la construcción principal (fuera postes, árboles y edificios vecinos de los lados).
     3) Filtro bilateral (suaviza sin perder aristas) y el azul del cielo entre calados queda transparente.
     4) Paleta de la propia foto: k-medias en color CIELAB (22 tonos) y filtro de moda para limpiar el ruido.
     5) Trazo a curvas con ImageTracer (dominio público, assets/js/vendor/imagetracer-1.2.6.js): polígonos y
        curvas cuadráticas por color, con huecos.
   Resultado: un <svg> anidable en la propuesta, en la lámina A-FD con cotas y en la exportación DXF/SVG; y un
   lienzo rasterizado de ese mismo vector que viste el modelo 3D y el recorrido (piel vectorial). */
(function (global) {
  'use strict';
  var cache = {}, pend = {};
  function MF() { return global.RinovaModeloFoto; }
  function lab(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    function f(c) { return c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92; }
    r = f(r); g = f(g); b = f(b);
    var x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, y = r * 0.2126 + g * 0.7152 + b * 0.0722, z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
    function h(t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }
    x = h(x); y = h(y); z = h(z); return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  function veg(r, g, b) { var l = (r + g + b) / 3; return (g > r + 6 && g >= b - 4 && l < 175) || (l < 38 && g >= r - 4); }

  // Columnas de la construcción principal: la corrida más larga con silueta alta y sin follaje dominante
  function columnas(d, w, h) {
    var top = new Float32Array(w), vf = new Float32Array(w), cov = new Float32Array(w), x, y;
    for (x = 0; x < w; x++) {
      var t = h, op = 0, vg = 0, y1;
      for (y = 0; y < h; y++) if (d[(y * w + x) * 4 + 3] >= 128) { t = y; break; }
      // follaje medido en la mitad alta de la columna: los árboles al pie no cortan la construcción
      y1 = t + (h - t) * 0.5;
      for (y = t; y < y1; y++) { var i = (y * w + x) * 4; if (d[i + 3] < 128) continue; op++; if (veg(d[i], d[i + 1], d[i + 2])) vg++; }
      var fill = 0; for (y = t; y < h; y++) if (d[(y * w + x) * 4 + 3] >= 128) fill++;
      top[x] = (h - t) / h; vf[x] = op ? vg / op : 1; cov[x] = h > t ? fill / (h - t) : 0;
    }
    var mx = 0; for (x = 0; x < w; x++) if (vf[x] < 0.45 && top[x] > mx) mx = top[x];
    var ok = []; for (x = 0; x < w; x++) ok.push(top[x] > mx * 0.38 && vf[x] < 0.5 && cov[x] > 0.55);
    // une huecos cortos (columnas delgadas, calados) y busca la corrida más larga
    var gap = Math.round(w * 0.015), best = [0, w - 1], bl = 0, s = -1, miss = 0;
    for (x = 0; x <= w; x++) {
      if (x < w && ok[x]) { if (s < 0) s = x; miss = 0; }
      else if (s >= 0) { miss++; if (miss > gap || x === w) { var e = x - miss; if (e - s > bl) { bl = e - s; best = [s, e]; } s = -1; miss = 0; } }
    }
    var a = Math.max(0, best[0] - 2), b = Math.min(w - 1, best[1] + 2);
    return (b - a) > w * 0.35 ? [a, b] : [0, w - 1];
  }

  // cielo azul (entre calados, bajo arcos, detrás de postes): transparente; el resto, opaco
  function azul(d, n) { for (var i = 0; i < n; i++) { var r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2]; d[i * 4 + 3] = (b - r > 45 && b >= gg && (r + gg + b) / 3 > 80) || d[i * 4 + 3] < 128 ? 0 : 255; } }
  function bilateral(d, w, h, passes) {
    var r = 2, LUT = new Float32Array(766), k, sp = [];
    for (k = 0; k < 766; k++) LUT[k] = Math.exp(-(k * k) / (2 * 26 * 26));
    for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) sp.push([dx, dy, Math.exp(-(dx * dx + dy * dy) / 8)]);
    for (var p = 0; p < passes; p++) {
      var src = new Uint8ClampedArray(d);
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var i = (y * w + x) * 4; if (src[i + 3] < 128) continue;
        var a = 0, b = 0, c = 0, ws = 0;
        for (k = 0; k < sp.length; k++) {
          var xx = x + sp[k][0], yy = y + sp[k][1]; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          var j = (yy * w + xx) * 4; if (src[j + 3] < 128) continue;
          var dd = Math.abs(src[j] - src[i]) + Math.abs(src[j + 1] - src[i + 1]) + Math.abs(src[j + 2] - src[i + 2]);
          var wt = sp[k][2] * LUT[dd]; a += src[j] * wt; b += src[j + 1] * wt; c += src[j + 2] * wt; ws += wt;
        }
        d[i] = a / ws; d[i + 1] = b / ws; d[i + 2] = c / ws;
      }
    }
  }

  function paleta(d, n, K) {
    var L = new Float32Array(n * 3), idx = [], i, j, q;
    for (i = 0; i < n; i++) { if (d[i * 4 + 3] < 128) continue; q = lab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); L[i * 3] = q[0]; L[i * 3 + 1] = q[1]; L[i * 3 + 2] = q[2]; idx.push(i); }
    if (!idx.length) return null;
    var smp = idx.filter(function (_, k) { return k % 3 === 0; });
    // k-medias++ (determinista: arranca en la mediana)
    var c0 = smp[smp.length >> 1], cents = [[L[c0 * 3], L[c0 * 3 + 1], L[c0 * 3 + 2]]], dist = new Float32Array(smp.length).fill(1e9);
    while (cents.length < K) {
      var best = -1, bi = smp[0], cq = cents[cents.length - 1];
      for (j = 0; j < smp.length; j++) { i = smp[j]; var dd = (L[i * 3] - cq[0]) * (L[i * 3] - cq[0]) + (L[i * 3 + 1] - cq[1]) * (L[i * 3 + 1] - cq[1]) + (L[i * 3 + 2] - cq[2]) * (L[i * 3 + 2] - cq[2]); if (dd < dist[j]) dist[j] = dd; if (dist[j] > best) { best = dist[j]; bi = i; } }
      if (best < 4) break; cents.push([L[bi * 3], L[bi * 3 + 1], L[bi * 3 + 2]]);
    }
    K = cents.length;
    function near(i) { var b = 0, bd = 1e12; for (var c = 0; c < K; c++) { var e = cents[c], dd = (L[i * 3] - e[0]) * (L[i * 3] - e[0]) + (L[i * 3 + 1] - e[1]) * (L[i * 3 + 1] - e[1]) + (L[i * 3 + 2] - e[2]) * (L[i * 3 + 2] - e[2]); if (dd < bd) { bd = dd; b = c; } } return b; }
    for (var it = 0; it < 7; it++) {
      var sum = cents.map(function () { return [0, 0, 0, 0]; });
      for (j = 0; j < smp.length; j++) { i = smp[j]; var s = sum[near(i)]; s[0] += L[i * 3]; s[1] += L[i * 3 + 1]; s[2] += L[i * 3 + 2]; s[3]++; }
      cents = cents.map(function (e, c) { return sum[c][3] ? [sum[c][0] / sum[c][3], sum[c][1] / sum[c][3], sum[c][2] / sum[c][3]] : e; });
    }
    var as = new Int16Array(n).fill(-1), rgb = cents.map(function () { return [0, 0, 0, 0]; });
    for (j = 0; j < idx.length; j++) { i = idx[j]; var c = near(i); as[i] = c; rgb[c][0] += d[i * 4]; rgb[c][1] += d[i * 4 + 1]; rgb[c][2] += d[i * 4 + 2]; rgb[c][3]++; }
    return { as: as, K: K, rgb: rgb.map(function (v) { return v[3] ? [Math.round(v[0] / v[3]), Math.round(v[1] / v[3]), Math.round(v[2] / v[3]), v[3]] : [0, 0, 0, 0]; }) };
  }
  function moda(as, w, h, passes) {
    for (var p = 0; p < passes; p++) {
      var a2 = as.slice(), cnt = new Int16Array(64);
      for (var y = 1; y < h - 1; y++) for (var x = 1; x < w - 1; x++) {
        var i = y * w + x; if (as[i] < 0) continue; var bm = as[i], bc = 0, seen = [];
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { var v = as[i + dy * w + dx]; if (v < 0) continue; if (!cnt[v]) seen.push(v); cnt[v]++; if (cnt[v] > bc) { bc = cnt[v]; bm = v; } }
        if (bc >= 5) a2[i] = bm; for (var k = 0; k < seen.length; k++) cnt[seen[k]] = 0;
      }
      as.set(a2);
    }
  }
  function hex(c) { return '#' + c.slice(0, 3).map(function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }

  function trazarCanvas(R, opts) {
    var IT = global.ImageTracer; if (!IT) throw new Error('ImageTracer no disponible');
    opts = opts || {};
    var cv = R.canvas, W0 = Math.min(opts.ancho || 900, cv.width), h0 = Math.max(8, Math.round(cv.height * W0 / cv.width));
    var c = document.createElement('canvas'); c.width = W0; c.height = h0; var g = c.getContext('2d'); g.drawImage(cv, 0, 0, W0, h0);
    var im0 = g.getImageData(0, 0, W0, h0), d0 = im0.data;
    azul(d0, W0 * h0); g.putImageData(im0, 0, 0);
    var cut = columnas(d0, W0, h0);
    // recorte a la construcción principal y al alto útil
    var ya = h0; for (var yy = 0; yy < h0 && ya === h0; yy++) for (var xx = cut[0]; xx <= cut[1]; xx++) if (d0[(yy * W0 + xx) * 4 + 3] > 127) { ya = yy; break; }
    var w = cut[1] - cut[0] + 1, h = h0 - ya; if (h < 8) { ya = 0; h = h0; }
    var id = g.getImageData(cut[0], ya, w, h), d = id.data, n = w * h;
    bilateral(d, w, h, 3);
    azul(d, n); var i;
    // islas sueltas (restos de nubes, cables, hojas) fuera del cuerpo principal: transparentes
    (function () {
      var lab = new Int32Array(n).fill(-1), sizes = [], st = [], tot = 0, k, q;
      for (var s0 = 0; s0 < n; s0++) {
        if (d[s0 * 4 + 3] < 128 || lab[s0] >= 0) continue;
        var id2 = sizes.length, sz = 0; lab[s0] = id2; st.push(s0);
        while (st.length) { q = st.pop(); sz++; var qx = q % w, qy = (q / w) | 0;
          if (qx > 0 && lab[q - 1] < 0 && d[(q - 1) * 4 + 3] >= 128) { lab[q - 1] = id2; st.push(q - 1); }
          if (qx < w - 1 && lab[q + 1] < 0 && d[(q + 1) * 4 + 3] >= 128) { lab[q + 1] = id2; st.push(q + 1); }
          if (qy > 0 && lab[q - w] < 0 && d[(q - w) * 4 + 3] >= 128) { lab[q - w] = id2; st.push(q - w); }
          if (qy < h - 1 && lab[q + w] < 0 && d[(q + w) * 4 + 3] >= 128) { lab[q + w] = id2; st.push(q + w); } }
        sizes.push(sz); tot += sz;
      }
      var big = Math.max.apply(null, sizes.concat([0]));
      for (k = 0; k < n; k++) if (lab[k] >= 0 && sizes[lab[k]] < Math.max(tot * 0.004, big * 0.01)) d[k * 4 + 3] = 0;
    })();
    var P = paleta(d, n, opts.colores || 22); if (!P) throw new Error('sin construcción');
    moda(P.as, w, h, 4);
    var pal = P.rgb.map(function (v) { return { r: v[0], g: v[1], b: v[2], a: 255 }; }); pal.push({ r: 0, g: 0, b: 0, a: 0 });
    var q = new ImageData(w, h);
    for (i = 0; i < n; i++) { var pc = P.as[i] < 0 ? pal[P.K] : pal[P.as[i]]; q.data[i * 4] = pc.r; q.data[i * 4 + 1] = pc.g; q.data[i * 4 + 2] = pc.b; q.data[i * 4 + 3] = pc.a; }
    var o = { pal: pal, colorquantcycles: 1, ltres: 0.5, qtres: 0.5, pathomit: 8, rightangleenhance: true, linefilter: true, strokewidth: 0, roundcoords: 1, blurradius: 0, scale: 1 };
    var td = IT.imagedataToTracedata(q, o), body = [], npath = 0;
    // de la mancha más grande a la más chica: los detalles quedan encima
    var order = td.layers.map(function (_, k) { return k; }).filter(function (k) { return td.palette[k].a > 0; }).sort(function (a, b) { return (P.rgb[b] ? P.rgb[b][3] : 0) - (P.rgb[a] ? P.rgb[a][3] : 0); });
    order.forEach(function (k) {
      var ps = []; for (var j = 0; j < td.layers[k].length; j++) { var s = IT.svgpathstring(td, k, j, o); if (s) { ps.push(s.replace(/ (fill|stroke|stroke-width|opacity)="[^"]*"/g, '')); npath++; } }
      if (ps.length) body.push('<g fill="' + hex(P.rgb[k]) + '">' + ps.join('') + '</g>');
    });
    // silueta para el 3D: altura por columna (0 = pie, 1 = punto más alto)
    var prof = new Float32Array(w);
    for (var x = 0; x < w; x++) { var t = 0; while (t < h && P.as[t * w + x] < 0) t++; prof[x] = (h - t) / h; }
    // tono de muro: el color claro más abundante
    var muro = P.rgb.filter(function (v) { var l = (v[0] + v[1] + v[2]) / 3; return v[3] && l > 95 && l < 238 && !veg(v[0], v[1], v[2]); }).sort(function (a, b) { return b[3] - a[3]; })[0];
    return { w: w, h: h, aspect: h / w, body: body.join(''), paths: npath, colores: P.rgb.filter(function (v) { return v[3]; }).map(hex), prof: prof, muro: muro ? hex(muro) : (R.muro || '#CFC8BC') };
  }

  // Lienzo raster del vector (para texturas 3D): mismo dibujo, alfa fuera de la silueta
  function lienzo(v, ancho) {
    if (v.canvas) return Promise.resolve(v.canvas);
    var W = ancho || 1600, H = Math.round(W * v.aspect);
    var src = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + v.w + ' ' + v.h + '" preserveAspectRatio="none" shape-rendering="geometricPrecision">' + v.body.replace(/<g fill="(#[0-9a-f]{6})">/g, '<g fill="$1" stroke="$1" stroke-width="1.1" stroke-linejoin="round">') + '</svg>';
    return new Promise(function (ok) {
      var url = URL.createObjectURL(new Blob([src], { type: 'image/svg+xml' })), img = new Image();
      img.onload = function () { var c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(img, 0, 0, W, H); URL.revokeObjectURL(url); v.canvas = c; ok(c); };
      img.onerror = function () { URL.revokeObjectURL(url); ok(null); };
      img.src = url;
    });
  }

  function keyOf(src) { var h = 2166136261, n = src.length, step = Math.max(1, Math.floor(n / 4000)); for (var i = 0; i < n; i += step) { h ^= src.charCodeAt(i); h = Math.imul(h, 16777619); } return n + ':' + (h >>> 0); }
  function trazar(src) {
    if (!src || !MF()) return Promise.resolve(null);
    var k = keyOf(src); if (cache[k]) return Promise.resolve(cache[k]); if (pend[k]) return pend[k];
    pend[k] = MF().recorte(src).then(function (R) {
      if (!R) return null;
      return new Promise(function (ok) { setTimeout(ok, 16); }).then(function () {
        var v = trazarCanvas(R, { ancho: Math.min(screen.width, screen.height) < 700 ? 720 : 900 });
        return lienzo(v).then(function (cv) {
          // misma forma que la piel fotográfica de RinovaModeloFoto: el 3D toma alturas de su silueta
          v.piel = cv ? { canvas: cv, cw: cv.width, ch: cv.height, aspect: v.aspect, prof: v.prof, muro: v.muro, tono: v.muro, vector: true } : null;
          return v;
        });
      });
    }).then(function (v) { delete pend[k]; if (v) { v.key = k; cache[k] = v; } return v; }, function (e) { delete pend[k]; if (global.console) console.warn('Vector de la foto:', e); return null; });
    return pend[k];
  }
  function listo(src) { return src ? cache[keyOf(src)] || null : null; }

  /* <svg> anidado con el alzado vectorial. o: {x, y, w, h, modo:'color'|'linea', hora, id} */
  function grupo(v, o) {
    o = o || {}; var id = o.id || 'vf', line = o.modo === 'linea', hora = o.hora || 'dia';
    var MAT = hora === 'noche' ? '0.42 0 0 0 0.02  0 0.42 0 0 0.04  0 0 0.55 0 0.09  0 0 0 1 0' : hora === 'tarde' ? '1.05 0.05 0 0 0.03  0 0.96 0.03 0 0.015  0 0 0.82 0 0  0 0 0 1 0' : null;
    var body = line ? v.body.replace(/<g fill="#[0-9a-f]{6}">/g, '<g fill="#FFFFFF">') : v.body;
    var stroke = line ? ' stroke="#2B3340" stroke-width="0.55" stroke-linejoin="round"' : ' stroke="#1E2430" stroke-opacity="0.22" stroke-width="0.4" stroke-linejoin="round"';
    return (MAT && !line ? '<defs><filter id="' + id + 'vt" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="' + MAT + '"/></filter></defs>' : '') +
      '<svg data-cad-layer="A-FACHADA-FOTO" x="' + (+o.x || 0).toFixed(1) + '" y="' + (+o.y || 0).toFixed(1) + '" width="' + (+o.w).toFixed(1) + '" height="' + (+o.h).toFixed(1) + '" viewBox="0 0 ' + v.w + ' ' + v.h + '" preserveAspectRatio="none" overflow="visible">' +
      '<g' + stroke + (MAT && !line ? ' filter="url(#' + id + 'vt)"' : '') + '>' + body + '</g></svg>';
  }

  global.RinovaVectorFoto = { trazar: trazar, listo: listo, grupo: grupo, lienzo: lienzo, _trazarCanvas: trazarCanvas };
})(window);
