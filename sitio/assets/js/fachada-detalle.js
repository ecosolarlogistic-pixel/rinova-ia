/* RINOVAIA — Fachada detallada desde la foto de una construcción real.
   El usuario sube la foto de un edificio existente (iglesia, hotel, edificio histórico…). Se lee su composición
   en «cuerpos» verticales de izquierda a derecha (torres, naves, alas, cuerpo central) con su altura, remate
   (aguja, hastial, cúpula, frontón, campanario), niveles, vanos (ojival, medio punto, recto), rosetón y portal,
   y se dibuja un alzado detallado con cotas, ejes y niveles para desarrollar los planos del proyecto.
   Sin IA la lectura la hace el navegador (perfil contra el cielo, colores y vanos); con la función rinova-ia
   desplegada (acción «fachada_detallada») Claude la afina. Todo se puede corregir a mano. */
(function (global) {
  'use strict';

  var ESTILOS = {
    neogotico: { n: 'Neogótico', d: 'Arcos ojivales, rosetón, agujas, pináculos y contrafuertes', vano: 'ojival' },
    neoclasico: { n: 'Neoclásico', d: 'Simetría, pilastras, frontón triangular y cúpula', vano: 'medio_punto' },
    colonial: { n: 'Colonial / barroco', d: 'Cantera, torres campanario con cupulín y portada labrada', vano: 'medio_punto' },
    moderno: { n: 'Contemporáneo', d: 'Volúmenes limpios, ventanales y remates planos', vano: 'recto' },
    artdeco: { n: 'Art déco', d: 'Escalonamientos verticales, franjas y remates escalonados', vano: 'recto' }
  };
  var REMATES = { plano: 'Plano / pretil', hastial: 'Hastial (piñón triangular)', aguja: 'Torre con aguja', campanario: 'Campanario con cupulín', cupula: 'Cúpula', fronton: 'Frontón', piramide: 'Cubierta a cuatro aguas', escalonado: 'Escalonado', escultura: 'Escultura sobre pedestal' };
  var VANOS = { ojival: 'Ojival (arco apuntado)', medio_punto: 'Medio punto', recto: 'Recto / adintelado' };
  var TIPOS_OK = ['casa', 'deptos', 'comercial', 'bodega', 'iglesia', 'hotel', 'monumento', 'oficinas', 'escuela', 'clinica', 'restaurante', 'gimnasio', 'mixto'];
  // Arquitectura contemporánea: patrón de la estructura expuesta sobre el muro cortina
  var DIAGONALES = { ninguna: 'Sin diagonales', zigzag: 'Zigzag (V invertidas)', x: 'Cruces en X', rombos: 'Rombos (doble zigzag)' };

  function r2(n) { return Math.round(n * 100) / 100; }
  function f(n) { return (Math.round(n * 10) / 10).toString(); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function isHex(c) { return typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c); }
  function clamp(v, a, b, d) { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; }
  function shade(hex, pct) {
    var n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(function (v) { v = pct < 0 ? v * (1 + pct / 100) : v + (255 - v) * pct / 100; return Math.max(0, Math.min(255, Math.round(v))); });
    return '#' + c.map(function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join('');
  }
  function nm(n) { return (Math.round(n * 100) / 100).toFixed(2); }

  /* ---------- Normalización ---------- */
  function normCuerpo(c, est) {
    c = Object.assign({}, c || {});
    return {
      ancho: Math.max(0.02, +c.ancho || 0.2),
      alto: clamp(c.alto, 3, 120, 12),
      mat: c.mat === 'acento' ? 'acento' : 'muro',
      niveles: Math.round(clamp(c.niveles, 1, 30, 2)),
      vanos: Math.round(clamp(c.vanos, 0, 12, 2)),
      vano: VANOS[c.vano] ? c.vano : ESTILOS[est].vano,
      remate: REMATES[c.remate] ? c.remate : 'plano',
      remateAlto: clamp(c.remateAlto, 0, 120, 0),
      roseton: !!c.roseton, portal: !!c.portal, reloj: !!c.reloj, torre: !!c.torre || c.remate === 'aguja' || c.remate === 'campanario',
      // Arco pasante (arco triunfal, puerta de ciudad): vano abierto de lado a lado; tableros: paneles lisos enmarcados en lugar de ventanas
      arco: !!c.arco, arcoAlto: clamp(c.arcoAlto, 0, 100, 0), arcoAncho: clamp(c.arcoAncho, 0.2, 0.95, 0.6), tableros: !!c.tableros,
      // Ventanal gótico: luces (lancetas) dentro de un mismo arco con tracería en la cabeza; gablete (wimperga) encima
      luces: Math.round(clamp(c.luces, 1, 6, 1)), wimperga: !!c.wimperga,
      // Dónde va el color de acento: todo el cuerpo o solo el remate (p. ej. hastiales rosas sobre muros blancos)
      acentoEn: c.acentoEn === 'remate' ? 'remate' : 'cuerpo',
      // Muro cortina (vidrio continuo con perfilería y franjas de losa) y estructura diagonal expuesta encima
      cortina: !!c.cortina, diagonal: DIAGONALES[c.diagonal] ? c.diagonal : 'ninguna', modDiag: Math.round(clamp(c.modDiag, 0, 24, 0))
    };
  }
  function normalize(fd) {
    fd = Object.assign({}, fd || {});
    fd.estilo = ESTILOS[fd.estilo] ? fd.estilo : 'neogotico';
    fd.tipo = TIPOS_OK.indexOf(fd.tipo) > -1 ? fd.tipo : 'iglesia';
    fd.ancho = clamp(fd.ancho, 6, 200, 40);
    var C = fd.colores || {};
    fd.colores = {
      muro: isHex(C.muro) ? C.muro : '#C9C6BF', acento: isHex(C.acento) ? C.acento : '#E6C7C1', moldura: isHex(C.moldura) ? C.moldura : '#ECE8DF',
      cubierta: isHex(C.cubierta) ? C.cubierta : '#5F6873', vitral: isHex(C.vitral) ? C.vitral : '#2D4767', puerta: isHex(C.puerta) ? C.puerta : '#5B3A22',
      estructura: isHex(C.estructura) ? C.estructura : '#7A828C'
    };
    // Planta baja abierta sobre columnas (pilotis, estacionamiento bajo el edificio), escalera al frente y letrero o rótulo
    fd.pbAbierta = !!fd.pbAbierta; fd.pbAlto = clamp(fd.pbAlto, 2.6, 9, 4.5); fd.columnasPB = Math.round(clamp(fd.columnasPB, 0, 40, 0));
    fd.escalera = ['central', 'izquierda', 'derecha'].indexOf(fd.escalera) > -1 ? fd.escalera : 'ninguna';
    var LT = fd.letrero && typeof fd.letrero === 'object' ? fd.letrero : {};
    fd.letrero = String(LT.texto || '').trim() ? { texto: String(LT.texto).trim().slice(0, 28), color: isHex(LT.color) ? LT.color : '#FFFFFF', pos: ['izquierda', 'centro', 'derecha'].indexOf(LT.pos) > -1 ? LT.pos : 'centro' } : null;
    var L = (Array.isArray(fd.cuerpos) ? fd.cuerpos : []).filter(Boolean).slice(0, 15).map(function (c) { return normCuerpo(c, fd.estilo); });
    if (!L.length) L = [normCuerpo({ ancho: 1, alto: 14, niveles: 2, vanos: 3, remate: 'hastial', remateAlto: 6, portal: true, roseton: true }, fd.estilo)];
    var t = L.reduce(function (a, c) { return a + c.ancho; }, 0);
    L.forEach(function (c) { c.ancho = Math.round(c.ancho / t * 1000) / 1000; });
    if (!L.some(function (c) { return c.portal || c.arco; })) { // el portal va en el cuerpo más ancho cerca del centro
      var best = 0, bs = -1, x = 0;
      L.forEach(function (c, i) { var cx = x + c.ancho / 2, sc = c.ancho - Math.abs(cx - 0.5) * 0.8; if (!c.torre && sc > bs) { bs = sc; best = i; } x += c.ancho; });
      L[best].portal = true;
    }
    fd.cuerpos = L;
    ['contrafuertes', 'pinaculos', 'cruz', 'basamento', 'escalinata', 'balaustrada'].forEach(function (k) { fd[k] = fd[k] === undefined ? defaultsFor(fd.estilo)[k] : !!fd[k]; });
    fd.jarrones = !!fd.jarrones; fd.friso = !!fd.friso;
    if (L.some(function (c) { return c.cortina; })) fd.basamento = fd.basamento && !fd.pbAbierta;
    L.forEach(function (c) { if (c.arco) { c.niveles = 1; if (!c.arcoAlto) c.arcoAlto = Math.round(c.alto * 0.62 * 10) / 10; c.arcoAlto = Math.min(c.arcoAlto, c.alto - 1.5); } });
    fd.descripcion = String(fd.descripcion || '').slice(0, 400);
    fd.fondo = +fd.fondo > 3 ? clamp(fd.fondo, 4, 300, null) : null;
    fd.edificio = String(fd.edificio || '').slice(0, 120);
    fd.notas = Array.isArray(fd.notas) ? fd.notas.slice(0, 8).map(String) : [];
    fd.by = fd.by || 'lectura en el navegador';
    fd.on = fd.on !== false;
    return fd;
  }
  function defaultsFor(est) {
    var g = est === 'neogotico', c = est === 'colonial', n = est === 'neoclasico';
    return { contrafuertes: g, pinaculos: g, cruz: g || c, basamento: true, escalinata: g || c || n, balaustrada: n || c };
  }

  /* ---------- Geometría: cuerpos en metros (x desde la izquierda, y hacia arriba) ---------- */
  function geom(fd) {
    var W = fd.ancho, x = 0, out = [];
    fd.cuerpos.forEach(function (c, i) {
      var w = c.ancho * W, top = c.alto, apex = top + remH(c, w);
      out.push(Object.assign({}, c, { i: i, x0: x, x1: x + w, w: w, top: top, apex: apex }));
      x += w;
    });
    out[out.length - 1].x1 = W;
    return out;
  }
  function remH(c, w) {
    if (c.remate === 'plano') return c.remateAlto || 1.0;
    if (c.remateAlto > 0) return c.remateAlto;
    return { hastial: w * 0.45, aguja: w * 2.4, campanario: w * 1.4, cupula: w * 0.9, fronton: w * 0.2, piramide: w * 0.35, escalonado: w * 0.4 }[c.remate] || 1;
  }

  /* ---------- Dibujo ---------- */
  function archPath(X, Yb, Wd, Hh, tipo, s) {
    // X, Yb en px (esquina inferior izquierda), Wd, Hh en px; devuelve un path cerrado
    var r, ys;
    if (tipo === 'ojival') { r = Wd * 0.85; var rise = Math.sqrt(r * r - Math.pow(r - Wd / 2, 2)); ys = Yb - Math.max(Hh - rise, Hh * 0.35);
      return 'M' + f(X) + ' ' + f(Yb) + 'V' + f(ys) + 'A' + f(r) + ' ' + f(r) + ' 0 0 1 ' + f(X + Wd / 2) + ' ' + f(ys - rise) + 'A' + f(r) + ' ' + f(r) + ' 0 0 1 ' + f(X + Wd) + ' ' + f(ys) + 'V' + f(Yb) + 'Z'; }
    if (tipo === 'medio_punto') { r = Wd / 2; ys = Yb - Math.max(Hh - r, Hh * 0.3);
      return 'M' + f(X) + ' ' + f(Yb) + 'V' + f(ys) + 'A' + f(r) + ' ' + f(r) + ' 0 0 1 ' + f(X + Wd) + ' ' + f(ys) + 'V' + f(Yb) + 'Z'; }
    return 'M' + f(X) + ' ' + f(Yb) + 'V' + f(Yb - Hh) + 'H' + f(X + Wd) + 'V' + f(Yb) + 'Z';
  }

  function svg(fd, opts) {
    fd = normalize(fd); opts = opts || {};
    var VW = opts.width || 1600, VH = opts.height || 1000, line = opts.modo === 'linea', id = opts.id || 'fd';
    var tex = !!opts.textura, esc0 = opts.escena || null, hora = esc0 ? esc0.hora || 'dia' : 'dia', cot = opts.cotas !== false && !tex && !esc0;
    var G = geom(fd), W = fd.ancho, Hmax = Math.max.apply(null, G.map(function (c) { return c.apex; })) + (fd.cruz ? 2.2 : 0.6);
    // Propuesta fotorrealista: la construcción es la foto recortada (cielo transparente) y la escena se dibuja alrededor
    // Alzado vectorial fiel a la foto (RinovaVectorFoto): sustituye a los cuerpos dibujados en la propuesta y en la lámina con cotas
    var FOTO = opts.escena && opts.escena.foto && (opts.escena.foto.href || opts.escena.foto.vec) ? opts.escena.foto : opts.foto && opts.foto.vec ? opts.foto : null, HF = FOTO ? W * FOTO.aspect : 0;
    if (FOTO && FOTO.vec) { // cotas y niveles a la altura real del vector: cuerpos escalados a su silueta
      var ap0 = Math.max.apply(null, G.map(function (c) { return c.apex; })), kH = HF / ap0;
      if (kH > 0.35 && kH < 3) G.forEach(function (c) { c.top *= kH; c.apex *= kH; if (c.arcoAlto) c.arcoAlto *= kH; });
      Hmax = HF + 0.6;
    } else if (FOTO) Hmax = Math.max(HF + 0.6, Math.min(Hmax, HF * 1.15));
    // textura: el lienzo mide exactamente el frente × la altura (opts.ppm píxeles por metro), sin fondo, para el 3D
    if (tex) { var ppm = opts.ppm || 16; VW = Math.round(W * ppm); VH = Math.round(Hmax * ppm); }
    var mL = tex ? 0 : cot ? 120 : esc0 ? VW * 0.13 : 40, mR = tex ? 0 : cot ? 230 : esc0 ? VW * 0.13 : 40, mT = tex ? 0 : cot ? 70 : 30, mB = tex ? 0 : cot ? 150 : esc0 ? VH * 0.12 : 50;
    var s = Math.min((VW - mL - mR) / W, (VH - mT - mB) / Hmax), ox = mL + ((VW - mL - mR) - W * s) / 2, oy = VH - mB;
    function X(x) { return ox + x * s; } function Y(y) { return oy - y * s; }
    var C = fd.colores, INK = '#1E2430', THIN = line ? '#3A4352' : 'rgba(30,36,48,.55)', SW = Math.max(0.6, s * 0.035);
    function fill(c) { return line ? '#FFFFFF' : c; }
    var muro = function (c) { return fill(c.mat === 'acento' && c.acentoEn !== 'remate' ? C.acento : C.muro); };
    var remC = function (c) { return fill(c.mat === 'acento' ? C.acento : C.muro); };
    var o = [], marks = [];
    o.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + VW + ' ' + VH + '" font-family="Inter, Arial, sans-serif" role="img" aria-label="Fachada principal detallada">');
    var SKY = hora === 'noche' ? ['#0B1526', '#24324A'] : hora === 'tarde' ? ['#6F86B8', '#F4B88A'] : ['#BFD7EE', '#F3F6F9'];
    o.push('<defs><linearGradient id="' + id + 'sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + SKY[0] + '"/><stop offset="1" stop-color="' + SKY[1] + '"/></linearGradient>' +
      '<linearGradient id="' + id + 'gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + shade(C.vitral, 18) + '"/><stop offset="1" stop-color="' + shade(C.vitral, -25) + '"/></linearGradient>' +
      '<pattern id="' + id + 'hx" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#9AA3AF" stroke-width=".7"/></pattern></defs>');
    if (!tex) {
      o.push('<rect width="' + VW + '" height="' + VH + '" fill="' + (line ? '#FFFFFF' : 'url(#' + id + 'sky)') + '"/>');
      if (esc0 && hora !== 'noche') o.push('<circle cx="' + f(VW * (hora === 'tarde' ? 0.86 : 0.8)) + '" cy="' + f(VH * (hora === 'tarde' ? 0.42 : 0.14)) + '" r="' + f(VH * 0.05) + '" fill="' + (hora === 'tarde' ? '#FFD9A0' : '#FFF8E1') + '" opacity=".85"/>');
      // Terreno
      o.push('<rect x="0" y="' + f(oy) + '" width="' + VW + '" height="' + f(VH - oy) + '" fill="' + (line ? '#FFFFFF' : esc0 ? (hora === 'noche' ? '#2A2F38' : '#CFCBC2') : '#D9D6CF') + '"/>');
      o.push('<line x1="' + f(X(-2)) + '" y1="' + f(oy) + '" x2="' + f(X(W + 2)) + '" y2="' + f(oy) + '" stroke="' + INK + '" stroke-width="' + f(SW * 2.2) + '"/>');
    }
    if (line) o.push('<rect x="' + f(X(-2)) + '" y="' + f(oy) + '" width="' + f((W + 4) * s) + '" height="' + f(Math.min(14, VH - oy - 2)) + '" fill="url(#' + id + 'hx)"/>');

    var vit = line ? '#E9EEF4' : 'url(#' + id + 'gl)', trim = fill(C.moldura), roofC = fill(C.cubierta);
    function win(xm, yb, wm, hm, tipo, gothic) { // vano en metros
      var Xp = X(xm), Yb = Y(yb), Wp = wm * s, Hp = hm * s, fr = Math.max(1.2, wm * s * 0.09);
      o.push('<path d="' + archPath(Xp - fr, Yb, Wp + 2 * fr, Hp + fr, tipo) + '" fill="' + trim + '" stroke="' + THIN + '" stroke-width="' + f(SW) + '"/>');
      o.push('<path d="' + archPath(Xp, Yb, Wp, Hp, tipo) + '" fill="' + vit + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
      // Tracería: parteluz y óculo en ojivales anchas; travesaños de plomo en vitral
      var lead = line ? THIN : 'rgba(255,255,255,.35)';
      if (Wp > 10) o.push('<line x1="' + f(Xp + Wp / 2) + '" y1="' + f(Yb) + '" x2="' + f(Xp + Wp / 2) + '" y2="' + f(Yb - Hp * (tipo === 'recto' ? 1 : 0.72)) + '" stroke="' + (line ? INK : trim) + '" stroke-width="' + f(Math.max(1, Wp * 0.06)) + '"/>');
      if (gothic && tipo === 'ojival' && Wp > 16) o.push('<circle cx="' + f(Xp + Wp / 2) + '" cy="' + f(Yb - Hp * 0.8) + '" r="' + f(Wp * 0.16) + '" fill="none" stroke="' + (line ? INK : trim) + '" stroke-width="' + f(Math.max(1, Wp * 0.04)) + '"/>');
      for (var k = 1; k < 5 && Hp > 30; k++) o.push('<line x1="' + f(Xp + 1) + '" y1="' + f(Yb - Hp * k / 5 * 0.75) + '" x2="' + f(Xp + Wp - 1) + '" y2="' + f(Yb - Hp * k / 5 * 0.75) + '" stroke="' + lead + '" stroke-width=".7"/>');
    }
    // Ventanal gótico: arco mayor de cantera con n lancetas, óculos de tracería en la cabeza y, si lleva, gablete encima
    function winG(xm, yb, wm, hm, tipo, n, wimp) {
      var Xp = X(xm), Yb = Y(yb), Wp = wm * s, Hp = hm * s, fr = Math.max(1.2, Wp * 0.06), st = line ? INK : trim;
      o.push('<path d="' + archPath(Xp - fr, Yb, Wp + 2 * fr, Hp + fr, tipo) + '" fill="' + trim + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
      o.push('<path d="' + archPath(Xp, Yb, Wp, Hp, tipo) + '" fill="' + (line ? '#FFFFFF' : shade(C.moldura, -6)) + '" stroke="' + INK + '" stroke-width="' + f(SW * 0.9) + '"/>');
      var mu = Math.max(1, Wp * 0.05), lw = (Wp - mu * (n + 1)) / n, lh = Hp * (tipo === 'recto' ? 0.94 : 0.66);
      for (var k = 0; k < n; k++) {
        var lx = Xp + mu + k * (lw + mu);
        o.push('<path d="' + archPath(lx, Yb - mu * 0.6, lw, lh, tipo === 'recto' ? 'recto' : tipo) + '" fill="' + vit + '" stroke="' + INK + '" stroke-width="' + f(SW * 0.7) + '"/>');
        for (var t = 1; t < 4 && lh > 40; t++) o.push('<line x1="' + f(lx + 0.8) + '" y1="' + f(Yb - lh * t / 4 * 0.8) + '" x2="' + f(lx + lw - 0.8) + '" y2="' + f(Yb - lh * t / 4 * 0.8) + '" stroke="' + (line ? THIN : 'rgba(255,255,255,.3)') + '" stroke-width=".6"/>');
      }
      if (tipo !== 'recto') { // tracería de la cabeza: óculo mayor y menores entre lancetas
        var hy = Yb - lh - (Hp - lh) * 0.42, R = Math.min(Wp * (n > 2 ? 0.2 : 0.24), (Hp - lh) * 0.34);
        if (R > 1.5) {
          o.push('<circle cx="' + f(Xp + Wp / 2) + '" cy="' + f(hy) + '" r="' + f(R) + '" fill="' + vit + '" stroke="' + INK + '" stroke-width="' + f(SW * 0.7) + '"/>');
          for (k = 0; k < 4; k++) { var a = k / 4 * Math.PI * 2 + Math.PI / 4; o.push('<circle cx="' + f(Xp + Wp / 2 + Math.cos(a) * R * 0.45) + '" cy="' + f(hy + Math.sin(a) * R * 0.45) + '" r="' + f(R * 0.42) + '" fill="none" stroke="' + st + '" stroke-width="' + f(Math.max(0.6, R * 0.08)) + '"/>'); }
          if (n > 2) for (k = 1; k < n; k++) { var ox2 = Xp + mu / 2 + k * (lw + mu); o.push('<circle cx="' + f(ox2) + '" cy="' + f(Yb - lh - R * 0.55) + '" r="' + f(R * 0.42) + '" fill="' + vit + '" stroke="' + INK + '" stroke-width="' + f(SW * 0.6) + '"/>'); }
        }
      }
      if (wimp) { // gablete con crestería y florón
        var ya = Yb - Hp - fr, gh = Math.min(Wp * 0.75, Hp * 0.3), gx0 = Xp - fr, gx1 = Xp + Wp + fr, ys = Yb - Hp * 0.6, ap = ya - gh;
        o.push('<path d="M' + f(gx0) + ' ' + f(ys) + 'L' + f(Xp + Wp / 2) + ' ' + f(ap) + 'L' + f(gx1) + ' ' + f(ys) + '" fill="none" stroke="' + INK + '" stroke-width="' + f(SW * 1.1) + '"/>');
        for (k = 1; k < 4; k++) { var tt = k / 4, cy2 = ys + (ap - ys) * tt; o.push('<circle cx="' + f(gx0 + (Xp + Wp / 2 - gx0) * tt - SW) + '" cy="' + f(cy2) + '" r="' + f(Math.max(0.8, SW * 1.1)) + '" fill="' + st + '" stroke="' + INK + '" stroke-width="' + f(SW * 0.4) + '"/><circle cx="' + f(gx1 - (gx1 - Xp - Wp / 2) * tt + SW) + '" cy="' + f(cy2) + '" r="' + f(Math.max(0.8, SW * 1.1)) + '" fill="' + st + '" stroke="' + INK + '" stroke-width="' + f(SW * 0.4) + '"/>'); }
        o.push('<path d="M' + f(Xp + Wp / 2) + ' ' + f(ap) + 'l' + f(-SW * 1.6) + ' ' + f(-SW * 1.2) + 'l' + f(SW * 1.6) + ' ' + f(-SW * 4) + 'l' + f(SW * 1.6) + ' ' + f(SW * 4) + 'Z" fill="' + st + '" stroke="' + INK + '" stroke-width="' + f(SW * 0.5) + '"/>');
      }
    }
    // Muro cortina contemporáneo: marco del color del muro, franjas de losa, vidrio con perfilería, estructura diagonal
    // expuesta (zigzag, X o rombos), planta baja abierta con columnas, escalera al frente y acceso de vidrio
    function cortina(c) {
      var x0 = c.x0, x1 = c.x1, w = c.w, top = c.top, frameC = fill(C.muro), est = line ? INK : C.estructura;
      var pb = fd.pbAbierta ? Math.min(fd.pbAlto, top * 0.45) : 0, nUp = Math.max(1, c.niveles - (fd.pbAbierta ? 1 : 0)), lh = (top - pb) / nUp;
      var side = Math.min(0.45, w * 0.04), slab = Math.min(0.75, lh * 0.14), mull = line ? THIN : 'rgba(10,14,20,.55)';
      for (var l = 0; l < nUp; l++) {
        var yb = pb + l * lh, gy0 = yb + slab, gy1 = yb + lh;
        o.push('<rect x="' + f(X(x0 + side)) + '" y="' + f(Y(gy1)) + '" width="' + f((w - 2 * side) * s) + '" height="' + f((gy1 - gy0) * s) + '" fill="' + vit + '" stroke="' + INK + '" stroke-width="' + f(SW * 0.8) + '"/>');
        if (!line) o.push('<path d="M' + f(X(x0 + side)) + ' ' + f(Y(gy0 + (gy1 - gy0) * 0.35)) + 'L' + f(X(x0 + side + (w - 2 * side) * 0.55)) + ' ' + f(Y(gy1)) + 'H' + f(X(x0 + side + (w - 2 * side) * 0.75)) + 'L' + f(X(x0 + side)) + ' ' + f(Y(gy0 + (gy1 - gy0) * 0.05)) + 'Z" fill="rgba(255,255,255,.07)"/>');
        var nm2 = Math.max(2, Math.round((w - 2 * side) / 1.5));
        for (var m = 1; m < nm2; m++) { var mx = x0 + side + (w - 2 * side) * m / nm2; o.push('<line x1="' + f(X(mx)) + '" y1="' + f(Y(gy0)) + '" x2="' + f(X(mx)) + '" y2="' + f(Y(gy1)) + '" stroke="' + mull + '" stroke-width="' + f(Math.max(0.7, 0.06 * s)) + '"/>'); }
        [0.38, 0.72].forEach(function (tq) { if (gy1 - gy0 > 3.2 || tq < 0.5) o.push('<line x1="' + f(X(x0 + side)) + '" y1="' + f(Y(gy0 + (gy1 - gy0) * tq)) + '" x2="' + f(X(x1 - side)) + '" y2="' + f(Y(gy0 + (gy1 - gy0) * tq)) + '" stroke="' + mull + '" stroke-width="' + f(Math.max(0.7, 0.05 * s)) + '"/>'); });
        o.push('<rect x="' + f(X(x0)) + '" y="' + f(Y(gy0)) + '" width="' + f(w * s) + '" height="' + f(slab * s) + '" fill="' + frameC + '" stroke="' + INK + '" stroke-width="' + f(SW * 0.8) + '"/>');
      }
      // Estructura diagonal expuesta: el trazo principal en el color de la estructura y, detrás, el secundario más oscuro.
      // Los niveles alternan la fase para que las V de un piso se encuentren con las del siguiente (rombos en la losa)
      if (c.diagonal !== 'ninguna') {
        var nd = c.modDiag || Math.max(2, Math.round(w / Math.max(3, lh * 1.25))), dw = (w - 2 * side) / nd, tw = Math.max(1.4, Math.min(0.42, w * 0.02) * s);
        for (l = 0; l < nUp; l++) {
          var y0 = pb + l * lh + slab, y1 = pb + (l + 1) * lh, pts = [], pts2 = [];
          for (var k2 = 0; k2 <= nd; k2++) { var xx = x0 + side + dw * k2; var par = (k2 + l + nUp + 1) % 2; pts.push(f(X(xx)) + ' ' + f(Y(par ? y1 : y0))); pts2.push(f(X(xx)) + ' ' + f(Y(par ? y0 : y1))); }
          if (c.diagonal === 'x') {
            for (k2 = 0; k2 < nd; k2++) { var xa = X(x0 + side + dw * k2), xb = X(x0 + side + dw * (k2 + 1)); o.push('<path d="M' + f(xa) + ' ' + f(Y(y0)) + 'L' + f(xb) + ' ' + f(Y(y1)) + 'M' + f(xa) + ' ' + f(Y(y1)) + 'L' + f(xb) + ' ' + f(Y(y0)) + '" fill="none" stroke="' + est + '" stroke-width="' + f(tw) + '" stroke-linecap="square"/>'); }
          } else {
            o.push('<polyline points="' + pts2.join(' ') + '" fill="none" stroke="' + (c.diagonal === 'rombos' ? est : line ? THIN : shade(C.muro, 22)) + '" stroke-width="' + f(c.diagonal === 'rombos' ? tw : tw * 0.6) + '" stroke-linejoin="miter"/>');
            o.push('<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + est + '" stroke-width="' + f(tw) + '" stroke-linejoin="miter"/>');
          }
          if (line) o.push('<polyline points="' + pts.join(' ') + '" fill="none" stroke="#FFFFFF" stroke-width="' + f(Math.max(0.5, tw - 2 * SW)) + '"/>');
        }
      }
      // Remate: faja superior del color del marco (pretil)
      o.push('<rect x="' + f(X(x0)) + '" y="' + f(Y(top + 0.05)) + '" width="' + f(w * s) + '" height="' + f(Math.max(1.5, 0.12 * s)) + '" fill="' + frameC + '"/>');
      // Planta baja abierta: fondo en sombra, vidrio del vestíbulo, columnas y losa
      if (pb) {
        o.push('<rect x="' + f(X(x0)) + '" y="' + f(Y(pb)) + '" width="' + f(w * s) + '" height="' + f(pb * s) + '" fill="' + (line ? '#FFFFFF' : '#1A1E25') + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
        o.push('<rect x="' + f(X(x0 + side)) + '" y="' + f(Y(pb - 0.2)) + '" width="' + f((w - 2 * side) * s) + '" height="' + f(pb * 0.46 * s) + '" fill="' + (line ? '#F1F4F8' : shade(C.vitral, -10)) + '" stroke="' + THIN + '" stroke-width="' + f(SW * 0.7) + '"/>');
        for (m = 1; m < Math.round((w - 2 * side) / 1.8); m++) { var gx = x0 + side + m * 1.8; o.push('<line x1="' + f(X(gx)) + '" y1="' + f(Y(pb - 0.2)) + '" x2="' + f(X(gx)) + '" y2="' + f(Y(pb * 0.54 - 0.2)) + '" stroke="' + mull + '" stroke-width=".8"/>'); }
        o.push('<rect x="' + f(X(x0 + side)) + '" y="' + f(Y(pb * 0.54 - 0.2)) + '" width="' + f((w - 2 * side) * s) + '" height="' + f(Math.max(1, 0.5 * s)) + '" fill="' + (line ? '#FFFFFF' : '#3A3F47') + '" stroke="' + THIN + '" stroke-width=".6"/>');
        if (!line) o.push('<rect x="' + f(X(x0 + side)) + '" y="' + f(Y(pb * 0.54 - 0.7)) + '" width="' + f((w - 2 * side) * s) + '" height="' + f((pb * 0.54 - 0.7) * s) + '" fill="#2B2F36"/>');
        var ncol = fd.columnasPB || Math.max(2, Math.round(w / 7) + 1), cw = Math.min(0.75, w * 0.03);
        for (m = 0; m < ncol; m++) { var colx = x0 + side + cw / 2 + (w - 2 * side - cw) * (ncol > 1 ? m / (ncol - 1) : 0.5); o.push('<rect x="' + f(X(colx - cw / 2)) + '" y="' + f(Y(pb)) + '" width="' + f(cw * s) + '" height="' + f(pb * s) + '" fill="' + (line ? '#FFFFFF' : C.estructura) + '" stroke="' + INK + '" stroke-width="' + f(SW * 0.8) + '"/>'); }
        // En la escena: autos estacionados bajo el edificio (uno por crujía, sin tapar la escalera)
        if (esc0 && !line && ncol > 1) {
          var autoC = ['#E8E9EB', '#8C9096', '#C8582E', '#3A4048', '#B9BDC2'], scx0 = x0 + w * (fd.escalera === 'izquierda' ? 0.22 : fd.escalera === 'derecha' ? 0.78 : 0.5);
          for (m = 0; m < ncol - 1; m++) {
            var ba = x0 + side + (w - 2 * side) * m / (ncol - 1), bb = x0 + side + (w - 2 * side) * (m + 1) / (ncol - 1), bc = (ba + bb) / 2;
            if (bb - ba < 5 || (fd.escalera !== 'ninguna' && Math.abs(bc - scx0) < (bb - ba) * 0.75)) continue;
            var cl = 4.3, ch = 1.45, cx0 = bc - cl / 2, col2 = autoC[m % autoC.length];
            o.push('<path d="M' + f(X(cx0)) + ' ' + f(Y(0.35)) + 'V' + f(Y(0.85)) + 'Q' + f(X(cx0 + 0.1)) + ' ' + f(Y(0.95)) + ' ' + f(X(cx0 + 0.9)) + ' ' + f(Y(0.98)) + 'L' + f(X(cx0 + 1.4)) + ' ' + f(Y(ch)) + 'H' + f(X(cx0 + 3.1)) + 'L' + f(X(cx0 + 3.8)) + ' ' + f(Y(0.98)) + 'Q' + f(X(cx0 + cl)) + ' ' + f(Y(0.92)) + ' ' + f(X(cx0 + cl)) + ' ' + f(Y(0.7)) + 'V' + f(Y(0.35)) + 'Z" fill="' + col2 + '" stroke="rgba(0,0,0,.45)" stroke-width=".8"/>');
            o.push('<path d="M' + f(X(cx0 + 1.05)) + ' ' + f(Y(1.0)) + 'L' + f(X(cx0 + 1.5)) + ' ' + f(Y(ch - 0.08)) + 'H' + f(X(cx0 + 3.0)) + 'L' + f(X(cx0 + 3.55)) + ' ' + f(Y(1.0)) + 'Z" fill="#2A3340" opacity=".85"/>');
            [0.85, 3.45].forEach(function (wx) { o.push('<circle cx="' + f(X(cx0 + wx)) + '" cy="' + f(Y(0.33)) + '" r="' + f(0.33 * s) + '" fill="#15171A"/>'); });
          }
        }
        o.push('<rect x="' + f(X(x0)) + '" y="' + f(Y(pb + slab)) + '" width="' + f(w * s) + '" height="' + f(slab * 1.2 * s) + '" fill="' + frameC + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
      }
      // Acceso: escalera al frente (en el cuerpo del portal) o puerta de vidrio a nivel de calle
      if (c.portal) {
        var spos = fd.escalera === 'izquierda' ? 0.22 : fd.escalera === 'derecha' ? 0.78 : 0.5, scx = x0 + w * spos;
        if (fd.escalera !== 'ninguna' && pb) {
          var sw = Math.min(7, Math.max(3, w * 0.12)), sh = pb * 0.54 - 0.2, ns = Math.max(6, Math.round(sh / 0.17));
          o.push('<rect x="' + f(X(scx - sw / 2)) + '" y="' + f(Y(sh)) + '" width="' + f(sw * s) + '" height="' + f(sh * s) + '" fill="' + (line ? '#FFFFFF' : '#4A4F57') + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
          for (k2 = 1; k2 < ns; k2++) o.push('<line x1="' + f(X(scx - sw / 2)) + '" y1="' + f(Y(sh * k2 / ns)) + '" x2="' + f(X(scx + sw / 2)) + '" y2="' + f(Y(sh * k2 / ns)) + '" stroke="' + (line ? THIN : 'rgba(255,255,255,.18)') + '" stroke-width=".7"/>');
          [-1, 1].forEach(function (sg) { var rx = scx + sg * (sw / 2 + 0.25); o.push('<path d="M' + f(X(rx)) + ' ' + f(Y(0.9)) + 'L' + f(X(rx)) + ' ' + f(Y(sh + 0.95)) + 'M' + f(X(rx - sg * 1.2)) + ' ' + f(Y(0.9)) + 'L' + f(X(rx + sg * 0.6)) + ' ' + f(Y(sh + 0.95)) + '" stroke="' + INK + '" stroke-width="' + f(Math.max(1, 0.06 * s)) + '" fill="none"/>'); });
          o.push('<rect x="' + f(X(scx - 1.3)) + '" y="' + f(Y(pb - 0.2)) + '" width="' + f(2.6 * s) + '" height="' + f((pb * 0.46 - 0.2) * s) + '" fill="' + (line ? '#FFFFFF' : shade(C.vitral, 12)) + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
        } else if (!pb) {
          var dh = Math.min(3, lh * 0.7);
          o.push('<rect x="' + f(X(scx - 1.6)) + '" y="' + f(Y(slab + dh)) + '" width="' + f(3.2 * s) + '" height="' + f(dh * s) + '" fill="' + (line ? '#FFFFFF' : shade(C.vitral, 12)) + '" stroke="' + INK + '" stroke-width="' + f(SW * 1.2) + '"/><line x1="' + f(X(scx)) + '" y1="' + f(Y(slab + dh)) + '" x2="' + f(X(scx)) + '" y2="' + f(Y(slab)) + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
        }
      }
    }
    // Letrero o rótulo sobre la faja superior del cuerpo principal
    function letrero() {
      var Lt = fd.letrero; if (!Lt) return;
      var host = G.filter(function (c) { return c.cortina; }).sort(function (a, b) { return b.w - a.w; })[0] || G.filter(function (c) { return c.portal; })[0] || G[0];
      var band = host.apex - host.top, hy = band > 1.2 ? host.top + band / 2 : host.top - Math.min(1.4, host.top * 0.06);
      var fs = Math.min(Math.max(band, 1.6) * 0.62, host.w * 0.9 / Math.max(3, Lt.texto.length * 0.62)) * s;
      var tx = Lt.pos === 'izquierda' ? X(host.x0 + host.w * 0.12) : Lt.pos === 'derecha' ? X(host.x1 - host.w * 0.12) : X((host.x0 + host.x1) / 2);
      var anchor = Lt.pos === 'izquierda' ? 'start' : Lt.pos === 'derecha' ? 'end' : 'middle';
      o.push('<text x="' + f(tx) + '" y="' + f(Y(hy) + fs * 0.36) + '" font-size="' + f(fs) + '" font-weight="800" letter-spacing="' + f(fs * 0.06) + '" text-anchor="' + anchor + '" fill="' + (line ? INK : Lt.color) + '">' + esc(Lt.texto) + '</text>');
    }
    function roseton(cx, cy, rm) {
      var R = rm * s, Xc = X(cx), Yc = Y(cy);
      o.push('<circle cx="' + f(Xc) + '" cy="' + f(Yc) + '" r="' + f(R * 1.12) + '" fill="' + trim + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
      o.push('<circle cx="' + f(Xc) + '" cy="' + f(Yc) + '" r="' + f(R) + '" fill="' + vit + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
      var sp = line ? INK : trim;
      for (var k = 0; k < 16; k++) { var a = k / 16 * Math.PI * 2; o.push('<line x1="' + f(Xc + Math.cos(a) * R * 0.28) + '" y1="' + f(Yc + Math.sin(a) * R * 0.28) + '" x2="' + f(Xc + Math.cos(a) * R) + '" y2="' + f(Yc + Math.sin(a) * R) + '" stroke="' + sp + '" stroke-width="' + f(Math.max(0.8, R * 0.035)) + '"/>'); }
      for (k = 0; k < 8; k++) { var b = (k + 0.5) / 8 * Math.PI * 2; o.push('<circle cx="' + f(Xc + Math.cos(b) * R * 0.66) + '" cy="' + f(Yc + Math.sin(b) * R * 0.66) + '" r="' + f(R * 0.2) + '" fill="none" stroke="' + sp + '" stroke-width="' + f(Math.max(0.8, R * 0.03)) + '"/>'); }
      o.push('<circle cx="' + f(Xc) + '" cy="' + f(Yc) + '" r="' + f(R * 0.28) + '" fill="' + trim + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/><circle cx="' + f(Xc) + '" cy="' + f(Yc) + '" r="' + f(R * 0.12) + '" fill="' + vit + '"/>');
    }
    function cross(xm, ym, hm) {
      var c = line ? INK : '#B9975B', t = Math.max(1.5, hm * s * 0.14);
      o.push('<rect x="' + f(X(xm) - t / 2) + '" y="' + f(Y(ym + hm)) + '" width="' + f(t) + '" height="' + f(hm * s) + '" fill="' + c + '"/><rect x="' + f(X(xm) - hm * s * 0.32) + '" y="' + f(Y(ym + hm * 0.72) - t / 2) + '" width="' + f(hm * s * 0.64) + '" height="' + f(t) + '" fill="' + c + '"/>');
    }
    function pinnacle(xm, ym, wm, hm) {
      var x0 = X(xm - wm / 2), x1 = X(xm + wm / 2), y0 = Y(ym), yb = Y(ym + hm * 0.35), yt = Y(ym + hm);
      o.push('<path d="M' + f(x0) + ' ' + f(y0) + 'V' + f(yb) + 'L' + f(X(xm)) + ' ' + f(yt) + 'L' + f(x1) + ' ' + f(yb) + 'V' + f(y0) + 'Z" fill="' + trim + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
      for (var k = 1; k < 4; k++) { var yy = ym + hm * (0.35 + 0.65 * k / 4), half = wm / 2 * (1 - k / 4); o.push('<line x1="' + f(X(xm - half) - 2) + '" y1="' + f(Y(yy)) + '" x2="' + f(X(xm - half)) + '" y2="' + f(Y(yy) - 2) + '" stroke="' + INK + '" stroke-width=".7"/><line x1="' + f(X(xm + half) + 2) + '" y1="' + f(Y(yy)) + '" x2="' + f(X(xm + half)) + '" y2="' + f(Y(yy) - 2) + '" stroke="' + INK + '" stroke-width=".7"/>'); }
    }
    var gothic = fd.estilo === 'neogotico', classic = fd.estilo === 'neoclasico' || fd.estilo === 'colonial';

    // 1) Remates detrás (cubiertas) y cuerpos. Los arcos pasantes se recortan con una máscara (se ve el fondo a través).
    var holes = [], after = [], gIdx = o.length; o.push('');
    G.slice().sort(function (a, b) { return (a.torre ? 1 : 0) - (b.torre ? 1 : 0); }).forEach(function (c) {
      var x0 = c.x0, x1 = c.x1, w = c.w, top = c.top, rh = c.apex - top, cx = (x0 + x1) / 2;
      // Muro
      o.push('<rect x="' + f(X(x0)) + '" y="' + f(Y(top)) + '" width="' + f(w * s) + '" height="' + f(top * s) + '" fill="' + muro(c) + '" stroke="' + INK + '" stroke-width="' + f(SW * 1.3) + '"/>');
      if (!line) o.push('<rect x="' + f(X(x0)) + '" y="' + f(Y(top)) + '" width="' + f(Math.min(w * s * 0.08, 10)) + '" height="' + f(top * s) + '" fill="rgba(0,0,0,.06)"/>');
      // Sillares (cantera) en modo color: hiladas finas
      if (!line && s > 6 && !c.cortina) for (var yy = 0.6; yy < top; yy += 0.6) o.push('<line x1="' + f(X(x0)) + '" y1="' + f(Y(yy)) + '" x2="' + f(X(x1)) + '" y2="' + f(Y(yy)) + '" stroke="rgba(0,0,0,.05)" stroke-width=".6"/>');
      // Remate
      var mc = remC(c);
      if (c.remate === 'hastial') {
        o.push('<path d="M' + f(X(x0)) + ' ' + f(Y(top)) + 'L' + f(X(cx)) + ' ' + f(Y(top + rh)) + 'L' + f(X(x1)) + ' ' + f(Y(top)) + 'Z" fill="' + mc + '" stroke="' + INK + '" stroke-width="' + f(SW * 1.3) + '"/>');
        o.push('<path d="M' + f(X(x0 - 0.2)) + ' ' + f(Y(top)) + 'L' + f(X(cx)) + ' ' + f(Y(top + rh + 0.35)) + 'L' + f(X(x1 + 0.2)) + ' ' + f(Y(top)) + '" fill="none" stroke="' + (line ? THIN : trim) + '" stroke-width="' + f(line ? Math.max(1.5, 0.12 * s) : Math.max(2, 0.35 * s)) + '"/>');
        if (gothic) { var n = Math.max(3, Math.round(w / 1.6)); for (var k = 1; k < n; k++) { var tt = k / n, px = x0 + (cx - x0) * tt * 2, py = top + rh * (tt <= 0.5 ? tt * 2 : (1 - tt) * 2); if (tt > 0.5) px = x1 - (x1 - cx) * (1 - tt) * 2; o.push('<circle cx="' + f(X(px)) + '" cy="' + f(Y(py + 0.35) - 2) + '" r="' + f(Math.max(1.2, 0.18 * s)) + '" fill="' + trim + '" stroke="' + INK + '" stroke-width=".6"/>'); } }
        if (fd.cruz) cross(cx, top + rh + 0.3, Math.min(2.4, rh * 0.25 + 1));
        if (rh > 3 && !c.roseton) o.push('<circle cx="' + f(X(cx)) + '" cy="' + f(Y(top + rh * 0.38)) + '" r="' + f(Math.min(w * 0.08, rh * 0.18) * s) + '" fill="' + vit + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
      } else if (c.remate === 'fronton') {
        o.push('<rect x="' + f(X(x0 - 0.3)) + '" y="' + f(Y(top + 0.5)) + '" width="' + f((w + 0.6) * s) + '" height="' + f(0.5 * s) + '" fill="' + trim + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
        o.push('<path d="M' + f(X(x0 - 0.3)) + ' ' + f(Y(top + 0.5)) + 'L' + f(X(cx)) + ' ' + f(Y(top + 0.5 + rh)) + 'L' + f(X(x1 + 0.3)) + ' ' + f(Y(top + 0.5)) + 'Z" fill="' + trim + '" stroke="' + INK + '" stroke-width="' + f(SW * 1.3) + '"/>');
        o.push('<path d="M' + f(X(x0 + 0.6)) + ' ' + f(Y(top + 0.8)) + 'L' + f(X(cx)) + ' ' + f(Y(top + 0.5 + rh - 0.4)) + 'L' + f(X(x1 - 0.6)) + ' ' + f(Y(top + 0.8)) + 'Z" fill="' + mc + '" stroke="' + THIN + '" stroke-width="' + f(SW) + '"/>');
        if (fd.cruz) cross(cx, top + 0.5 + rh, 1.8);
      } else if (c.remate === 'aguja' || c.remate === 'campanario') {
        // Cuerpo de campanas: más angosto, con vanos altos
        var bw = w * 0.86, bx = cx - bw / 2, bh = c.remate === 'aguja' ? rh * 0.32 : rh * 0.5;
        o.push('<rect x="' + f(X(bx)) + '" y="' + f(Y(top + bh)) + '" width="' + f(bw * s) + '" height="' + f(bh * s) + '" fill="' + mc + '" stroke="' + INK + '" stroke-width="' + f(SW * 1.3) + '"/>');
        var nb = bw > 6 ? 2 : 1, ow = Math.min(bw / (nb + 1), 2.2);
        for (k = 0; k < nb; k++) { var wx = bx + bw * (k + 1) / (nb + 1) - ow / 2; o.push('<path d="' + archPath(X(wx), Y(top + bh * 0.12), ow * s, bh * 0.72 * s, c.remate === 'aguja' ? 'ojival' : 'medio_punto') + '" fill="' + (line ? '#FFFFFF' : '#2A2F38') + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>'); }
        o.push('<rect x="' + f(X(bx - 0.25)) + '" y="' + f(Y(top + bh + 0.35)) + '" width="' + f((bw + 0.5) * s) + '" height="' + f(0.35 * s) + '" fill="' + trim + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
        var y2 = top + bh + 0.35;
        if (c.remate === 'aguja') {
          var aw = bw * 0.74, ah = rh - bh - 0.35;
          o.push('<path d="M' + f(X(cx - aw / 2)) + ' ' + f(Y(y2)) + 'L' + f(X(cx)) + ' ' + f(Y(y2 + ah)) + 'L' + f(X(cx + aw / 2)) + ' ' + f(Y(y2)) + 'Z" fill="' + roofC + '" stroke="' + INK + '" stroke-width="' + f(SW * 1.3) + '"/>');
          o.push('<line x1="' + f(X(cx)) + '" y1="' + f(Y(y2)) + '" x2="' + f(X(cx)) + '" y2="' + f(Y(y2 + ah)) + '" stroke="' + (line ? THIN : 'rgba(255,255,255,.25)') + '" stroke-width="1"/>');
          for (k = 1; k < 7; k++) { var ty = y2 + ah * k / 7, th = aw / 2 * (1 - k / 7); o.push('<line x1="' + f(X(cx - th)) + '" y1="' + f(Y(ty)) + '" x2="' + f(X(cx + th)) + '" y2="' + f(Y(ty)) + '" stroke="' + (line ? THIN : 'rgba(0,0,0,.18)') + '" stroke-width=".7"/>'); }
          if (fd.pinaculos) { pinnacle(bx + 0.3, y2, 0.7, Math.min(4, ah * 0.3)); pinnacle(bx + bw - 0.3, y2, 0.7, Math.min(4, ah * 0.3)); }
          if (fd.cruz) cross(cx, y2 + ah, 1.6);
        } else {
          var ch = rh - bh - 0.35, cw = bw * 0.7;
          o.push('<path d="M' + f(X(cx - cw / 2)) + ' ' + f(Y(y2)) + 'A' + f(cw / 2 * s) + ' ' + f(ch * 0.75 * s) + ' 0 0 1 ' + f(X(cx + cw / 2)) + ' ' + f(Y(y2)) + 'Z" fill="' + roofC + '" stroke="' + INK + '" stroke-width="' + f(SW * 1.3) + '"/>');
          o.push('<rect x="' + f(X(cx - cw * 0.09)) + '" y="' + f(Y(y2 + ch * 0.95)) + '" width="' + f(cw * 0.18 * s) + '" height="' + f(ch * 0.22 * s) + '" fill="' + trim + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
          if (fd.cruz) cross(cx, y2 + ch * 0.95, 1.4);
        }
      } else if (c.remate === 'cupula') {
        var dw = w * 0.62, dh = rh * 0.3, dr = rh - dh;
        o.push('<rect x="' + f(X(cx - dw / 2)) + '" y="' + f(Y(top + dh)) + '" width="' + f(dw * s) + '" height="' + f(dh * s) + '" fill="' + mc + '" stroke="' + INK + '" stroke-width="' + f(SW * 1.3) + '"/>');
        for (k = 0; k < 4; k++) o.push('<path d="' + archPath(X(cx - dw / 2 + dw * (k + 0.5) / 4 - 0.4), Y(top + dh * 0.18), 0.8 * s, dh * 0.6 * s, 'medio_punto') + '" fill="' + vit + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
        o.push('<path d="M' + f(X(cx - dw / 2 - 0.3)) + ' ' + f(Y(top + dh)) + 'A' + f((dw / 2 + 0.3) * s) + ' ' + f(dr * 0.78 * s) + ' 0 0 1 ' + f(X(cx + dw / 2 + 0.3)) + ' ' + f(Y(top + dh)) + 'Z" fill="' + roofC + '" stroke="' + INK + '" stroke-width="' + f(SW * 1.3) + '"/>');
        for (k = 1; k < 6; k++) { var ex = dw / 2 * Math.cos(Math.PI * k / 6); o.push('<path d="M' + f(X(cx + ex)) + ' ' + f(Y(top + dh)) + 'Q' + f(X(cx + ex * 0.4)) + ' ' + f(Y(top + dh + dr * 0.7)) + ' ' + f(X(cx)) + ' ' + f(Y(top + dh + dr * 0.78)) + '" fill="none" stroke="' + (line ? THIN : 'rgba(255,255,255,.22)') + '" stroke-width=".8"/>'); }
        o.push('<rect x="' + f(X(cx - dw * 0.07)) + '" y="' + f(Y(top + dh + dr * 0.98)) + '" width="' + f(dw * 0.14 * s) + '" height="' + f(dr * 0.22 * s) + '" fill="' + trim + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
        if (fd.cruz) cross(cx, top + dh + dr * 0.98, 1.5);
      } else if (c.remate === 'escultura') {
        o.push('<rect x="' + f(X(x0)) + '" y="' + f(Y(top + Math.min(1, rh * 0.15))) + '" width="' + f(w * s) + '" height="' + f(Math.min(1, rh * 0.15) * s) + '" fill="' + mc + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
        escultura(cx, top + Math.min(1, rh * 0.15), w, rh - Math.min(1, rh * 0.15));
      } else if (c.remate === 'piramide') {
        o.push('<path d="M' + f(X(x0 - 0.3)) + ' ' + f(Y(top)) + 'L' + f(X(cx - w * 0.12)) + ' ' + f(Y(top + rh)) + 'H' + f(X(cx + w * 0.12)) + 'L' + f(X(x1 + 0.3)) + ' ' + f(Y(top)) + 'Z" fill="' + roofC + '" stroke="' + INK + '" stroke-width="' + f(SW * 1.3) + '"/>');
      } else if (c.remate === 'escalonado') {
        for (k = 0; k < 3; k++) { var sw2 = w * (0.8 - k * 0.22); o.push('<rect x="' + f(X(cx - sw2 / 2)) + '" y="' + f(Y(top + rh * (k + 1) / 3)) + '" width="' + f(sw2 * s) + '" height="' + f(rh / 3 * s) + '" fill="' + mc + '" stroke="' + INK + '" stroke-width="' + f(SW * 1.2) + '"/>'); }
      } else { // plano: pretil con balaustrada o almenado
        o.push('<rect x="' + f(X(x0)) + '" y="' + f(Y(top + rh)) + '" width="' + f(w * s) + '" height="' + f(rh * s) + '" fill="' + mc + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
        if (fd.balaustrada) for (var bxx = x0 + 0.4; bxx < x1 - 0.2; bxx += 0.45) o.push('<line x1="' + f(X(bxx)) + '" y1="' + f(Y(top + 0.15)) + '" x2="' + f(X(bxx)) + '" y2="' + f(Y(top + rh - 0.2)) + '" stroke="' + THIN + '" stroke-width="' + f(Math.max(1, 0.12 * s)) + '"/>');
      }
      if (c.cortina) { cortina(c); return; }
      // Cornisa y molduras (impostas) por nivel
      o.push('<rect x="' + f(X(x0 - 0.25)) + '" y="' + f(Y(top)) + '" width="' + f((w + 0.5) * s) + '" height="' + f(Math.max(2, 0.45 * s)) + '" fill="' + trim + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
      var lh = top / c.niveles;
      for (k = 1; k < c.niveles; k++) o.push('<rect x="' + f(X(x0)) + '" y="' + f(Y(lh * k + 0.15)) + '" width="' + f(w * s) + '" height="' + f(Math.max(1.5, 0.3 * s)) + '" fill="' + trim + '" stroke="' + THIN + '" stroke-width="' + f(SW * 0.8) + '"/>');
      // Basamento
      if (fd.basamento) o.push('<rect x="' + f(X(x0)) + '" y="' + f(Y(1.1)) + '" width="' + f(w * s) + '" height="' + f(1.1 * s) + '" fill="' + (line ? 'url(#' + id + 'hx)' : shade(C.moldura, -12)) + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
      // Vanos por nivel
      for (var lv = 0; lv < c.niveles; lv++) {
        var yb0 = lv * lh, nV = c.vanos, ros = c.roseton && lv === c.niveles - 1, portal = c.portal && lv === 0;
        if (c.arco && lv === 0) { drawArco(c); continue; }
        if (c.tableros) { tablero(x0 + w * 0.12, yb0 + lh * 0.14 + (lv === 0 && fd.basamento ? 0.9 : 0), w * 0.76, lh * 0.7 - (lv === 0 && fd.basamento ? 0.9 : 0)); continue; }
        if (portal) { drawPortal(c, x0, w, Math.min(lh, Math.max(5, lh))); continue; }
        if (ros) {
          var rr = Math.min(w * 0.3, lh * 0.4); roseton(cx, yb0 + lh * 0.52, rr);
          // ventanas angostas a los lados del rosetón si caben
          if (w - 2.6 * rr > 3) { var sw3 = Math.min(1.2, (w - 2.6 * rr) / 4); win(x0 + (w - 2.2 * rr) / 4 - sw3 / 2, yb0 + lh * 0.2, sw3, lh * 0.6, c.vano, gothic); win(x1 - (w - 2.2 * rr) / 4 - sw3 / 2, yb0 + lh * 0.2, sw3, lh * 0.6, c.vano, gothic); }
          continue;
        }
        if (!nV) continue;
        var cell = w / nV, vw = Math.min(cell * (c.vano === 'recto' ? 0.62 : 0.52), c.vano === 'recto' ? 3.2 : 3.6), vh = lh * (c.vano === 'recto' ? 0.56 : 0.7);
        if (c.luces > 1) { vw = Math.min(cell * 0.74, 1.3 * c.luces + 0.9); vh = lh * (c.wimperga && lv === c.niveles - 1 ? 0.66 : 0.76); }
        if (lv === 0 && fd.basamento) vh = Math.min(vh, lh - 1.6);
        var vy = yb0 + (lh - vh) * (c.vano === 'recto' ? 0.5 : 0.42) + (lv === 0 && fd.basamento ? 0.6 : 0);
        for (k = 0; k < nV; k++) {
          if (c.luces > 1) winG(x0 + cell * (k + 0.5) - vw / 2, vy, vw, vh, c.vano, c.luces, c.wimperga);
          else win(x0 + cell * (k + 0.5) - vw / 2, vy, vw, vh, c.vano, gothic);
        }
      }
      if (c.reloj) { var rc = Math.min(w * 0.22, 1.4); o.push('<circle cx="' + f(X(cx)) + '" cy="' + f(Y(top - rc - 0.8)) + '" r="' + f(rc * s) + '" fill="#F7F4EC" stroke="' + INK + '" stroke-width="' + f(SW * 1.2) + '"/><line x1="' + f(X(cx)) + '" y1="' + f(Y(top - rc - 0.8)) + '" x2="' + f(X(cx)) + '" y2="' + f(Y(top - 0.8 - rc * 0.3)) + '" stroke="' + INK + '" stroke-width="1.4"/><line x1="' + f(X(cx)) + '" y1="' + f(Y(top - rc - 0.8)) + '" x2="' + f(X(cx + rc * 0.5)) + '" y2="' + f(Y(top - rc - 0.8)) + '" stroke="' + INK + '" stroke-width="1.4"/>'); }
    });
    // Cierra el grupo del edificio: máscara de arcos pasantes y molduras del arco encima
    if (holes.length) {
      o[gIdx] = '<defs><mask id="' + id + 'mk" maskUnits="userSpaceOnUse" x="0" y="0" width="' + VW + '" height="' + VH + '"><rect width="' + VW + '" height="' + VH + '" fill="#fff"/>' + holes.map(function (d) { return '<path d="' + d + '" fill="#000"/>'; }).join('') + '</mask></defs><g mask="url(#' + id + 'mk)">';
      o.push('</g>');
    }
    after.forEach(function (t) { o.push(t); });
    letrero();
    // Friso con rosetas bajo la cornisa y jarrones (remates decorativos) sobre ella
    if (fd.friso) G.forEach(function (c) {
      var fy = c.top - 1.9; if (fy < 2) return;
      o.push('<rect x="' + f(X(c.x0)) + '" y="' + f(Y(c.top - 0.45)) + '" width="' + f(c.w * s) + '" height="' + f(1.45 * s) + '" fill="' + trim + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
      for (var rx = c.x0 + 0.8; rx < c.x1 - 0.4; rx += 1.4) o.push('<circle cx="' + f(X(rx)) + '" cy="' + f(Y(c.top - 1.18)) + '" r="' + f(0.38 * s) + '" fill="none" stroke="' + (line ? INK : shade(C.moldura, -30)) + '" stroke-width="' + f(Math.max(0.8, 0.08 * s)) + '"/>');
    });
    if (fd.jarrones) {
      var tops = []; G.forEach(function (c) { if (c.remate === 'plano' || c.remate === 'escultura') { var n = Math.max(1, Math.round(c.w / 5)); for (var k3 = 0; k3 < n; k3++) { var jx = c.x0 + c.w * (k3 + 0.5) / n; if (c.remate === 'escultura' && Math.abs(jx - (c.x0 + c.x1) / 2) < c.w * 0.3) continue; tops.push([jx, c.top + (c.remate === 'plano' ? c.apex - c.top : Math.min(1, (c.apex - c.top) * 0.15))]); } } });
      tops.forEach(function (t) { var jw = 0.7, jh = 1.0; o.push('<path d="M' + f(X(t[0] - jw * 0.3)) + ' ' + f(Y(t[1])) + 'h' + f(jw * 0.6 * s) + 'l' + f(-jw * 0.1 * s) + ' ' + f(-jh * 0.25 * s) + 'q' + f(jw * 0.45 * s) + ' ' + f(-jh * 0.25 * s) + ' ' + f(-jw * 0.1 * s) + ' ' + f(-jh * 0.6 * s) + 'h' + f(-jw * 0.2 * s) + 'q' + f(-jw * 0.55 * s) + ' ' + f(jh * 0.35 * s) + ' ' + f(-jw * 0.1 * s) + ' ' + f(jh * 0.6 * s) + 'z" fill="' + (line ? '#FFFFFF' : shade(C.moldura, -18)) + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>'); });
    }
    // Contrafuertes con pináculo en cada encuentro de cuerpos y en los extremos
    if (fd.contrafuertes) {
      var xs = [0].concat(G.map(function (c) { return c.x1; }));
      xs.forEach(function (xb, i) {
        var hL = i > 0 ? G[i - 1].top : 0, hR = i < G.length ? G[i].top : 0, hb = Math.max(hL, hR), bw2 = Math.min(0.9, W * 0.018);
        if (!hb) return;
        var xm = Math.max(bw2 / 2, Math.min(W - bw2 / 2, xb));
        o.push('<rect x="' + f(X(xm - bw2 / 2)) + '" y="' + f(Y(hb * 0.92)) + '" width="' + f(bw2 * s) + '" height="' + f(hb * 0.92 * s) + '" fill="' + trim + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
        for (var k2 = 1; k2 < 4; k2++) o.push('<line x1="' + f(X(xm - bw2 / 2)) + '" y1="' + f(Y(hb * 0.92 * k2 / 4)) + '" x2="' + f(X(xm + bw2 / 2)) + '" y2="' + f(Y(hb * 0.92 * k2 / 4 + 0.3)) + '" stroke="' + INK + '" stroke-width=".8"/>');
        if (fd.pinaculos) pinnacle(xm, hb * 0.92, bw2 * 1.1, Math.min(4.5, hb * 0.28));
      });
    }
    function tablero(xm, ym, wm, hm) {
      if (wm <= 0.4 || hm <= 0.4) return;
      o.push('<rect x="' + f(X(xm - 0.18)) + '" y="' + f(Y(ym + hm + 0.18)) + '" width="' + f((wm + 0.36) * s) + '" height="' + f((hm + 0.36) * s) + '" fill="' + trim + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
      o.push('<rect x="' + f(X(xm)) + '" y="' + f(Y(ym + hm)) + '" width="' + f(wm * s) + '" height="' + f(hm * s) + '" fill="' + (line ? '#FFFFFF' : '#F3F1EB') + '" stroke="' + THIN + '" stroke-width="' + f(SW) + '"/>');
    }
    function drawArco(c) {
      var cx = (c.x0 + c.x1) / 2, aw = c.w * c.arcoAncho, ah = c.arcoAlto, by = 0, d = archPath(X(cx - aw / 2), Y(by), aw * s, ah * s, 'medio_punto');
      holes.push(d);
      // tablero en las enjutas, sobre el arco y bajo el friso
      if (c.tableros) { var ty = ah + 0.6, th = c.top - ty - (fd.friso ? 2.2 : 0.9); if (th > 1) tablero(c.x0 + c.w * 0.08, ty, c.w * 0.84, th); }
      var dv = Math.max(0.5, aw * 0.09);
      after.push('<path d="' + archPath(X(cx - aw / 2 - dv / 2), Y(by), (aw + dv) * s, (ah + dv / 2) * s, 'medio_punto') + '" fill="none" stroke="' + trim + '" stroke-width="' + f(dv * s) + '"/>');
      after.push('<path d="' + archPath(X(cx - aw / 2 - dv), Y(by), (aw + 2 * dv) * s, (ah + dv) * s, 'medio_punto') + '" fill="none" stroke="' + INK + '" stroke-width="' + f(SW) + '"/><path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="' + f(SW * 1.2) + '"/>');
      // impostas
      var iy = ah - aw / 2;
      [-1, 1].forEach(function (sg) { after.push('<rect x="' + f(X(cx + sg * aw / 2 - (sg < 0 ? dv * 1.6 : 0))) + '" y="' + f(Y(iy + 0.35)) + '" width="' + f(dv * 1.6 * s) + '" height="' + f(0.35 * s) + '" fill="' + trim + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>'); });
    }
    function escultura(cx, y0, w, rh) {
      var pw = Math.min(w * 0.42, rh * 0.9), ph = rh * 0.38, fh = rh - ph, fw = Math.min(pw * 1.05, fh * 1.6), BR = line ? '#FFFFFF' : '#3A3B37';
      o.push('<rect x="' + f(X(cx - pw / 2)) + '" y="' + f(Y(y0 + ph)) + '" width="' + f(pw * s) + '" height="' + f(ph * s) + '" fill="' + trim + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
      o.push('<rect x="' + f(X(cx - pw / 2 - 0.2)) + '" y="' + f(Y(y0 + ph + 0.25)) + '" width="' + f((pw + 0.4) * s) + '" height="' + f(0.25 * s) + '" fill="' + trim + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
      var yb = y0 + ph + 0.25; // figura: cuerpo, cabeza y base, silueta genérica
      o.push('<path d="M' + f(X(cx - fw / 2)) + ' ' + f(Y(yb)) + 'Q' + f(X(cx - fw / 2)) + ' ' + f(Y(yb + fh * 0.55)) + ' ' + f(X(cx - fw * 0.1)) + ' ' + f(Y(yb + fh * 0.6)) + 'L' + f(X(cx + fw * 0.18)) + ' ' + f(Y(yb + fh * 0.62)) + 'Q' + f(X(cx + fw * 0.5)) + ' ' + f(Y(yb + fh * 0.55)) + ' ' + f(X(cx + fw / 2)) + ' ' + f(Y(yb)) + 'Z" fill="' + BR + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
      o.push('<ellipse cx="' + f(X(cx + fw * 0.22)) + '" cy="' + f(Y(yb + fh * 0.78)) + '" rx="' + f(fw * 0.17 * s) + '" ry="' + f(fh * 0.22 * s) + '" fill="' + BR + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
    }
    function drawPortal(c, x0, w, lh) {
      var cx = x0 + w / 2, n = w > 12 ? 3 : 1, gw = Math.min(w * (n === 3 ? 0.3 : 0.5), 5.2), gh = Math.min(lh * 0.86, gw * 1.9 + 1);
      for (var k = 0; k < n; k++) {
        var big = n === 1 || k === 1, ww = big ? gw : gw * 0.72, hh = big ? gh : gh * 0.8, px = n === 1 ? cx : x0 + w * (k === 0 ? 0.2 : k === 1 ? 0.5 : 0.8), tipo = c.vano === 'recto' && !classic ? 'recto' : gothic ? 'ojival' : 'medio_punto';
        var by = fd.escalinata ? 0.6 : 0;
        // Arquivoltas (3 arcos concéntricos)
        for (var a = 3; a >= 1; a--) o.push('<path d="' + archPath(X(px - ww / 2 - a * 0.28), Y(by), (ww + a * 0.56) * s, (hh + a * 0.3) * s, tipo) + '" fill="' + (a % 2 ? trim : shade(fd.colores.moldura, -8)) + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
        o.push('<path d="' + archPath(X(px - ww / 2), Y(by), ww * s, hh * s, tipo) + '" fill="' + fill(fd.colores.puerta) + '" stroke="' + INK + '" stroke-width="' + f(SW * 1.3) + '"/>');
        // Tímpano y hojas de la puerta
        var tyY = by + hh * (tipo === 'recto' ? 0.78 : 0.66);
        o.push('<line x1="' + f(X(px - ww / 2)) + '" y1="' + f(Y(tyY)) + '" x2="' + f(X(px + ww / 2)) + '" y2="' + f(Y(tyY)) + '" stroke="' + (line ? INK : trim) + '" stroke-width="' + f(Math.max(1.5, 0.2 * s)) + '"/>');
        o.push('<line x1="' + f(X(px)) + '" y1="' + f(Y(by)) + '" x2="' + f(X(px)) + '" y2="' + f(Y(tyY)) + '" stroke="' + (line ? INK : 'rgba(0,0,0,.45)') + '" stroke-width="' + f(Math.max(1, 0.08 * s)) + '"/>');
        if (tipo !== 'recto') o.push('<path d="' + archPath(X(px - ww * 0.3), Y(tyY + 0.2), ww * 0.6 * s, (hh * 0.3) * s, tipo) + '" fill="' + vit + '" stroke="' + INK + '" stroke-width="' + f(SW * 0.8) + '"/>');
        if (gothic && big) { // gablete sobre el portal principal
          var gy = by + hh + 1.0;
          o.push('<path d="M' + f(X(px - ww / 2 - 1)) + ' ' + f(Y(gy)) + 'L' + f(X(px)) + ' ' + f(Y(gy + Math.min(ww * 0.6, Math.max(0.8, lh - gy - 0.4)))) + 'L' + f(X(px + ww / 2 + 1)) + ' ' + f(Y(gy)) + '" fill="none" stroke="' + (line ? THIN : trim) + '" stroke-width="' + f(line ? Math.max(1.2, 0.1 * s) : Math.max(2, 0.3 * s)) + '"/>');
          if (fd.pinaculos) { pinnacle(px - ww / 2 - 1.1, gy - 0.6, 0.5, 2.4); pinnacle(px + ww / 2 + 1.1, gy - 0.6, 0.5, 2.4); }
        }
        if (classic && big) { // frontón sobre la portada
          var fy = by + hh + 0.8;
          o.push('<path d="M' + f(X(px - ww / 2 - 0.9)) + ' ' + f(Y(fy)) + 'L' + f(X(px)) + ' ' + f(Y(fy + ww * 0.28)) + 'L' + f(X(px + ww / 2 + 0.9)) + ' ' + f(Y(fy)) + 'Z" fill="' + trim + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>');
          [-1, 1].forEach(function (sg) { o.push('<rect x="' + f(X(px + sg * (ww / 2 + 0.75) - 0.25)) + '" y="' + f(Y(fy)) + '" width="' + f(0.5 * s) + '" height="' + f((fy - by) * s) + '" fill="' + trim + '" stroke="' + INK + '" stroke-width="' + f(SW) + '"/>'); });
        }
      }
      if (fd.escalinata) for (var st = 0; st < 3; st++) o.push('<rect x="' + f(X(cx - w * 0.42 - (2 - st) * 0.35)) + '" y="' + f(Y(0.2 * (st + 1))) + '" width="' + f((w * 0.84 + (2 - st) * 0.7) * s) + '" height="' + f(0.2 * s) + '" fill="' + (line ? '#FFFFFF' : shade(fd.colores.moldura, -4)) + '" stroke="' + INK + '" stroke-width="' + f(SW * 0.8) + '"/>');
    }

    if (FOTO) { // la foto sustituye al dibujo de los cuerpos, con el tono de la hora elegida
      o.length = gIdx;
      if (FOTO.vec && global.RinovaVectorFoto) { o.push(global.RinovaVectorFoto.grupo(FOTO.vec, { x: X(0), y: Y(HF), w: W * s, h: HF * s, modo: line ? 'linea' : 'color', hora: hora, id: id })); }
      else {
      var MAT = hora === 'noche' ? '0.3 0 0 0 0.02  0 0.32 0 0 0.03  0 0 0.46 0 0.07  0 0 0 1 0' : hora === 'tarde' ? '1.04 0.06 0 0 0.02  0 0.95 0.03 0 0.01  0 0 0.8 0 0  0 0 0 1 0' : '1.03 0 0 0 0  0 1.03 0 0 0  0 0 1.03 0 0  0 0 0 1 0';
      o.push('<defs><filter id="' + id + 'ft" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="' + MAT + '"/></filter></defs>');
      o.push('<image href="' + esc(FOTO.href) + '" x="' + f(X(0)) + '" y="' + f(Y(HF)) + '" width="' + f(W * s) + '" height="' + f(HF * s) + '" preserveAspectRatio="none" filter="url(#' + id + 'ft)"/>');
      }
    }
    // 1b) Escena de la propuesta: plaza, árboles, personas a escala, jardineras e iluminación según la hora
    if (esc0) escena(esc0.mejoras || {});
    function escena(mj) {
      var night = hora === 'noche', pz = night ? '#3A3F48' : '#E4DFD4';
      o.push('<rect x="0" y="' + f(oy) + '" width="' + VW + '" height="' + f((VH - oy) * 0.45) + '" fill="' + pz + '"/>');
      for (var xx = -6; xx < W + 6; xx += 3) o.push('<line x1="' + f(X(xx)) + '" y1="' + f(oy) + '" x2="' + f(X(xx) - 30) + '" y2="' + f(oy + (VH - oy) * 0.45) + '" stroke="' + (night ? '#2E333B' : '#D2CCBF') + '" stroke-width="1"/>');
      if (mj.jardineras) [[-0.2, 0.28], [0.72, 0.28]].forEach(function (q) { var x0 = X(W * q[0] + (q[0] < 0 ? -1 : 0)), w = W * q[1] * s; o.push('<rect x="' + f(x0) + '" y="' + f(oy - 0.9 * s) + '" width="' + f(w) + '" height="' + f(0.9 * s) + '" rx="3" fill="' + (night ? '#4A4F57' : '#B7B0A3') + '"/><path d="M' + f(x0 + 3) + ' ' + f(oy - 0.9 * s) + Array.apply(null, Array(Math.max(3, Math.round(w / 14)))).map(function (_, k, a) { return 'q' + f(w / a.length / 2) + ' ' + f(-1.2 * s) + ' ' + f(w / a.length - 1) + ' 0'; }).join('') + '" fill="' + (night ? '#1E3324' : '#5E8A4E') + '"/>'); });
      function tree(xm, hm) { var X0 = X(xm), Yb = oy, r = hm * 0.32 * s; o.push('<rect x="' + f(X0 - r * 0.08) + '" y="' + f(Yb - hm * 0.45 * s) + '" width="' + f(r * 0.16) + '" height="' + f(hm * 0.45 * s) + '" fill="#5A4632"/>'); [[0, 0.72, 1], [-0.45, 0.6, 0.72], [0.45, 0.6, 0.72]].forEach(function (c) { o.push('<circle cx="' + f(X0 + c[0] * r) + '" cy="' + f(Yb - hm * c[1] * s) + '" r="' + f(r * c[2]) + '" fill="' + (night ? '#1B2D22' : c[0] ? '#5F8A52' : '#4C7444') + '"/>'); }); }
      tree(-W * 0.06 - 3, Math.min(14, 6 + W * 0.08)); tree(W + W * 0.06 + 3, Math.min(13, 5.5 + W * 0.08));
      function person(xm, c) { var X0 = X(xm), h = 1.72 * s; o.push('<g fill="' + (night ? '#11151B' : c) + '"><circle cx="' + f(X0) + '" cy="' + f(oy - h * 0.92) + '" r="' + f(h * 0.08) + '"/><rect x="' + f(X0 - h * 0.1) + '" y="' + f(oy - h * 0.83) + '" width="' + f(h * 0.2) + '" height="' + f(h * 0.45) + '" rx="' + f(h * 0.05) + '"/><rect x="' + f(X0 - h * 0.08) + '" y="' + f(oy - h * 0.4) + '" width="' + f(h * 0.06) + '" height="' + f(h * 0.4) + '"/><rect x="' + f(X0 + h * 0.02) + '" y="' + f(oy - h * 0.4) + '" width="' + f(h * 0.06) + '" height="' + f(h * 0.4) + '"/></g>'); }
      var pc = (G.filter(function (c) { return c.portal; })[0] || G[0]);
      person(pc.x0 + pc.w * 0.12, '#2E3A4C'); person(pc.x1 - pc.w * 0.1, '#7A4B3A'); person(W * 0.08, '#44506A');
      if (mj.iluminacion && (night || hora === 'tarde')) {
        o.push('<defs><radialGradient id="' + id + 'up" cx=".5" cy="1" r="1"><stop offset="0" stop-color="#FFC670" stop-opacity="' + (night ? '.75' : '.35') + '"/><stop offset="1" stop-color="#FFC670" stop-opacity="0"/></radialGradient></defs>');
        G.forEach(function (c) { var n = Math.max(1, Math.round(c.w / 7)); for (var k = 0; k < n; k++) { var xm = c.x0 + c.w * (k + 0.5) / n; o.push('<ellipse cx="' + f(X(xm)) + '" cy="' + f(oy) + '" rx="' + f(c.w / n * 0.55 * s) + '" ry="' + f(c.top * 0.75 * s) + '" fill="url(#' + id + 'up)" style="mix-blend-mode:screen"/>'); } });
        marks.push('Iluminación arquitectónica cálida que baña la cantera de noche');
      }
      if (mj.jardineras) marks.push('Jardineras y áreas verdes al pie de la fachada');
      marks.push('Plaza de acceso, árboles y personas a escala (1.70 m)');
    }

    // 2) Cotas, ejes y niveles
    if (cot) {
      var DIM = '#34507A', fs = 12;
      // Ejes en cada encuentro de cuerpos
      var ex = [0].concat(G.map(function (c) { return c.x1; }));
      ex.forEach(function (xb, i) {
        var L = String.fromCharCode(65 + i);
        o.push('<line x1="' + f(X(xb)) + '" y1="' + f(mT - 18) + '" x2="' + f(X(xb)) + '" y2="' + f(oy + 8) + '" stroke="' + DIM + '" stroke-width=".7" stroke-dasharray="14 4 2 4" opacity=".55"/>');
        o.push('<circle cx="' + f(X(xb)) + '" cy="' + f(mT - 34) + '" r="13" fill="#fff" stroke="' + DIM + '" stroke-width="1.2"/><text x="' + f(X(xb)) + '" y="' + f(mT - 30) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + DIM + '">' + L + '</text>');
      });
      // Cotas horizontales: por cuerpo y total
      function hdim(xa, xb, y, txt) {
        o.push('<g stroke="' + DIM + '" stroke-width="1"><line x1="' + f(X(xa)) + '" y1="' + f(y) + '" x2="' + f(X(xb)) + '" y2="' + f(y) + '"/><line x1="' + f(X(xa) - 4) + '" y1="' + f(y + 4) + '" x2="' + f(X(xa) + 4) + '" y2="' + f(y - 4) + '"/><line x1="' + f(X(xb) - 4) + '" y1="' + f(y + 4) + '" x2="' + f(X(xb) + 4) + '" y2="' + f(y - 4) + '"/></g>');
        if ((xb - xa) * s > 30) o.push('<text x="' + f((X(xa) + X(xb)) / 2) + '" y="' + f(y - 5) + '" text-anchor="middle" font-size="' + fs + '" fill="' + DIM + '">' + nm(xb - xa) + '</text>');
      }
      G.forEach(function (c) { hdim(c.x0, c.x1, oy + 36, nm(c.w)); });
      hdim(0, W, oy + 66, nm(W));
      // Niveles (N+) a la derecha: piso, entrepisos del cuerpo principal, cornisas y remates
      var lvls = [{ y: 0, t: 'N ±0.00 NPT' }], main = G.filter(function (c) { return c.portal; })[0] || G[0];
      for (var k = 1; k < main.niveles; k++) lvls.push({ y: main.top / main.niveles * k, t: 'N +' + nm(main.top / main.niveles * k) + ' entrepiso' });
      G.forEach(function (c) { lvls.push({ y: c.top, t: 'N +' + nm(c.top) + ' cornisa ' + String.fromCharCode(65 + c.i) + '-' + String.fromCharCode(66 + c.i) }); if (c.apex - c.top > 1.2) lvls.push({ y: c.apex, t: 'N +' + nm(c.apex) + ' ' + (REMATES[c.remate] || '').split(' ')[0].toLowerCase() + ' ' + String.fromCharCode(65 + c.i) + '-' + String.fromCharCode(66 + c.i) }); });
      lvls.sort(function (a, b) { return a.y - b.y; });
      var seen = [], xr = X(W) + 22;
      lvls.forEach(function (l) {
        if (seen.some(function (v) { return Math.abs(v - l.y) * s < 13; })) return; seen.push(l.y);
        o.push('<line x1="' + f(X(W) + 4) + '" y1="' + f(Y(l.y)) + '" x2="' + f(xr + 8) + '" y2="' + f(Y(l.y)) + '" stroke="' + DIM + '" stroke-width=".8" stroke-dasharray="3 3"/>');
        o.push('<path d="M' + f(xr + 8) + ' ' + f(Y(l.y)) + 'l-5 -7h10z" fill="' + DIM + '"/><text x="' + f(xr + 16) + '" y="' + f(Y(l.y) + 4) + '" font-size="11" fill="' + DIM + '">' + esc(l.t) + '</text>');
      });
      // Altura total a la izquierda
      var hx = X(0) - 34, apex = Math.max.apply(null, G.map(function (c) { return c.apex; }));
      o.push('<g stroke="' + DIM + '" stroke-width="1"><line x1="' + f(hx) + '" y1="' + f(Y(0)) + '" x2="' + f(hx) + '" y2="' + f(Y(apex)) + '"/><line x1="' + f(hx - 4) + '" y1="' + f(Y(0) + 4) + '" x2="' + f(hx + 4) + '" y2="' + f(Y(0) - 4) + '"/><line x1="' + f(hx - 4) + '" y1="' + f(Y(apex) + 4) + '" x2="' + f(hx + 4) + '" y2="' + f(Y(apex) - 4) + '"/></g>');
      o.push('<text transform="translate(' + f(hx - 7) + ' ' + f(Y(apex / 2)) + ') rotate(-90)" text-anchor="middle" font-size="' + fs + '" fill="' + DIM + '">altura total ' + nm(apex) + ' m</text>');
      // Escala gráfica
      var sb = W > 60 ? 10 : 5, sx = mL, sy = VH - 40;
      o.push('<g font-size="10" fill="' + INK + '">');
      for (k = 0; k < 4; k++) o.push('<rect x="' + f(sx + k * sb / 4 * s) + '" y="' + sy + '" width="' + f(sb / 4 * s) + '" height="6" fill="' + (k % 2 ? '#fff' : INK) + '" stroke="' + INK + '" stroke-width=".8"/>');
      o.push('<text x="' + sx + '" y="' + (sy + 20) + '">0</text><text x="' + f(sx + sb * s) + '" y="' + (sy + 20) + '" text-anchor="middle">' + sb + ' m</text></g>');
      o.push('<text x="' + f(sx + sb * s + 40) + '" y="' + (sy + 6) + '" font-size="12" fill="' + INK + '"><tspan font-weight="700">FACHADA PRINCIPAL DETALLADA</tspan>  ·  ' + esc(ESTILOS[fd.estilo].n) + ' · frente ' + nm(W) + ' m · ' + G.length + ' cuerpos · cotas en metros</text>');
    }
    o.push('</svg>');
    // Elementos señalados (para la leyenda)
    var torres = G.filter(function (c) { return c.remate === 'aguja' || c.remate === 'campanario'; }).length;
    if (torres) marks.push(torres + (torres > 1 ? ' torres' : ' torre') + ' con ' + (G.some(function (c) { return c.remate === 'aguja'; }) ? 'aguja' : 'campanario y cupulín'));
    if (G.some(function (c) { return c.remate === 'hastial'; })) marks.push('Hastiales (piñones triangulares) sobre los cuerpos');
    if (G.some(function (c) { return c.roseton; })) marks.push('Rosetón con tracería radial');
    if (G.some(function (c) { return c.remate === 'cupula'; })) marks.push('Cúpula sobre tambor con linternilla');
    if (G.some(function (c) { return c.arco; })) marks.push('Arco pasante de medio punto con dovelas e impostas de cantera');
    if (G.some(function (c) { return c.remate === 'escultura'; })) marks.push('Escultura sobre pedestal como remate');
    if (fd.friso) marks.push('Friso con rosetas bajo la cornisa');
    if (fd.jarrones) marks.push('Jarrones de cantera sobre la cornisa');
    if (G.some(function (c) { return c.tableros; })) marks.push('Tableros lisos enmarcados en cantera');
    if (G.some(function (c) { return c.portal && !c.arco; })) marks.push('Portada con arquivoltas' + (gothic ? ' y gablete' : classic ? ' y frontón' : ''));
    if (G.some(function (c) { return c.vanos && !c.arco && !c.tableros; })) marks.push('Vanos ' + G.filter(function (c) { return c.vanos && !c.arco && !c.tableros; }).map(function (c) { return VANOS[c.vano].split(' ')[0].toLowerCase(); }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(' y ') + ' con molduras');
    if (fd.contrafuertes) marks.push('Contrafuertes' + (fd.pinaculos ? ' rematados con pináculos' : ''));
    if (fd.basamento) marks.push('Basamento de cantera');
    return { svg: o.join(''), marks: marks, alto: Math.max.apply(null, G.map(function (c) { return c.apex; })), cuerpos: G };
  }

  /* ---------- Lectura en el navegador ----------
     Perfil del edificio contra el cielo (columna por columna), cuerpos por cambios de altura, forma del remate,
     colores dominantes (muro y acento) y vanos oscuros por cuerpo. Es una primera aproximación: la IA la afina. */
  function hex(c) { return '#' + c.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  function fromCanvas(canvas, hint) {
    hint = hint || {};
    var k = Math.min(1, 260 / Math.max(canvas.width, canvas.height)), w = Math.max(16, Math.round(canvas.width * k)), h = Math.max(16, Math.round(canvas.height * k));
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var g = cv.getContext('2d'); g.drawImage(canvas, 0, 0, w, h);
    var d = g.getImageData(0, 0, w, h).data, n = w * h, x, y, i;
    var R = new Float32Array(n), Gc = new Float32Array(n), B = new Float32Array(n);
    for (i = 0; i < n; i++) { R[i] = d[i * 4]; Gc[i] = d[i * 4 + 1]; B[i] = d[i * 4 + 2]; }
    function L(i) { return (Math.max(R[i], Gc[i], B[i]) + Math.min(R[i], Gc[i], B[i])) / 2; }
    function sat(i) { return Math.max(R[i], Gc[i], B[i]) - Math.min(R[i], Gc[i], B[i]); }
    function skyish(i) { var l = L(i), sa = sat(i); return (B[i] > R[i] + 12 && B[i] >= Gc[i] - 4 && l > 90) || (l > 205 && sa < 30) || (Gc[i] > R[i] + 10 && Gc[i] > B[i] + 6); }
    // Cielo (y vegetación) conectado al borde superior
    var sky = new Uint8Array(n), st = [], top = new Int32Array(w);
    for (x = 0; x < w; x++) if (skyish(x)) { sky[x] = 1; st.push(x); }
    while (st.length) {
      var q = st.pop(), qx = q % w, qy = (q / w) | 0;
      [[qx - 1, qy], [qx + 1, qy], [qx, qy - 1], [qx, qy + 1]].forEach(function (pp) {
        if (pp[0] < 0 || pp[1] < 0 || pp[0] >= w || pp[1] >= h) return; var j = pp[1] * w + pp[0];
        if (!sky[j] && skyish(j)) { sky[j] = 1; st.push(j); }
      });
    }
    for (x = 0; x < w; x++) { top[x] = h; for (y = 0; y < h; y++) if (!sky[y * w + x]) { top[x] = y; break; } }
    // Suaviza (postes y cables) con mediana de 5
    var tm = new Int32Array(w);
    for (x = 0; x < w; x++) { var a = []; for (var j2 = Math.max(0, x - 2); j2 <= Math.min(w - 1, x + 2); j2++) a.push(top[j2]); a.sort(function (p, q) { return p - q; }); tm[x] = a[a.length >> 1]; }
    // Color del muro: tonos más frecuentes debajo del perfil
    var bins = {};
    for (x = 0; x < w; x++) for (y = tm[x]; y < Math.min(h, tm[x] + (h - tm[x]) * 0.6); y++) { i = y * w + x; if (sky[i] || skyish(i)) continue; var l2 = L(i); if (l2 < 70) continue; var key = (R[i] >> 4) + ',' + (Gc[i] >> 4) + ',' + (B[i] >> 4); bins[key] = (bins[key] || 0) + 1; }
    var keys = Object.keys(bins).sort(function (a, b) { return bins[b] - bins[a]; });
    function kc(kk) { return kk.split(',').map(function (v) { return (+v << 4) + 8; }); }
    var c1 = keys.length ? kc(keys[0]) : [200, 198, 192], c2 = null;
    for (var t = 1; t < Math.min(keys.length, 25); t++) { var cc = kc(keys[t]), dd = Math.abs(cc[0] - c1[0]) + Math.abs(cc[1] - c1[1]) + Math.abs(cc[2] - c1[2]); if (dd > 45 && bins[keys[t]] > bins[keys[0]] * 0.18) { c2 = cc; break; } }
    // Pie del edificio: última fila con suficiente muro
    function isWall(i) { return Math.abs(R[i] - c1[0]) + Math.abs(Gc[i] - c1[1]) + Math.abs(B[i] - c1[2]) < 70 || (c2 && Math.abs(R[i] - c2[0]) + Math.abs(Gc[i] - c2[1]) + Math.abs(B[i] - c2[2]) < 60); }
    var yb = Math.round(h * 0.9);
    for (y = h - 1; y > h * 0.45; y--) { var nw = 0; for (x = 0; x < w; x++) if (isWall(y * w + x)) nw++; if (nw > w * 0.2) { yb = y; break; } }
    // Extensión horizontal del edificio
    var hg = []; for (x = 0; x < w; x++) hg.push(Math.max(0, yb - tm[x]));
    var hmax = Math.max.apply(null, hg) || 1, xa = 0, xb = w - 1;
    while (xa < w - 1 && hg[xa] < hmax * 0.22) xa++;
    while (xb > xa && hg[xb] < hmax * 0.22) xb--;
    var BW = Math.max(4, xb - xa + 1), prof = hg.slice(xa, xb + 1);
    var sorted = prof.slice().sort(function (p, q) { return p - q; }), base = sorted[Math.round(sorted.length * 0.3)] || hmax * 0.5;
    // Tramos elevados (torres, hastiales, cúpulas) sobre la cornisa base
    var runs = [], cur = null;
    prof.forEach(function (v, xi) { var up = v > base * 1.16; if (up) { if (!cur) { cur = { a: xi, b: xi }; runs.push(cur); } else cur.b = xi; } else cur = null; });
    var pinn = 0;
    runs = runs.filter(function (r) { if (r.b - r.a + 1 < Math.max(2, BW * 0.035)) { pinn++; return false; } return true; });
    function shape(r) {
      var seg = prof.slice(r.a, r.b + 1), pk = Math.max.apply(null, seg), ex = pk - base, wd = r.b - r.a + 1;
      var sh = (seg[Math.round(wd * 0.15)] + seg[Math.round(wd * 0.85) >= wd ? wd - 1 : Math.round(wd * 0.85)]) / 2 - base;
      var fr = seg.reduce(function (acc, v) { return acc + Math.max(0, v - base); }, 0) / (wd * ex || 1);
      var rel = sh / (ex || 1);
      if (rel > 0.7 && fr > 0.75) return ex > wd * 0.9 ? { remate: 'campanario', torre: true } : { remate: 'plano', alto: true };
      if (ex > wd * 1.3) return { remate: 'aguja', torre: true };
      if (rel < 0.45) return { remate: 'hastial' };
      return { remate: fr > 0.62 ? 'cupula' : 'hastial' };
    }
    // Arco pasante (arco triunfal, puerta): cielo azul encerrado dentro del cuerpo, sin conexión con el cielo de arriba
    var arco = (function () {
      var y0 = Math.max(0, Math.round(yb - base * 0.95)), cols = [], best = null, cur2 = null;
      for (var xx = 0; xx < BW; xx++) { var n2 = 0, ymin = h; for (var yy = y0; yy < yb; yy++) { var ii = yy * w + xa + xx; if (!sky[ii] && B[ii] > R[ii] + 18 && B[ii] > Gc[ii] && L(ii) > 80) { n2++; if (yy < ymin) ymin = yy; } } cols.push({ n: n2, ymin: ymin }); }
      cols.forEach(function (c, ix) { var on = c.n > base * 0.12; if (on) { if (!cur2) cur2 = { a: ix, b: ix, ymin: c.ymin }; else { cur2.b = ix; cur2.ymin = Math.min(cur2.ymin, c.ymin); } } else { if (cur2 && (!best || cur2.b - cur2.a > best.b - best.a)) best = cur2; cur2 = null; } });
      if (cur2 && (!best || cur2.b - cur2.a > best.b - best.a)) best = cur2;
      if (!best) return null;
      var bw = (best.b - best.a + 1) / BW, cxx = (best.a + best.b) / 2 / BW;
      if (!(bw > 0.12 && bw < 0.62 && Math.abs(cxx - 0.5) < 0.2 && (yb - best.ymin) > base * 0.3)) return null;
      // El vano de un arco es cielo continuo: la mayoría de sus filas son azul de lado a lado. El vidrio de un muro cortina
      // también refleja el cielo, pero cortado por losas, parteluces y estructura: eso no es un arco (p. ej. un gimnasio de vidrio)
      var tot = 0, bl = 0, llenas = 0, filas = 0;
      for (var yy2 = best.ymin; yy2 < yb; yy2++) {
        var rb = 0, rn = 0;
        for (var xx2 = best.a; xx2 <= best.b; xx2++) { var i2 = yy2 * w + xa + xx2; rn++; if (B[i2] > R[i2] + 18 && B[i2] > Gc[i2] && L(i2) > 80) rb++; }
        tot += rn; bl += rb; filas++; if (rb / rn > 0.6) llenas++;
      }
      if (bl / tot < 0.35 || llenas / filas < 0.3) return null;
      return { a: best.a, b: best.b, alto: yb - best.ymin };
    })();
    if (arco) return monumentoArco();
    var vidrio = muroCortina();
    if (vidrio) return vidrio;
    // Arquitectura contemporánea: una franja alta y continua de vidrio (muro cortina) con losas oscuras; si encima corre
    // una estructura de color en diagonal (zigzag), se lee también con su color y número de módulos
    function muroCortina() {
      var y0 = Math.max(0, Math.round(yb - base)), filas = [], x, yy;
      function glass(i) { var l = L(i); return B[i] > R[i] + 8 && B[i] >= Gc[i] - 6 && l > 35 && l < 210; }
      function accent(i) { return B[i] < Math.min(R[i], Gc[i]) - 35 && Math.max(R[i], Gc[i]) > 90; }
      for (yy = y0; yy < yb; yy++) {
        var n3 = 0, gl = 0, dk = 0;
        for (x = xa; x <= xb; x++) { var i3 = yy * w + x; if (sky[i3]) continue; n3++; if (glass(i3)) gl++; if (L(i3) < 60) dk++; }
        filas.push({ y: yy, g: n3 ? gl / n3 : 0, d: n3 ? dk / n3 : 0 });
      }
      // Franja de vidrio más larga (admite huecos cortos: losas delgadas, cables)
      var mejor = null, ini = -1, hueco = 0;
      filas.forEach(function (fl, k) {
        if (fl.g >= 0.45) { if (ini < 0) ini = k; hueco = 0; if (!mejor || k - ini > mejor.b - mejor.a) mejor = { a: ini, b: k }; }
        else if (ini >= 0 && fl.g >= 0.2 && ++hueco <= 3) { /* sigue la franja */ }
        else { ini = -1; hueco = 0; }
      });
      if (!mejor || (mejor.b - mejor.a + 1) < filas.length * 0.3 || (mejor.b - mejor.a + 1) < 12) return null;
      var band = filas.slice(mejor.a, mejor.b + 1), gProm = band.reduce(function (a2, fl) { return a2 + fl.g; }, 0) / band.length;
      if (gProm < 0.5) return null;
      // Niveles: tramos de vidrio separados por franjas oscuras (losas)
      var tramos = 0, largo = 0, minT = Math.max(3, band.length * 0.12);
      band.concat([{ d: 1 }]).forEach(function (fl) { if (fl.d < 0.3) largo++; else { if (largo >= minT) tramos++; largo = 0; } });
      var nUp = Math.max(1, Math.min(8, tramos)), yA = band[0].y, yB = band[band.length - 1].y, lvl = (yB - yA + 1) / nUp;
      // ¿Hay un nivel más debajo de la franja (planta baja)?
      var debajo = filas.filter(function (fl) { return fl.y > yB && fl.y <= yB + lvl * 1.2; }), pb = debajo.length > lvl * 0.6 && debajo.some(function (fl) { return fl.g > 0.25; });
      var niveles = nUp + (pb ? 1 : 0), pie = pb ? Math.min(yb, yB + lvl) : yB;
      // Colores: marco (oscuro), vidrio y estructura de acento
      var dS = [0, 0, 0, 0], gS = [0, 0, 0, 0], aS = [0, 0, 0, 0], mask = [];
      for (yy = yA; yy <= yB; yy++) {
        var fila = [];
        for (x = xa; x <= xb; x++) {
          var i4 = yy * w + x, a3 = !sky[i4] && accent(i4); fila.push(a3 ? 1 : 0);
          if (sky[i4]) continue;
          var acc = a3 ? aS : glass(i4) ? gS : L(i4) < 60 ? dS : null;
          if (acc) { acc[0] += R[i4]; acc[1] += Gc[i4]; acc[2] += B[i4]; acc[3]++; }
        }
        mask.push(fila);
      }
      function avg(S, d0) { return S[3] ? hex([S[0] / S[3], S[1] / S[3], S[2] / S[3]]) : d0; }
      // Diagonal: la máscara de acento se repite desplazada de una fila a otra (las líneas verticales no se desplazan)
      var diag = 'ninguna', mod = 0, frac = aS[3] / Math.max(1, (yB - yA + 1) * (xb - xa + 1));
      if (frac > 0.02 && mask.length > 8) {
        var dd = 3, sc = {};
        for (var sh = -5; sh <= 5; sh++) {
          var sum = 0;
          for (var r3 = 0; r3 + dd < mask.length; r3++) for (x = 5; x < mask[r3].length - 5; x++) if (mask[r3][x] && mask[r3 + dd][x + sh]) sum++;
          sc[sh] = sum;
        }
        var izq = Math.max(sc[-2], sc[-3], sc[-4]), der = Math.max(sc[2], sc[3], sc[4]);
        if (izq > sc[0] * 0.9 && der > sc[0] * 0.9 && Math.min(izq, der) > Math.max(izq, der) * 0.4) {
          diag = 'zigzag';
          var cruces = mask.map(function (fila) { var c4 = 0, pr = 0; fila.forEach(function (v) { if (v && !pr) c4++; pr = v; }); return c4; }).sort(function (p1, p2) { return p1 - p2; });
          mod = Math.max(2, Math.min(16, cruces[cruces.length >> 1]));
        }
      }
      var techo = Math.round(tm.slice(xa, xb + 1).slice().sort(function (p1, p2) { return p1 - p2; })[(xb - xa) >> 1]);
      var cornisa = hint.alto || Math.round(niveles * 4.2 * 10) / 10, mpp = cornisa / Math.max(4, pie - Math.min(techo, yA));
      var ancho3 = Math.round(BW * mpp), tipoP = hint.proyecto && TIPOS_OK.indexOf(hint.proyecto) > -1 && ['iglesia', 'monumento', 'casa'].indexOf(hint.proyecto) < 0 ? hint.proyecto : 'oficinas';
      var marco = avg(dS, '#24272B'), est = avg(aS, '#C9D23A');
      // La foto apaga el color de la estructura (sombra, reflejos): se aviva para que se lea como en la realidad
      est = (function (c5) { var v = [1, 3, 5].map(function (k) { return parseInt(c5.substr(k, 2), 16); }), m = (v[0] + v[1] + v[2]) / 3; return hex(v.map(function (q) { return m + (q - m) * 1.5 + 18; })); })(est);
      return normalize({
        tipo: tipoP, estilo: 'moderno', ancho: Math.max(8, Math.min(200, ancho3)),
        cuerpos: [{ ancho: 1, alto: cornisa, remate: 'plano', remateAlto: 1, niveles: niveles, vanos: 0, vano: 'recto', portal: true, mat: 'muro', cortina: true, diagonal: diag, modDiag: mod }],
        colores: { muro: marco, acento: marco, moldura: shade(marco, 12), vitral: avg(gS, '#2D4767'), estructura: diag !== 'ninguna' ? est : marco },
        basamento: false, contrafuertes: false, pinaculos: false, cruz: false, by: 'lectura en el navegador',
        descripcion: 'Lectura automática: edificio contemporáneo de muro cortina' + (diag !== 'ninguna' ? ' con estructura diagonal expuesta (' + mod + ' módulos)' : '') + ', ' + niveles + ' niveles; ancho estimado ' + Math.max(8, ancho3) + ' m. Ubica la construcción en el mapa para ajustar las medidas.'
      });
    }
    function monumentoArco() {
      var cw = Math.min(BW * 0.7, (arco.b - arco.a + 1) * 1.3), ca = Math.max(1, Math.round((arco.a + arco.b) / 2 - cw / 2)), cb = Math.min(BW - 2, Math.round(ca + cw));
      var top0 = base, esc0 = runs.filter(function (r) { var m = (r.a + r.b) / 2; return m >= ca && m <= cb; })[0];
      var apex0 = esc0 ? Math.max.apply(null, prof.slice(esc0.a, esc0.b + 1)) : top0;
      var cornisa = hint.alto || 13, mpp = cornisa / (top0 || 1);
      // ¿Tableros lisos (paneles claros) en los machones?
      var nb = 0, nt = 0; for (var xx = 0; xx < ca; xx++) for (var yy = Math.round(yb - top0 * 0.85); yy < yb - top0 * 0.1; yy++) { var ii = yy * w + xa + xx; nt++; if (!sky[ii] && L(ii) > 200 && sat(ii) < 26) nb++; }
      var tab = nt && nb / nt > 0.18;
      var pierL = ca / BW, pierR = (BW - cb - 1) / BW, cen = 1 - pierL - pierR;
      var lado = function (fr) { return { ancho: fr, alto: r2(top0 * mpp), remate: 'plano', remateAlto: 1, niveles: tab ? 2 : 1, vanos: 0, vano: 'medio_punto', tableros: tab, mat: 'muro' }; };
      var cuerpos2 = [lado(pierL), { ancho: cen, alto: r2(top0 * mpp), remate: esc0 ? 'escultura' : 'plano', remateAlto: r2(esc0 ? (apex0 - top0) * mpp : 1), niveles: 1, vanos: 0, vano: 'medio_punto', arco: true, arcoAlto: r2(arco.alto * mpp), arcoAncho: Math.min(0.9, (arco.b - arco.a + 1) / (cb - ca + 1)), tableros: tab, mat: 'muro' }, lado(pierR)];
      var ancho2 = Math.round(BW * mpp);
      return normalize({
        tipo: 'monumento', estilo: 'neoclasico', ancho: Math.max(6, Math.min(200, ancho2)), cuerpos: cuerpos2, colores: (function () { var wh = function (c) { return c && (c[0] + c[1] + c[2]) / 3 > 212 && Math.max.apply(null, c) - Math.min.apply(null, c) < 26; }, m = null; { for (var q = 0; q < Math.min(keys.length, 30) && !m; q++) { var cq = kc(keys[q]), lq = (cq[0] + cq[1] + cq[2]) / 3; if (!wh(cq) && lq > 125 && lq < 225 && cq[0] > cq[2] + 28) m = cq; } m = m || c2 || c1; } return { muro: shade(hex(m), 10), acento: shade(hex(m), 10), moldura: shade(hex(m), -4) }; })(),
        contrafuertes: false, pinaculos: false, cruz: false, escalinata: false, balaustrada: false, basamento: true, friso: true, jarrones: pinn >= 2, by: 'lectura en el navegador',
        descripcion: 'Lectura automática del perfil: monumento con arco pasante central' + (esc0 ? ' y escultura de remate' : '') + '; ancho estimado ' + ancho2 + ' m con cornisa de ' + cornisa + ' m. Ubica la construcción en el mapa para ajustar las medidas.'
      });
    }
    var cuerpos = [], cursor = 0;
    function addBase(a, b) { if (b - a + 1 < BW * 0.04) { if (cuerpos.length) cuerpos[cuerpos.length - 1].px += b - a + 1; return; } cuerpos.push({ px: b - a + 1, a: a, b: b, remate: 'plano', top: base, apex: base }); }
    runs.forEach(function (r) {
      if (r.a > cursor) addBase(cursor, r.a - 1);
      var sp = shape(r), seg = prof.slice(r.a, r.b + 1), pk = Math.max.apply(null, seg);
      var wallTop = sp.torre ? (sp.remate === 'aguja' ? base + (pk - base) * 0.38 : base + (pk - base) * 0.55) : sp.alto ? pk - (pk - base) * 0.15 : base;
      // Un cuerpo más alto y de remate recto en un templo gótico suele ser la nave central con su hastial
      if (sp.alto && pinn > 2) { sp = { remate: 'hastial' }; wallTop = base + (pk - base) * 0.25; }
      delete sp.alto;
      cuerpos.push(Object.assign({ px: r.b - r.a + 1, a: r.a, b: r.b, top: wallTop, apex: pk }, sp));
      cursor = r.b + 1;
    });
    if (cursor < prof.length) addBase(cursor, prof.length - 1);
    if (!cuerpos.length) cuerpos.push({ px: BW, a: 0, b: BW - 1, remate: 'plano', top: base, apex: base });
    if (cuerpos.length > 9) cuerpos = cuerpos.slice(0, 9);
    // Vanos oscuros por cuerpo (columnas con mucha zona oscura en la franja media)
    function darkCols(cpo) {
      var cnt = 0, inRun = false, y0 = Math.round(yb - cpo.top * 0.85), y1 = Math.round(yb - cpo.top * 0.15);
      for (var xx = xa + cpo.a; xx <= xa + cpo.b; xx++) {
        var nd = 0, nn = 0; for (var yy = Math.max(0, y0); yy < y1; yy++) { var ii = yy * w + xx; if (sky[ii]) continue; nn++; if (L(ii) < Math.min(110, (c1[0] + c1[1] + c1[2]) / 3 - 45)) nd++; }
        var dk = nn && nd / nn > 0.28; if (dk && !inRun) cnt++; inRun = dk;
      }
      return cnt;
    }
    // Escala: altura de cornisa estimada por tipo; el ancho sale de la proporción
    var tipo = hint.tipo && TIPOS_OK.indexOf(hint.tipo) > -1 ? hint.tipo : (runs.some(function (r) { return shape(r).torre; }) || pinn > 2 ? 'iglesia' : 'hotel');
    var gothic = pinn > 2 || cuerpos.some(function (c) { return c.remate === 'aguja' || c.remate === 'hastial'; });
    var cornisa = hint.alto || (tipo === 'iglesia' ? 16 : tipo === 'hotel' ? Math.max(9, Math.round(base / BW * 60)) : 10);
    var mpp = cornisa / (base || 1), ancho = Math.round(BW * mpp);
    var main = cuerpos.reduce(function (bst, c, ix) { var cx = (c.a + c.b) / 2 / BW, sc = c.px / BW - Math.abs(cx - 0.5); return !c.torre && sc > bst.s ? { s: sc, i: ix } : bst; }, { s: -9, i: 0 }).i;
    var out = cuerpos.map(function (c, ix) {
      var top = c.top * mpp, nv = tipo === 'hotel' ? Math.max(2, Math.round(top / 3.3)) : top > 12 ? 2 : 1, dc = darkCols(c);
      return { ancho: c.px / BW, alto: r2(top), remate: c.remate, remateAlto: r2(Math.max(c.remate === 'plano' ? 1 : 0.5, (c.apex - c.top) * mpp)), niveles: nv, vanos: Math.max(c.torre ? 1 : 1, Math.min(8, dc || Math.round(c.px * mpp / 4.5))),
        vano: gothic ? 'ojival' : tipo === 'hotel' ? 'recto' : 'medio_punto', luces: gothic && !c.torre && ix !== main ? 2 : 1, portal: ix === main, roseton: gothic && ix === main && c.remate === 'hastial', mat: c2 && !c.torre && ix !== main ? 'acento' : 'muro', torre: !!c.torre };
    });
    var colores = { muro: hex(c1), acento: c2 ? hex(c2) : shade(hex(c1), 12) };
    return normalize({
      tipo: tipo, estilo: gothic ? 'neogotico' : tipo === 'hotel' ? 'moderno' : 'colonial', ancho: Math.max(8, Math.min(200, ancho)), cuerpos: out, colores: colores,
      pinaculos: pinn > 2 || gothic, contrafuertes: gothic, by: 'lectura en el navegador',
      descripcion: 'Lectura automática del perfil: ' + out.length + ' cuerpos, ' + out.filter(function (c) { return c.torre; }).length + ' torre(s); ancho estimado ' + Math.round(ancho) + ' m con cornisa de ' + cornisa + ' m. Corrige medidas y elementos si hace falta.'
    });
  }

  /* ---------- Respuesta de RINOVAIA AI → fachada detallada ---------- */
  function fromAI(L) {
    if (!L) return null;
    return normalize({
      tipo: L.tipo, estilo: L.estilo, ancho: L.ancho_m, descripcion: L.descripcion, notas: L.notas_para_planos, edificio: L.edificio_identificado || '', fondo: L.fondo_m > 0 ? L.fondo_m : null,
      colores: { muro: L.colores && L.colores.muro_hex, acento: L.colores && L.colores.acento_hex, moldura: L.colores && L.colores.moldura_hex, cubierta: L.colores && L.colores.cubierta_hex, vitral: L.colores && L.colores.vitral_hex, puerta: L.colores && L.colores.puerta_hex, estructura: L.colores && L.colores.estructura_hex },
      pbAbierta: L.planta_baja_abierta, pbAlto: L.alto_planta_baja_m, columnasPB: L.columnas_planta_baja, escalera: L.escalera_frontal,
      letrero: L.letrero_texto ? { texto: L.letrero_texto, color: L.letrero_hex, pos: L.letrero_posicion } : null,
      jarrones: L.jarrones, friso: L.friso, contrafuertes: L.contrafuertes, pinaculos: L.pinaculos, cruz: L.cruz, basamento: L.basamento, escalinata: L.escalinata, balaustrada: L.balaustrada,
      cuerpos: (L.cuerpos || []).map(function (c) { return { ancho: c.ancho, alto: c.alto_cornisa_m, remate: c.remate, remateAlto: c.alto_remate_m, niveles: c.niveles, vanos: c.vanos_por_nivel, vano: c.tipo_vano, roseton: c.roseton, portal: c.portal, reloj: c.reloj, mat: c.acabado, torre: c.torre, arco: c.arco_pasante, arcoAlto: c.alto_arco_m, tableros: c.tableros, luces: c.luces_por_vano, wimperga: c.gablete_sobre_vanos, acentoEn: c.acento_en, cortina: c.muro_cortina, diagonal: c.diagonales, modDiag: c.modulos_diagonal }; }),
      by: 'RINOVAIA AI'
    });
  }

  /* ---------- Del alzado al proyecto: tipo, frente, niveles y crujías para desarrollar los planos ---------- */
  function toProject(fd, p) {
    fd = normalize(fd);
    var main = fd.cuerpos.filter(function (c) { return c.portal; })[0] || fd.cuerpos[0];
    var floors = fd.tipo === 'iglesia' ? (fd.cuerpos.some(function (c) { return c.torre; }) ? 3 : 2) : Math.max(1, Math.min(8, main.niveles));
    var front = Math.min(120, Math.max(8, Math.ceil(fd.ancho + 2))), depth = fd.fondo ? Math.min(120, Math.max(10, Math.ceil(fd.fondo + 2))) : Math.max(p.depth || 22, Math.min(120, Math.round(fd.tipo === 'iglesia' ? fd.ancho * 1.8 : fd.ancho * 0.8)));
    var bays = Math.max(3, Math.min(9, fd.cuerpos.length >= 3 ? fd.cuerpos.length : Math.round(fd.ancho / 6)));
    var style = fd.estilo === 'moderno' || fd.estilo === 'artdeco' ? 'moderno' : fd.estilo === 'neoclasico' ? 'mediterraneo' : 'renacentista';
    if (fd.tipo === 'monumento') { floors = 1; depth = fd.fondo ? Math.min(120, Math.max(10, Math.ceil(fd.fondo + 6))) : Math.max(10, Math.round(fd.ancho * 0.5)); }
    // Con la ficha técnica capturada, el tipo de inmueble y los pisos son los del cliente: la foto solo da la imagen
    if (p && p.ficha && p.ficha.ok && p.type && p.type !== 'casa') return { type: p.type, front: front, depth: Math.min(120, depth), floors: p.floors || floors, bays: bays, style: style };
    return { type: fd.tipo === 'monumento' ? (p.type || 'comercial') : fd.tipo, front: front, depth: Math.min(120, depth), floors: floors, bays: bays, style: style };
  }

  /* ---------- Propuesta «Según tu fachada»: la misma lectura, como render con escena y hora ---------- */
  function mix(a, b, t) { var A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16); return '#' + [16, 8, 0].map(function (sh) { var v = Math.round(((A >> sh) & 255) * (1 - t) + ((B >> sh) & 255) * t); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  function render(fd, o) {
    o = o || {}; var h = o.hora || 'dia'; fd = normalize(fd);
    var f2 = Object.assign({}, fd, { colores: Object.assign({}, fd.colores) }), C = f2.colores;
    if (h === 'noche') { ['muro', 'acento', 'moldura', 'cubierta', 'puerta', 'estructura'].forEach(function (k) { C[k] = mix(C[k], '#0E1A2B', 0.5); }); C.vitral = '#E9A94B'; }
    if (h === 'tarde') { ['muro', 'acento', 'moldura'].forEach(function (k) { C[k] = mix(C[k], '#F2A65A', 0.16); }); }
    return svg(f2, { modo: 'color', cotas: false, width: o.width || 1200, height: o.height || 720, id: o.id || 'fdr', escena: { hora: h, mejoras: o.mejoras || {}, foto: o.foto || null } });
  }
  // ¿Visualización, propuesta, 3D, recorrido, láminas y presentación siguen la lectura de la foto? Sí siempre que exista,
  // salvo que el usuario haya elegido a propósito otro estilo de propuesta (fx con estilo distinto de «referencia»).
  function activo(p) { return !!(p && p.fd && p.fd.on !== false && !(p.fx && p.fx.on && p.fx.estilo && p.fx.estilo !== 'referencia')); }
  // Edificio monumental o de composición por cuerpos (torres, agujas, cúpulas, hastiales): la lectura detallada lo describe mejor que la de casa
  function monumental(fd, tipo) {
    if (!fd || !fd.cuerpos) return false;
    if (fd.pbAbierta || fd.letrero || fd.cuerpos.some(function (c) { return c.cortina || (c.diagonal && c.diagonal !== 'ninguna'); })) return true;
    if (tipo === 'iglesia' || tipo === 'hotel' || fd.tipo === 'monumento') return true;
    if (fd.cuerpos.some(function (c) { return c.arco || c.remate === 'escultura'; })) return true;
    var alto = Math.max.apply(null, fd.cuerpos.map(function (c) { return c.alto + (c.remateAlto || 0); }));
    return fd.cuerpos.some(function (c) { return c.torre || /aguja|campanario|cupula/.test(c.remate); }) || (fd.cuerpos.filter(function (c) { return c.remate === 'hastial'; }).length && fd.estilo === 'neogotico') || alto > 22;
  }
  // Ajusta la escala de toda la lectura a un frente medido (mapa o cinta): alturas y remates en la misma proporción
  function escalar(fd, frente) {
    fd = normalize(fd); var k = frente / fd.ancho; if (!(k > 0.2 && k < 5)) return fd;
    fd.ancho = Math.round(frente * 10) / 10;
    fd.cuerpos = fd.cuerpos.map(function (c) { return Object.assign({}, c, { alto: Math.round(c.alto * k * 10) / 10, remateAlto: Math.round(c.remateAlto * k * 10) / 10 }); });
    return normalize(fd);
  }

  // Niveles de la ficha técnica: el cuerpo principal toma los pisos del proyecto y los demás guardan su proporción (templos y monumentos no)
  function pisos(fd, floors) {
    fd = normalize(fd); floors = Math.round(floors);
    if (!(floors >= 1) || fd.tipo === 'iglesia' || fd.tipo === 'monumento') return fd;
    var main = fd.cuerpos.filter(function (c) { return c.portal; })[0] || fd.cuerpos.slice().sort(function (a, b) { return b.ancho - a.ancho; })[0], n0 = Math.max(1, main.niveles);
    if (n0 === floors) return fd;
    fd.cuerpos = fd.cuerpos.map(function (c) { return c.torre ? c : Object.assign({}, c, { niveles: c === main ? floors : Math.max(1, Math.min(floors + 1, Math.round(c.niveles * floors / n0))) }); });
    return normalize(fd);
  }

  /* ---------- Puertas de la fachada (las mismas que dibuja el alzado): para abrirlas y entrar en el recorrido ----------
     Devuelve en metros, desde el borde izquierdo de la fachada y desde el piso: hoja (x0–x1, y0–y1, hasta el tímpano o
     travesaño), alto total del vano (top), cuerpo y si es la principal. G: cuerpos ya medidos (geom o los del modelo 3D). */
  function puertas(fd, G) {
    fd = normalize(fd); G = G || geom(fd);
    var gothic = fd.estilo === 'neogotico', classic = fd.estilo === 'neoclasico' || fd.estilo === 'colonial', out = [];
    G.forEach(function (c) {
      if (!c.portal || c.arco || c.tableros) return;
      var x0 = c.x0, w = c.w, cx = x0 + w / 2;
      if (c.cortina) { // muro cortina: puerta de vidrio a nivel de calle (con planta baja abierta el acceso es por la escalera)
        if (fd.pbAbierta) return;
        var nUp = Math.max(1, c.niveles), lh2 = c.top / nUp, slab = Math.min(0.75, lh2 * 0.14), dh = Math.min(3, lh2 * 0.7);
        var spos = fd.escalera === 'izquierda' ? 0.22 : fd.escalera === 'derecha' ? 0.78 : 0.5, scx = x0 + w * spos;
        out.push({ x0: scx - 1.6, x1: scx + 1.6, y0: slab, y1: slab + dh, top: slab + dh, cuerpo: c.i, main: true, vidrio: true });
        return;
      }
      var lh = c.top / Math.max(1, c.niveles), n = w > 12 ? 3 : 1, gw = Math.min(w * (n === 3 ? 0.3 : 0.5), 5.2), gh = Math.min(lh * 0.86, gw * 1.9 + 1);
      var tipo = c.vano === 'recto' && !classic ? 'recto' : gothic ? 'ojival' : 'medio_punto', by = fd.escalinata ? 0.6 : 0;
      for (var k = 0; k < n; k++) {
        var big = n === 1 || k === 1, ww = big ? gw : gw * 0.72, hh = big ? gh : gh * 0.8, px = n === 1 ? cx : x0 + w * (k === 0 ? 0.2 : k === 1 ? 0.5 : 0.8);
        out.push({ x0: px - ww / 2, x1: px + ww / 2, y0: by, y1: by + hh * (tipo === 'recto' ? 0.78 : 0.66), top: by + hh, cuerpo: c.i, main: big, tipo: tipo });
      }
    });
    // la principal primero (la del centro del portal)
    out.sort(function (a, b) { return (b.main ? 1 : 0) - (a.main ? 1 : 0) || Math.abs((a.x0 + a.x1) / 2 - fd.ancho / 2) - Math.abs((b.x0 + b.x1) / 2 - fd.ancho / 2); });
    return out;
  }

  global.RinovaFachadaDetalle = { DIAGONALES: DIAGONALES, render: render, activo: activo, monumental: monumental, escalar: escalar, mix: mix, ESTILOS: ESTILOS, REMATES: REMATES, VANOS: VANOS, normalize: normalize, svg: svg, fromCanvas: fromCanvas, fromAI: fromAI, toProject: toProject, geom: geom, puertas: puertas, pisos: pisos };
})(window);
