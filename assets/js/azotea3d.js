/* RINOVAIA — Azotea dibujada en 3D. Arma, con las mismas medidas de los planos (RinovaProyecto.azotea), los cuartos
   techados con sus puertas (escalera, cuarto eléctrico), la pérgola solar, los tinacos y el equipo de energía.
   Lo usan el Render 3D, Plantas 3D (azotea) y el Recorrido virtual, para que todos muestren lo mismo.
     k = { box(mat, w, h, d, x, yBase, z, rx), cyl(mat, r, h, x, yBase, z) }
     o = { x0, z0: esquina del fondo del edificio, y: nivel de la losa, pv: módulos (r.energy.layout), m: materiales } */
(function (global) {
  'use strict';
  // Un módulo cuenta como techo de la pérgola si su centro cae dentro de ella
  function sobre(g, pv) { return (pv || []).filter(function (q) { var x = q.x + q.w / 2, y = q.y + q.h / 2; return q.top && x > g.x && x < g.x + g.w && y > g.y && y < g.y + g.h; }); }
  function solar(g, pv) { return sobre(g, pv).length; }

  // Textura de módulo fotovoltaico: celdas, conectores y marco
  function matPV(T, night) {
    var c = document.createElement('canvas'); c.width = 128; c.height = 256; var g = c.getContext('2d');
    g.fillStyle = '#C9D0DA'; g.fillRect(0, 0, 128, 256); g.fillStyle = night ? '#0C1A33' : '#16305A'; g.fillRect(4, 4, 120, 248);
    g.strokeStyle = night ? '#22375C' : '#4F74AD'; g.lineWidth = 1; var i;
    for (i = 1; i < 6; i++) { g.beginPath(); g.moveTo(4 + i * 20, 4); g.lineTo(4 + i * 20, 252); g.stroke(); }
    for (i = 1; i < 12; i++) { g.beginPath(); g.moveTo(4, 4 + i * 20.7); g.lineTo(124, 4 + i * 20.7); g.stroke(); }
    g.fillStyle = '#C9D0DA'; g.fillRect(4, 126, 120, 3);
    var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    return new T.MeshStandardMaterial({ map: t, roughness: 0.22, metalness: 0.3 });
  }
  function materiales(T, night) {
    function M(c, r, m, e) { return new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m || 0, emissive: e || 0x000000, emissiveIntensity: e ? (night ? 1.8 : 0.7) : 0 }); }
    return { muro: M(night ? 0x4a4e55 : 0xE4DFD5, 0.9), losa: M(night ? 0x55595f : 0xF0EEE9, 0.8), acero: M(night ? 0x24272c : 0x3A3F47, 0.5, 0.6), larguero: M(night ? 0x4c5056 : 0xA9B0B9, 0.45, 0.7), madera: M(night ? 0x3b2a1c : 0x8A5A36, 0.75),
      puerta: M(night ? 0x20242b : 0x3B4452, 0.5, 0.4), aviso: M(0xF2C230, 0.6), tinaco: M(night ? 0x1c1e21 : 0x33373D, 0.6), piso: M(night ? 0x3a3f47 : 0xCFCBC2, 0.95), hoja: M(night ? 0x16281b : 0x55804A, 0.95), tela: M(night ? 0x5b5a55 : 0xEDE7DA, 0.9),
      gabinete: M(night ? 0x3a3e45 : 0xDfe3e8, 0.45, 0.4), negro: M(0x1B1F26, 0.4, 0.4), led: M(0x2FBF71, 0.4, 0, 0x2FBF71), pv: matPV(T, night) };
  }

  // Cuarto visto por fuera: volumen, losa con goteo y sus puertas
  function cuarto(k, c, o) {
    var m = o.m, x = o.x0 + c.x + c.w / 2, z = o.z0 + c.y + c.h / 2;
    k.box(m.muro, c.w, c.hz - 0.12, c.h, x, o.y, z); k.box(m.losa, c.w + 0.3, 0.14, c.h + 0.3, x, o.y + c.hz - 0.12, z);
    (c.puertas || []).forEach(function (p) {
      var h = p.lado === 'N' || p.lado === 'S', s = p.lado === 'N' || p.lado === 'O' ? -1 : 1, t = p.a + p.w / 2;
      var px = h ? o.x0 + c.x + t : o.x0 + c.x + (s > 0 ? c.w : 0), pz = h ? o.z0 + c.y + (s > 0 ? c.h : 0) : o.z0 + c.y + t;
      function en(mat, w, al, y, g) { k.box(mat, h ? w : g, al, h ? g : w, px + (h ? 0 : s * g / 2), o.y + y, pz + (h ? s * g / 2 : 0)); }
      en(m.larguero, p.w + 0.12, 2.18, 0, 0.04); en(m.puerta, p.w, 2.1, 0.02, 0.06);
      if (c.electrico) { for (var i = 0; i < 5; i++) en(m.larguero, p.w * 0.6, 0.02, 0.3 + i * 0.07, 0.075); en(m.aviso, 0.26, 0.26, 1.5, 0.075); }
    });
  }

  // Pérgola: columnas a no más de 4 m. Con módulos, su estructura sigue la inclinación del arreglo, que es el techo; sin ellos, lleva vigas de madera
  function pergola(k, g, o) {
    var m = o.m, L = sobre(g, o.pv), X = o.x0 + g.x, Z = o.z0 + g.y, nx = Math.max(1, Math.ceil((g.w - 0.3) / 3.4)), nz = Math.max(1, Math.ceil((g.h - 0.3) / 5)), i, j;
    var cp = L.length ? L[0].cp || 0 : 0, zc = Z + g.h / 2, tn = Math.tan(cp), ref = L[0], h0 = g.hz;
    if (ref && ref.alt != null) h0 = ref.alt - tn * (zc - (o.z0 + ref.y + ref.h / 2)) - 0.16; else if (ref) h0 = (o.altura ? o.altura(ref) : g.hz + 0.26) - tn * (zc - (o.z0 + ref.y + ref.h / 2)) - 0.16;
    function alto(z) { return h0 + tn * (zc - z); } // cara superior de la estructura
    for (i = 0; i <= nx; i++) {
      var x = X + 0.12 + (g.w - 0.24) * i / nx;
      for (j = 0; j <= nz; j++) { var z = Z + 0.15 + (g.h - 0.3) * j / nz; k.box(m.acero, 0.14, alto(z) - 0.2, 0.14, x, o.y, z); k.box(m.acero, 0.28, 0.02, 0.28, x, o.y, z); }
      k.box(m.acero, 0.1, 0.2, g.h / Math.cos(cp), x, o.y + h0 - 0.26, zc, cp);
    }
    if (L.length) {
      var filas = {}; L.forEach(function (q) { filas[Math.round(q.y * 20)] = q; });
      Object.keys(filas).forEach(function (f) { var q = filas[f]; [0.22, 0.78].forEach(function (t) { var zz = o.z0 + q.y + q.h * t; k.box(m.larguero, g.w, 0.06, 0.06, X + g.w / 2, o.y + alto(zz) - 0.06, zz); }); });
    } else {
      [Z + 0.1, Z + g.h - 0.1].forEach(function (zz) { k.box(m.acero, g.w, 0.18, 0.1, X + g.w / 2, o.y + h0 - 0.24, zz); });
      for (var s = X + 0.1; s <= X + g.w - 0.05; s += 0.42) k.box(m.madera, 0.07, 0.16, g.h + 0.3, s, o.y + h0 - 0.06, zc);
    }
  }
  // Módulos con altura propia sobre la losa (los de la azotea dibujada)
  function modulos(k, o) {
    (o.pv || []).forEach(function (q) {
      if (q.alt == null) return; var x = o.x0 + q.x + q.w / 2, z = o.z0 + q.y + q.h / 2;
      k.box(o.m.pv, q.w, 0.04, q.h, x, o.y + q.alt - 0.02, z, q.cp != null ? q.cp : 0.17);
      if (!q.top) { k.box(o.m.larguero, 0.05, q.alt, 0.05, x, o.y, z - q.h * 0.3); k.box(o.m.larguero, 0.05, q.alt - 0.15, 0.05, x, o.y, z + q.h * 0.3); }
    });
  }
  function tinaco(k, q, o) { var r = Math.min(q.w, q.h) / 2, x = o.x0 + q.x + q.w / 2, z = o.z0 + q.y + q.h / 2; k.box(o.m.losa, q.w, 0.25, q.h, x, o.y, z); k.cyl(o.m.tinaco, r, 1.15, x, o.y + 0.25, z); k.cyl(o.m.tinaco, r * 0.72, 0.16, x, o.y + 1.4, z); k.cyl(o.m.tinaco, r * 0.3, 0.1, x, o.y + 1.56, z); }

  // Equipo de energía. El frente de la pieza mira hacia donde la orienta su giro en el boceto (su respaldo va al muro)
  function equipo(k, q, o) {
    var m = o.m, x = o.x0 + q.x + q.w / 2, z = o.z0 + q.y + q.h / 2, fx = -Math.round(Math.sin(q.a)), fz = Math.round(Math.cos(q.a)), lado = fx !== 0, an = lado ? q.h : q.w, fo = lado ? q.w : q.h;
    // t: a lo ancho del frente · s: salida del frente
    function f(mat, w, h, t, y, s) { k.box(mat, lado ? s : w, h, lado ? w : s, x + (lado ? fx * (fo / 2 + s / 2) : t), o.y + y, z + (lado ? t : fz * (fo / 2 + s / 2))); }
    if (q.k === 'gabbat' || q.k === 'bateria') {
      var H = q.k === 'gabbat' ? 1.85 : 1.1, y0 = q.k === 'gabbat' ? 0.08 : 0.35, n = q.k === 'gabbat' ? 6 : 1;
      k.box(m.negro, q.w * 0.94, y0, q.h * 0.94, x, o.y, z); k.box(m.gabinete, q.w, H, q.h, x, o.y + y0, z);
      for (var i = 0; i < n; i++) { f(m.negro, an * 0.82, H / n * 0.72, 0, y0 + H / n * (i + 0.14), 0.02); f(m.led, 0.05, 0.02, an * 0.3, y0 + H / n * (i + 0.45), 0.03); }
    } else if (q.k === 'inversor') { k.box(m.gabinete, q.w, 0.72, q.h, x, o.y + 0.95, z); f(m.negro, an * 0.4, 0.14, 0, 1.4, 0.015); f(m.led, an * 0.3, 0.02, 0, 1.32, 0.02); k.box(m.acero, 0.05, 0.95, 0.05, x, o.y, z); k.box(m.acero, 0.05, 0.8, 0.05, x, o.y + 1.67, z); }
    else if (q.k === 'protecciones') { k.box(m.gabinete, q.w, 0.6, q.h, x, o.y + 1.1, z); f(m.aviso, 0.14, 0.14, 0, 1.42, 0.012); f(m.negro, an * 0.6, 0.1, 0, 1.2, 0.012); k.box(m.acero, 0.05, 0.75, 0.05, x, o.y + 1.7, z); }
  }
  function enCuarto(az, q) { var x = q.x + q.w / 2, y = q.y + q.h / 2; return (az.cuartos || []).some(function (c) { return x > c.x && x < c.x + c.w && y > c.y && y < c.y + c.h; }); }

  // Muebles de terraza dibujados en la azotea (versión sencilla para la vista exterior)
  function mueble(k, q, o) {
    var m = o.m, x = o.x0 + q.x, z = o.z0 + q.y, gi = Math.abs(Math.sin(q.a || 0)) > 0.7, w = gi ? q.d : q.w, d = gi ? q.w : q.d;
    if (q.k === 'jardin4') { k.cyl(m.madera, 0.55, 0.05, x, o.y + 0.7, z); k.cyl(m.acero, 0.05, 0.7, x, o.y, z); [[0, -0.95], [0, 0.95], [-0.95, 0], [0.95, 0]].forEach(function (c) { k.box(m.tela, 0.46, 0.42, 0.46, x + c[0], o.y, z + c[1]); k.box(m.tela, c[0] ? 0.07 : 0.46, 0.42, c[0] ? 0.46 : 0.07, x + c[0] * 1.2, o.y + 0.42, z + c[1] * 1.2); }); }
    else if (q.k === 'camastro') { k.box(m.madera, w, 0.28, d, x, o.y, z); k.box(m.tela, w * 0.92, 0.1, d * 0.96, x, o.y + 0.28, z); }
    else if (q.k === 'jardinera') { k.box(m.losa, w, 0.45, d, x, o.y, z); k.box(m.hoja, w * 0.94, 0.35, d * 0.9, x, o.y + 0.45, z); }
  }
  // Todo lo que se ve desde fuera. partes.cuartos === false: los cuartos ya los construye quien llama (recorrido)
  function build(k, az, o) {
    if (!az) return;
    if (o.cuartos !== false) { az.cuartos.forEach(function (c) { cuarto(k, c, o); }); az.mob.forEach(function (q) { mueble(k, q, o); }); az.equipo.forEach(function (q) { if (!enCuarto(az, q)) equipo(k, q, o); }); }
    az.pergolas.forEach(function (g) { pergola(k, g, o); }); az.tinacos.forEach(function (q) { tinaco(k, q, o); });
    modulos(k, o);
  }
  global.RinovaAzotea3D = { build: build, equipo: equipo, pergola: pergola, materiales: materiales, solar: solar };
})(window);
