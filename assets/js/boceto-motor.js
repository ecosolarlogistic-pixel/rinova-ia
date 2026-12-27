/* RINOVAIA — Boceto CAD · motor de dibujo (sin interfaz ni dependencias).
   Documento en METROS, con Y hacia abajo (abajo = calle), igual que el resto de los planos de la app.
     doc = { v, esc, hoja, meta, capas: [{ id, n, c, w, dash, on, lock }], capa, niveles: [nombre], ents: [ent] }
     ent = { i, t, l (capa), lv (nivel), … } con t:
       line/pl  p:[[x,y]…], c (cerrada)      circ  c, r            arc  c, r, a0, a1 (a1 > a0)
       sp       p (curva suave)              wall  p, e, c         warc c, r, a0, a1, e
       door     x, y, a, w, e, k, hd, sd     win   x, y, a, w, e
       dim      a, b, o, m ('a' alineada, 'h', 'v')                 text x, y, s, mm    room x, y, n, k
       sym      x, y, a, k, w, d
   Todo se convierte a primitivas (trazo, círculo, texto) y de ahí a SVG (pantalla, lámina y DXF) y a PDF vectorial. */
(function (root, make) {
  var M = make(); if (typeof module === 'object' && module.exports) module.exports = M; else root.BocetoMotor = M;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var PI = Math.PI, EPS = 1e-6;
  var ESCALAS = [10, 20, 25, 50, 75, 100, 125, 150, 200, 250, 500];
  var HOJAS = { carta: { n: 'Carta', w: 279.4, h: 215.9 }, a4: { n: 'A4', w: 297, h: 210 }, tabloide: { n: 'Doble carta', w: 431.8, h: 279.4 }, a3: { n: 'A3', w: 420, h: 297 }, a2: { n: 'A2', w: 594, h: 420 }, arqd: { n: 'Arch D 24×36″', w: 914.4, h: 609.6 }, a1: { n: 'A1', w: 841, h: 594 } };
  // c:'auto' = blanco en pantalla oscura y negro al imprimir
  var CAPAS = [
    { id: 'A-MUROS', n: 'Muros', c: 'auto', w: 0.5 }, { id: 'A-PUERTAS-VENTANAS', n: 'Puertas y ventanas', c: '#E6C65C', w: 0.25 },
    { id: 'A-DIBUJO', n: 'Dibujo libre', c: 'auto', w: 0.25 }, { id: 'A-MOBILIARIO', n: 'Mobiliario', c: '#9FB0CC', w: 0.18 },
    { id: 'A-TEXTO', n: 'Espacios y textos', c: 'auto', w: 0.2 }, { id: 'A-COTAS', n: 'Cotas', c: '#5BC0F8', w: 0.18 },
    { id: 'A-EJES', n: 'Ejes y auxiliares', c: '#F2777A', w: 0.18, dash: 1 }, { id: 'E-ESTRUCTURA', n: 'Estructura', c: '#FF9F43', w: 0.4 },
    { id: 'IE-ELECTRICA', n: 'Eléctrica e iluminación', c: '#FFD54F', w: 0.25 }, { id: 'IH-HIDROSANITARIA', n: 'Hidrosanitaria', c: '#4DD0E1', w: 0.25 },
    { id: 'IT-REDES', n: 'IT · Red, WiFi y CCTV', c: '#81C784', w: 0.25 }, { id: 'FV-SOLAR', n: 'Solar fotovoltaica', c: '#7EA6FF', w: 0.25 },
    { id: 'MK-COMERCIAL', n: 'Marketing y señalización', c: '#E58BD6', w: 0.25 }
  ];
  // Espacios: nombre → tipo de espacio de los planos de la app
  var ESPACIOS = { 'Sala': 'soc', 'Comedor': 'soc', 'Sala · comedor': 'soc', 'Cocina': 'serv', 'Recámara': 'rec', 'Recámara principal': 'rec', 'Vestidor': 'rec', 'Baño': 'bano', 'Medio baño': 'bano', 'Estudio': 'soc', 'Estancia familiar': 'soc', 'Vestíbulo': 'circ', 'Pasillo': 'circ', 'Escalera': 'circ', 'Cochera': 'coch', 'Cuarto de lavado': 'serv', 'Clóset': 'serv', 'Bodega': 'alm', 'Terraza': 'ext', 'Patio': 'ext', 'Jardín': 'ext', 'Balcón': 'ext', 'Local comercial': 'com', 'Oficina': 'ofi', 'Site · IT': 'serv', 'Cuarto eléctrico': 'serv' };

  // Uso de un espacio por su nombre: «Recámara 2» o «Baño de visitas» cuentan igual que «Recámara» y «Baño»
  function tipoEspacio(n, k) {
    if (ESPACIOS[n]) return ESPACIOS[n]; var ll = function (t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }, t = ll(n), b = '';
    Object.keys(ESPACIOS).forEach(function (q) { if (t.indexOf(ll(q)) === 0 && q.length > b.length) b = q; }); return b ? ESPACIOS[b] : k || 'soc';
  }

  /* ---------- Bloques: medidas reales; formas alrededor del centro ----------
     r x y w h (rectángulo) · R (relleno) · c x y r · l x1 y1 x2 y2 … · a cx cy r a0 a1 (grados) · t texto x y alto */
  function repisa(n, w, d) { var o = [['r', -w / 2, -d / 2, w, d]], i, h = d / n; for (i = 1; i < n; i++) o.push(['l', -w / 2, -d / 2 + i * h, w / 2, -d / 2 + i * h]); return o; }
  var BLOQUES = {
    cama: { n: 'Cama matrimonial', g: 'Recámara', w: 1.5, d: 2, f: [['r', -0.75, -1, 1.5, 2], ['r', -0.65, -0.92, 0.58, 0.38], ['r', 0.07, -0.92, 0.58, 0.38], ['l', -0.75, -0.42, 0.75, -0.42], ['l', -0.75, -0.2, 0.3, -0.2, 0.75, -0.42]] },
    camai: { n: 'Cama individual', g: 'Recámara', w: 1, d: 1.9, f: [['r', -0.5, -0.95, 1, 1.9], ['r', -0.35, -0.87, 0.7, 0.36], ['l', -0.5, -0.4, 0.5, -0.4]] },
    closet: { n: 'Clóset', g: 'Recámara', w: 2, d: 0.6, f: [['r', -1, -0.3, 2, 0.6], ['l', -0.95, 0, 0.95, 0], ['l', -0.7, -0.22, -0.62, 0.22], ['l', -0.4, -0.22, -0.32, 0.22], ['l', -0.1, -0.22, -0.02, 0.22], ['l', 0.2, -0.22, 0.28, 0.22], ['l', 0.5, -0.22, 0.58, 0.22]] },
    escritorio: { n: 'Escritorio', g: 'Recámara', w: 1.4, d: 1.2, f: [['r', -0.7, -0.6, 1.4, 0.65], ['r', -0.25, 0.12, 0.5, 0.45], ['r', -0.25, -0.5, 0.5, 0.08]] },
    sofa: { n: 'Sofá 3 plazas', g: 'Estancia', w: 2.1, d: 0.9, f: [['r', -1.05, -0.45, 2.1, 0.9], ['l', -0.87, 0.45, -0.87, -0.22, 0.87, -0.22, 0.87, 0.45], ['l', -0.29, -0.22, -0.29, 0.45], ['l', 0.29, -0.22, 0.29, 0.45]] },
    sillon: { n: 'Sillón', g: 'Estancia', w: 0.9, d: 0.9, f: [['r', -0.45, -0.45, 0.9, 0.9], ['l', -0.28, 0.45, -0.28, -0.25, 0.28, -0.25, 0.28, 0.45]] },
    mesa: { n: 'Comedor 6 lugares', g: 'Estancia', w: 1.7, d: 1.9, f: [['r', -0.8, -0.45, 1.6, 0.9], ['r', -0.62, -0.9, 0.42, 0.4], ['r', 0.2, -0.9, 0.42, 0.4], ['r', -0.62, 0.5, 0.42, 0.4], ['r', 0.2, 0.5, 0.42, 0.4], ['l', -0.2, -0.7, 0.2, -0.7], ['l', -0.2, 0.7, 0.2, 0.7]] },
    wc: { n: 'Inodoro', g: 'Baño', w: 0.4, d: 0.7, f: [['r', -0.2, -0.35, 0.4, 0.2], ['l', -0.17, -0.15, -0.17, 0.12], ['l', 0.17, -0.15, 0.17, 0.12], ['a', 0, 0.12, 0.17, 0, 180]] },
    lavabo: { n: 'Lavabo', g: 'Baño', w: 0.7, d: 0.5, f: [['r', -0.35, -0.25, 0.7, 0.5], ['c', 0, 0.02, 0.17], ['l', 0, -0.2, 0, -0.08]] },
    regadera: { n: 'Regadera', g: 'Baño', w: 0.9, d: 0.9, f: [['r', -0.45, -0.45, 0.9, 0.9], ['l', -0.45, -0.45, 0.45, 0.45], ['l', 0.45, -0.45, -0.45, 0.45], ['c', 0, 0, 0.06]] },
    tina: { n: 'Tina', g: 'Baño', w: 1.6, d: 0.75, f: [['r', -0.8, -0.375, 1.6, 0.75], ['l', -0.42, -0.28, 0.7, -0.28, 0.7, 0.28, -0.42, 0.28], ['a', -0.42, 0, 0.28, 90, 270], ['c', 0.58, 0, 0.03]] },
    tarja: { n: 'Cubierta con tarja', g: 'Cocina', w: 1.6, d: 0.6, f: [['r', -0.8, -0.3, 1.6, 0.6], ['r', -0.3, -0.2, 0.6, 0.42], ['c', 0, 0, 0.03]] },
    estufa: { n: 'Estufa', g: 'Cocina', w: 0.76, d: 0.6, f: [['r', -0.38, -0.3, 0.76, 0.6], ['c', -0.18, -0.13, 0.09], ['c', 0.18, -0.13, 0.09], ['c', -0.18, 0.14, 0.09], ['c', 0.18, 0.14, 0.09]] },
    refri: { n: 'Refrigerador', g: 'Cocina', w: 0.8, d: 0.75, f: [['r', -0.4, -0.375, 0.8, 0.75], ['l', -0.4, 0.28, 0.4, 0.28], ['t', 'REF', 0, 0, 0.16]] },
    lavadora: { n: 'Lavadora', g: 'Cocina', w: 0.65, d: 0.65, f: [['r', -0.325, -0.325, 0.65, 0.65], ['c', 0, 0.03, 0.22]] },
    escalera: { n: 'Escalera recta', g: 'Arquitectura', w: 1, d: 3.5, l: 'A-MUROS', f: repisa(13, 1, 3.5).concat([['l', 0, 1.6, 0, -1.55], ['l', -0.12, -1.35, 0, -1.6, 0.12, -1.35]]) },
    escalerau: { n: 'Escalera en U', g: 'Arquitectura', w: 2.1, d: 3, l: 'A-MUROS', f: [['r', -1.05, -1.5, 2.1, 3], ['l', 0, 1.5, 0, -0.5], ['l', -1.05, -0.5, 1.05, -0.5]].concat([0, 1, 2, 3, 4, 5, 6].map(function (i) { var y = 1.5 - (i + 1) * 0.25; return ['l', -1.05, y, 1.05, y]; }), [['l', -0.52, 1.4, -0.52, -1, 0.52, -1, 0.52, 1.3], ['l', 0.42, 1.12, 0.52, 1.35, 0.62, 1.12]]) },
    columna: { n: 'Columna', g: 'Arquitectura', w: 0.3, d: 0.3, l: 'E-ESTRUCTURA', f: [['R', -0.15, -0.15, 0.3, 0.3]] },
    auto: { n: 'Automóvil', g: 'Arquitectura', w: 1.8, d: 4.5, f: [['l', -0.7, -2.25, 0.7, -2.25, 0.9, -1.9, 0.9, 1.95, 0.75, 2.25, -0.75, 2.25, -0.9, 1.95, -0.9, -1.9, -0.7, -2.25], ['l', -0.72, -0.7, -0.6, -1.05, 0.6, -1.05, 0.72, -0.7, -0.72, -0.7], ['l', -0.7, 1.2, -0.6, 1.5, 0.6, 1.5, 0.7, 1.2, -0.7, 1.2]] },
    arbol: { n: 'Árbol', g: 'Arquitectura', w: 2.4, d: 2.4, f: [['c', 0, 0, 1.2], ['c', 0, 0, 0.12], ['l', 0, -0.12, 0, -0.95], ['l', 0.1, 0.06, 0.82, 0.48], ['l', -0.1, 0.06, -0.82, 0.48]] },
    norte: { n: 'Norte', g: 'Arquitectura', w: 1, d: 1.4, l: 'A-TEXTO', f: [['c', 0, 0.2, 0.5], ['l', 0, -0.3, 0.28, 0.6, 0, 0.42, -0.28, 0.6, 0, -0.3], ['t', 'N', 0, -0.5, 0.3]] },
    contacto: { n: 'Contacto doble', g: 'Eléctrica', w: 0.3, d: 0.3, l: 'IE-ELECTRICA', f: [['c', 0, 0, 0.12], ['l', -0.05, -0.15, -0.05, 0.15], ['l', 0.05, -0.15, 0.05, 0.15]] },
    apagador: { n: 'Apagador', g: 'Eléctrica', w: 0.3, d: 0.3, l: 'IE-ELECTRICA', f: [['c', -0.05, 0.08, 0.06], ['l', -0.01, 0.04, 0.13, -0.13, 0.17, -0.09]] },
    luz: { n: 'Luminaria', g: 'Eléctrica', w: 0.36, d: 0.36, l: 'IE-ELECTRICA', f: [['c', 0, 0, 0.17], ['l', -0.12, -0.12, 0.12, 0.12], ['l', 0.12, -0.12, -0.12, 0.12]] },
    tablero: { n: 'Centro de carga', g: 'Eléctrica', w: 0.5, d: 0.2, l: 'IE-ELECTRICA', f: [['r', -0.25, -0.1, 0.5, 0.2], ['l', -0.25, 0.1, 0.25, -0.1]] },
    agua: { n: 'Toma de agua', g: 'Hidrosanitaria', w: 0.3, d: 0.3, l: 'IH-HIDROSANITARIA', f: [['c', 0, 0, 0.13], ['l', -0.13, 0, 0.13, 0]] },
    coladera: { n: 'Coladera', g: 'Hidrosanitaria', w: 0.3, d: 0.3, l: 'IH-HIDROSANITARIA', f: [['r', -0.13, -0.13, 0.26, 0.26], ['c', 0, 0, 0.09]] },
    tinaco: { n: 'Tinaco', g: 'Hidrosanitaria', w: 1.1, d: 1.1, l: 'IH-HIDROSANITARIA', f: [['c', 0, 0, 0.55], ['c', 0, 0, 0.2]] },
    nodo: { n: 'Nodo de red', g: 'IT y seguridad', w: 0.3, d: 0.3, l: 'IT-REDES', f: [['l', 0, -0.15, 0.15, 0.12, -0.15, 0.12, 0, -0.15], ['t', 'D', 0, 0.045, 0.1]] },
    wifi: { n: 'Punto WiFi', g: 'IT y seguridad', w: 0.5, d: 0.45, l: 'IT-REDES', f: [['c', 0, 0.16, 0.035], ['a', 0, 0.16, 0.13, 225, 315], ['a', 0, 0.16, 0.23, 225, 315], ['a', 0, 0.16, 0.33, 225, 315]] },
    camara: { n: 'Cámara CCTV', g: 'IT y seguridad', w: 0.4, d: 0.3, l: 'IT-REDES', f: [['r', -0.2, -0.09, 0.26, 0.18], ['l', 0.06, -0.04, 0.2, -0.13, 0.2, 0.13, 0.06, 0.04]] },
    rack: { n: 'Rack / site', g: 'IT y seguridad', w: 0.6, d: 0.8, l: 'IT-REDES', f: [['r', -0.3, -0.4, 0.6, 0.8], ['l', -0.3, 0.3, 0.3, 0.3], ['t', 'RACK', 0, 0, 0.13]] },
    panel: { n: 'Panel solar', g: 'Solar', w: 1.13, d: 2.28, l: 'FV-SOLAR', f: [['r', -0.565, -1.14, 1.13, 2.28], ['l', 0, -1.14, 0, 1.14], ['l', -0.565, -0.57, 0.565, -0.57], ['l', -0.565, 0, 0.565, 0], ['l', -0.565, 0.57, 0.565, 0.57]] },
    inversor: { n: 'Inversor', g: 'Solar', w: 0.6, d: 0.3, l: 'FV-SOLAR', f: [['r', -0.3, -0.15, 0.6, 0.3], ['l', -0.3, 0.15, 0.3, -0.15], ['t', 'INV', -0.12, -0.05, 0.08]] },
    letrero: { n: 'Letrero', g: 'Comercial', w: 2, d: 0.25, l: 'MK-COMERCIAL', f: [['r', -1, -0.125, 2, 0.25], ['t', 'LETRERO', 0, 0, 0.13]] },
    exhibidor: { n: 'Exhibidor', g: 'Comercial', w: 1.2, d: 0.5, l: 'MK-COMERCIAL', f: [['r', -0.6, -0.25, 1.2, 0.5], ['l', -0.6, 0, 0.6, 0], ['l', -0.2, -0.25, -0.2, 0.25], ['l', 0.2, -0.25, 0.2, 0.25]] },
    caja: { n: 'Mostrador / caja', g: 'Comercial', w: 1.8, d: 0.7, l: 'MK-COMERCIAL', f: [['r', -0.9, -0.35, 1.8, 0.7], ['r', 0.35, -0.22, 0.4, 0.36]] }
  };

  // Pieza de un bloque dibujado. Las propias (k:'propio') y las que no están en el catálogo se dibujan con su nombre y sus medidas
  function pieza(e) {
    if (BLOQUES[e.k]) return BLOQUES[e.k];
    var w = e.w, d = e.d, n = e.n || 'Mueble', x = w / 2, y = d / 2, b = Math.min(0.6, w * 0.45, d * 0.45), h = Math.min(0.18, d * (e.f === 'l' ? 0.2 : 0.4), w * 0.85 / (Math.max(3, n.length) * 0.8));
    return { n: n, g: 'Mis muebles', w: w, d: d, m: 1, f: [e.f === 'c' ? ['e'] : e.f === 'l' ? ['l', -x, -y, x, -y, x, -y + b, -x + b, -y + b, -x + b, y, -x, y, -x, -y] : ['r', -x, -y, w, d], ['t', n, 0, e.f === 'l' ? -y + b / 2 : 0, e.f === 'l' ? Math.min(h, b * 0.5) : h]] };
  }
  function formaPropia(f) { return f === 'c' || f === 'l' ? f : 'r'; }

  /* ---------- Utilidades ---------- */
  function r3(v) { return Math.round(v * 1000) / 1000; }
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function norm(a) { a %= 2 * PI; return a < 0 ? a + 2 * PI : a; }
  function pol(c, r, a) { return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]; }
  function rot(p, a) { var c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]; }
  function nuevo(meta) { return { v: 1, esc: 100, hoja: 'a3', meta: meta || {}, capas: clone(CAPAS).map(function (c) { c.on = true; c.lock = false; return c; }), capa: 'A-DIBUJO', niveles: ['Planta baja'], sig: 1, ents: [] }; }
  // Repara un documento guardado: capas, niveles y entidades con forma válida
  function sanear(d) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.ents)) return nuevo();
    var b = nuevo(), o = Object.assign(b, clone(d));
    if (ESCALAS.indexOf(+o.esc) < 0) o.esc = 100; o.esc = +o.esc;
    if (!HOJAS[o.hoja]) o.hoja = 'a3';
    if (!o.meta || typeof o.meta !== 'object') o.meta = {};
    o.capas = (Array.isArray(o.capas) ? o.capas : []).filter(function (c) { return c && c.id; }).map(function (c) {
      return { id: idCapa(c.id), n: String(c.n || c.id).slice(0, 40), c: c.c === 'auto' || /^#[0-9a-f]{6}$/i.test(c.c) ? c.c : 'auto', w: c.w > 0 && c.w <= 2 ? +c.w : 0.25, dash: c.dash ? 1 : 0, on: c.on !== false, lock: !!c.lock };
    });
    if (!o.capas.length) o.capas = b.capas.length ? b.capas : nuevo().capas;
    if (!Array.isArray(o.niveles) || !o.niveles.length) o.niveles = ['Planta baja'];
    o.niveles = o.niveles.slice(0, 8).map(function (n) { return String(n).slice(0, 30); });
    o.propios = (Array.isArray(o.propios) ? o.propios : []).filter(function (q) { return q && q.n && q.w > 0 && q.d > 0; }).slice(0, 40).map(function (q) { return { n: String(q.n).slice(0, 40), w: +q.w, d: +q.d, f: formaPropia(q.f) }; });
    var ids = {}; o.capas.forEach(function (c) { ids[c.id] = 1; }); if (!ids[o.capa]) o.capa = o.capas[0].id;
    var N = function (v) { return typeof v === 'number' && isFinite(v); }, P = function (p) { return Array.isArray(p) && N(p[0]) && N(p[1]); }, mx = 0;
    o.ents = o.ents.filter(function (e) {
      if (!e || !e.t) return false; var ok;
      if (e.t === 'pl' || e.t === 'sp' || e.t === 'wall') ok = Array.isArray(e.p) && e.p.length > 1 && e.p.every(P) && (e.t !== 'wall' || e.e > 0);
      else if (e.t === 'circ') ok = P(e.c) && e.r > 0; else if (e.t === 'arc' || e.t === 'warc') ok = P(e.c) && e.r > 0 && N(e.a0) && N(e.a1) && (e.t === 'arc' || e.e > 0);
      else if (e.t === 'dim') ok = P(e.a) && P(e.b) && N(e.o); else if (e.t === 'sym') ok = N(e.x) && N(e.y) && e.w > 0 && e.d > 0;
      else if (e.t === 'door' || e.t === 'win') ok = N(e.x) && N(e.y) && N(e.a) && e.w > 0; else ok = (e.t === 'text' || e.t === 'room') && N(e.x) && N(e.y);
      if (!ok) return false;
      if (e.t === 'sym') { e.k = String(e.k || 'propio').slice(0, 30); e.a = N(e.a) ? e.a : 0; if (!BLOQUES[e.k]) { e.n = String(e.n || 'Mueble').slice(0, 40); e.f = formaPropia(e.f); } }
      if (!ids[e.l]) e.l = o.capas[0].id; if (!(e.lv >= 0 && e.lv < o.niveles.length)) e.lv = 0; if (!(e.i > 0)) e.i = 0; mx = Math.max(mx, e.i); return true;
    });
    var seen = {}; o.ents.forEach(function (e) { if (!e.i || seen[e.i]) e.i = ++mx; seen[e.i] = 1; }); o.sig = mx + 1;
    return o;
  }
  function idCapa(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9_$-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'CAPA'; }
  function capa(doc, id) { for (var i = 0; i < doc.capas.length; i++) if (doc.capas[i].id === id) return doc.capas[i]; return doc.capas[0]; }

  /* ---------- Curvas ---------- */
  function arco3(a, b, c) { // arco por tres puntos (b intermedio)
    var d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])); if (Math.abs(d) < 1e-7) return null;
    var A = a[0] * a[0] + a[1] * a[1], B = b[0] * b[0] + b[1] * b[1], C = c[0] * c[0] + c[1] * c[1];
    var o = [(A * (b[1] - c[1]) + B * (c[1] - a[1]) + C * (a[1] - b[1])) / d, (A * (c[0] - b[0]) + B * (a[0] - c[0]) + C * (b[0] - a[0])) / d], r = dist(o, a);
    if (r > 5000) return null;
    var g = function (p) { return Math.atan2(p[1] - o[1], p[0] - o[0]); }, t0 = norm(g(a)), t1 = norm(g(b)), t2 = norm(g(c));
    if (norm(t1 - t0) <= norm(t2 - t0)) return { c: o, r: r, a0: t0, a1: t0 + norm(t2 - t0) };
    return { c: o, r: r, a0: t2, a1: t2 + norm(t0 - t2) };
  }
  function arcoPts(e, paso) { var n = Math.max(2, Math.ceil((e.a1 - e.a0) / (paso || PI / 45))), o = []; for (var i = 0; i <= n; i++) o.push(pol(e.c, e.r, e.a0 + (e.a1 - e.a0) * i / n)); return o; }
  function bez(p, closed) { // Catmull-Rom → tramos Bézier
    var n = p.length, o = [], g = function (i) { return closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]; };
    for (var i = 0; i < (closed ? n : n - 1); i++) { var a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); o.push([b, [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6], [c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6], c]); }
    return o;
  }
  function bezPts(q, n) { var o = []; for (var i = 1; i <= n; i++) { var t = i / n, u = 1 - t; o.push([0, 1].map(function (k) { return u * u * u * q[0][k] + 3 * u * u * t * q[1][k] + 3 * u * t * t * q[2][k] + t * t * t * q[3][k]; })); } return o; }
  function arcBez(c, r, a0, a1) { // arco → Béziers de 90° máx.
    var n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (PI / 2) - 1e-9)), s = (a1 - a0) / n, k = 4 / 3 * Math.tan(s / 4), o = [];
    for (var i = 0; i < n; i++) { var u = a0 + i * s, v = u + s, p = pol(c, r, u), q = pol(c, r, v); o.push([p, [p[0] - k * r * Math.sin(u), p[1] + k * r * Math.cos(u)], [q[0] + k * r * Math.sin(v), q[1] - k * r * Math.cos(v)], q]); }
    return o;
  }

  /* ---------- Trayectoria aplanada de una entidad (selección, referencias y recorte) ---------- */
  function tray(e) {
    var p;
    if (e.t === 'pl' || e.t === 'wall') { p = e.p.slice(); if (e.c) p.push(e.p[0]); return [p]; }
    if (e.t === 'circ') { p = []; for (var i = 0; i <= 48; i++) p.push(pol(e.c, e.r, i / 48 * 2 * PI)); return [p]; }
    if (e.t === 'arc' || e.t === 'warc') return [arcoPts(e)];
    if (e.t === 'sp') { p = [e.p[0]]; bez(e.p, e.c).forEach(function (q) { p = p.concat(bezPts(q, 10)); }); return [p]; }
    if (e.t === 'door' || e.t === 'win') { var u = [Math.cos(e.a), Math.sin(e.a)], h = e.w / 2; p = [[[e.x - u[0] * h, e.y - u[1] * h], [e.x + u[0] * h, e.y + u[1] * h]]]; if (e.t === 'door' && e.k !== 'va' && e.k !== 'co' && e.k !== 'po') hojas(e).forEach(function (H) { p.push([H.h, H.t]); }); return p; }
    if (e.t === 'dim') { var D = cota(e); return [[D.p, D.q]]; }
    if (e.t === 'sym') { var w = e.w / 2, d = e.d / 2; return [[[-w, -d], [w, -d], [w, d], [-w, d], [-w, -d]].map(function (q) { q = rot(q, e.a || 0); return [q[0] + e.x, q[1] + e.y]; })]; }
    return [];
  }
  function cajaTexto(e, esc) { var h = mmTexto(e) * esc / 1000, s = e.t === 'room' ? e.n : e.s, L = Math.max.apply(null, String(s || '').split('\n').map(function (x) { return x.length; }).concat([1])) * h * 0.62, n = e.t === 'room' ? 2 : String(s || '').split('\n').length; return e.t === 'room' ? [e.x - L / 2, e.y - h, e.x + L / 2, e.y + h * 1.4] : [e.x, e.y - h, e.x + L, e.y + h * (n - 1) * 1.4 + h * 0.3]; }
  function mmTexto(e) { return e.mm > 0 ? e.mm : e.t === 'room' ? 3 : 2.5; }
  function segDist(p, a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0, q = [a[0] + t * dx, a[1] + t * dy]; return { d: dist(p, q), t: t, q: q }; }
  function distancia(e, p, esc) { // del punto a la entidad, en metros
    if (e.t === 'text' || e.t === 'room') { var b = cajaTexto(e, esc), x = Math.max(b[0] - p[0], 0, p[0] - b[2]), y = Math.max(b[1] - p[1], 0, p[1] - b[3]); return Math.hypot(x, y); }
    var m = Infinity;
    tray(e).forEach(function (q) { for (var i = 0; i + 1 < q.length; i++) m = Math.min(m, segDist(p, q[i], q[i + 1]).d); });
    if (e.t === 'wall' || e.t === 'warc' || e.t === 'door' || e.t === 'win') m = Math.max(0, m - (e.e || 0.15) / 2);
    if (e.t === 'sym' && dentro(p, tray(e)[0])) m = Math.min(m, 0.0001);
    return m;
  }
  function caja(ents, esc) {
    var b = [Infinity, Infinity, -Infinity, -Infinity], add = function (x, y, m) { b[0] = Math.min(b[0], x - m); b[1] = Math.min(b[1], y - m); b[2] = Math.max(b[2], x + m); b[3] = Math.max(b[3], y + m); };
    ents.forEach(function (e) {
      if (e.t === 'text' || e.t === 'room') { var c = cajaTexto(e, esc || 100); add(c[0], c[1], 0); add(c[2], c[3], 0); return; }
      var m = e.t === 'wall' || e.t === 'warc' ? e.e / 2 : e.t === 'dim' ? 3 * (esc || 100) / 1000 : 0; tray(e).forEach(function (q) { q.forEach(function (p) { add(p[0], p[1], m); }); });
    });
    return b[0] === Infinity ? null : b;
  }
  function dentro(p, poly) { var c = false; for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) { var a = poly[i], b = poly[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  function cruce(a, b, c, d) { var x1 = b[0] - a[0], y1 = b[1] - a[1], x2 = d[0] - c[0], y2 = d[1] - c[1], k = x1 * y2 - y1 * x2; if (Math.abs(k) < 1e-10) return null; var t = ((c[0] - a[0]) * y2 - (c[1] - a[1]) * x2) / k, s = ((c[0] - a[0]) * y1 - (c[1] - a[1]) * x1) / k; return t < -1e-6 || t > 1 + 1e-6 || s < -1e-6 || s > 1 + 1e-6 ? null : { t: t, s: s, p: [a[0] + t * x1, a[1] + t * y1] }; }

  /* ---------- Referencias a objetos (OSNAP) ---------- */
  function referencias(ents, p, tol, desde) {
    var best = null, near = [];
    function c(q, k, pr) { var d = dist(p, q); if (d > tol) return; var s = d + pr * tol; if (!best || s < best.s) best = { p: q, k: k, s: s }; }
    ents.forEach(function (e) {
      if (e.t === 'text' || e.t === 'room') return;
      if (e.t === 'sym') { c([e.x, e.y], 'centro', 0.3); tray(e)[0].slice(0, 4).forEach(function (q) { c(q, 'extremo', 0.3); }); return; }
      if (e.t === 'circ' || e.t === 'arc' || e.t === 'warc') { c(e.c, 'centro', 0.2); if (e.t === 'circ') [0, 1, 2, 3].forEach(function (i) { c(pol(e.c, e.r, i * PI / 2), 'cuadrante', 0.1); }); else { c(pol(e.c, e.r, e.a0), 'extremo', 0); c(pol(e.c, e.r, e.a1), 'extremo', 0); c(pol(e.c, e.r, (e.a0 + e.a1) / 2), 'medio', 0.15); } }
      if (e.t === 'sp') e.p.forEach(function (q) { c(q, 'extremo', 0); });
      tray(e).forEach(function (q) {
        for (var i = 0; i + 1 < q.length; i++) {
          var a = q[i], b = q[i + 1], s = segDist(p, a, b);
          if (e.t === 'pl' || e.t === 'wall' || e.t === 'door' || e.t === 'win' || e.t === 'dim') { c(a, 'extremo', 0); c(b, 'extremo', 0); c([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 'medio', 0.15); }
          if (s.d > tol) continue;
          near.push([a, b]);
          if (desde && e.t !== 'dim') { var L = Math.pow(dist(a, b), 2); if (L > EPS) { var t = ((desde[0] - a[0]) * (b[0] - a[0]) + (desde[1] - a[1]) * (b[1] - a[1])) / L; if (t > 0 && t < 1) { var h = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]; if (dist(h, desde) > 0.01) c(h, 'perpendicular', 0.25); } } }
          c(s.q, 'cercano', 1.1);
        }
      });
    });
    for (var i = 0; i < near.length && i < 40; i++) for (var j = i + 1; j < near.length && j < 40; j++) { var x = cruce(near[i][0], near[i][1], near[j][0], near[j][1]); if (x) c(x.p, 'intersección', 0.05); }
    return best;
  }

  /* ---------- Muros: cada tramo es un cuadrilátero; el contorno es la unión (esquinas y encuentros limpios) ----------
     Las puertas y ventanas abren el hueco en el muro recto sobre el que caen. */
  function tramos(ents) {
    var T = [];
    ents.forEach(function (e) {
      if (e.t !== 'wall' && e.t !== 'warc') return;
      var p = tray(e)[0], n = p.length - 1;
      for (var i = 0; i < n; i++) if (dist(p[i], p[i + 1]) > 1e-4) T.push({ a: p[i], b: p[i + 1], e: e.e, i: e.i, l: e.l, arc: e.t === 'warc', k0: e.t === 'warc' && i > 0, k1: e.t === 'warc' && i < n - 1 });
    });
    return T;
  }
  function anfitrion(e, T) { // tramo de muro recto donde cae una puerta o ventana
    var best = null;
    T.forEach(function (s) {
      if (s.arc) return; var L = dist(s.a, s.b), u = [(s.b[0] - s.a[0]) / L, (s.b[1] - s.a[1]) / L], dx = e.x - s.a[0], dy = e.y - s.a[1], t = dx * u[0] + dy * u[1], d = Math.abs(dy * u[0] - dx * u[1]);
      if (Math.abs(Math.sin(Math.atan2(u[1], u[0]) - e.a)) > 0.02 || d > s.e / 2 + 0.02 || t < -0.01 || t > L + 0.01) return;
      if (!best || d < best.d) best = { s: s, t: t, d: d, L: L, u: u };
    });
    return best;
  }
  function muros(ents) {
    var T = tramos(ents), op = ents.filter(function (e) { return e.t === 'door' || e.t === 'win'; }), Q = [], out = [], arcs = [];
    T.forEach(function (s) { s.cut = []; });
    op.forEach(function (o) { T.forEach(function (s) { var h = anfitrion(o, [s]); if (h) s.cut.push([h.t - o.w / 2, h.t + o.w / 2]); }); });
    T.forEach(function (s) {
      var L = dist(s.a, s.b), u = [(s.b[0] - s.a[0]) / L, (s.b[1] - s.a[1]) / L], ex = [0, 0];
      if (s.arc && (s.k0 || s.k1)) { /* los tramos interiores de un muro curvo se tocan sin extensión */ }
      [0, 1].forEach(function (k) { // esquina: el tramo se extiende hasta el inglete exterior
        if (s.arc) return; var P = k ? s.b : s.a, v = k ? u : [-u[0], -u[1]];
        T.forEach(function (o) {
          if (o === s) return; [0, 1].forEach(function (m) {
            var R = m ? o.b : o.a, S = m ? o.a : o.b; if (dist(P, R) > 0.005) return;
            var l = dist(R, S), w = [(S[0] - R[0]) / l, (S[1] - R[1]) / l], th = Math.acos(Math.max(-1, Math.min(1, v[0] * w[0] + v[1] * w[1])));
            ex[k] = Math.max(ex[k], th < 0.03 ? 0.005 : o.arc && th < 0.3 ? o.e / 2 * Math.tan(th) + 0.003 : Math.min(o.e / 2 * Math.tan(Math.min(th, PI / 2) / 2) / Math.tan(PI / 4), o.e / 2));
          });
        });
      });
      var spans = [[-ex[0], L + ex[1]]];
      s.cut.forEach(function (c) { var n = []; spans.forEach(function (r) { if (c[1] <= r[0] || c[0] >= r[1]) { n.push(r); return; } if (c[0] - r[0] > 0.002) n.push([r[0], c[0]]); if (r[1] - c[1] > 0.002) n.push([c[1], r[1]]); }); spans = n; });
      var h = s.e / 2, nx = -u[1] * h, ny = u[0] * h;
      spans.forEach(function (r) {
        var a = [s.a[0] + u[0] * r[0], s.a[1] + u[1] * r[0]], b = [s.a[0] + u[0] * r[1], s.a[1] + u[1] * r[1]];
        Q.push({ q: [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]], d: s.arc ? [1, !s.k1, 1, !s.k0] : [1, 1, 1, 1], l: s.l, i: s.i });
      });
    });
    // los tramos de un muro curvo comparten las esquinas para no dejar ranuras
    for (var i = 1; i < T.length; i++) if (T[i].arc && T[i].k0 && T[i - 1].i === T[i].i) { var A = Q.filter(function (q) { return q.i === T[i].i; }); if (arcs.indexOf(T[i].i) < 0) { arcs.push(T[i].i); for (var j = 1; j < A.length; j++) { var m1 = mid(A[j - 1].q[1], A[j].q[0]), m2 = mid(A[j - 1].q[2], A[j].q[3]); A[j - 1].q[1] = A[j].q[0] = m1; A[j - 1].q[2] = A[j].q[3] = m2; } } }
    Q.forEach(function (S, si) {
      for (var k = 0; k < 4; k++) {
        if (!S.d[k]) continue; var a = S.q[k], b = S.q[(k + 1) % 4], hid = [];
        Q.forEach(function (o, oi) {
          if (o === S) return; var r = clip(a, b, o.q); if (r) hid.push(r);
          if (oi < si) for (var m = 0; m < 4; m++) if (o.d[m]) { r = encima(a, b, o.q[m], o.q[(m + 1) % 4]); if (r) hid.push(r); } // caras coincidentes: se dibujan una vez
        });
        hid.sort(function (x, y) { return x[0] - y[0]; }); var t = 0;
        hid.concat([[1, 1]]).forEach(function (r) { if (r[0] - t > 1e-4) out.push({ a: lerp(a, b, t), b: lerp(a, b, r[0]), l: S.l }); t = Math.max(t, r[1]); });
      }
    });
    return { quads: Q, lineas: out };
  }
  function encima(a, b, c, d) { // parte de a–b que coincide con c–d
    var L = dist(a, b); if (L < 1e-6) return null; var u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], g = function (p) { return Math.abs((p[1] - a[1]) * u[0] - (p[0] - a[0]) * u[1]); }, h = function (p) { return ((p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]) / L; };
    if (g(c) > 1e-4 || g(d) > 1e-4) return null; var t0 = Math.max(0, Math.min(h(c), h(d))), t1 = Math.min(1, Math.max(h(c), h(d))); return t1 - t0 > 1e-6 ? [t0, t1] : null;
  }
  function mid(a, b) { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
  function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  function clip(a, b, q) { // parte del segmento estrictamente dentro del cuadrilátero convexo
    var t0 = 0, t1 = 1, s = 0, i; for (i = 0; i < 4; i++) { var c = q[i], d = q[(i + 1) % 4]; s += c[0] * d[1] - d[0] * c[1]; } s = s < 0 ? -1 : 1;
    for (i = 0; i < 4; i++) {
      var p = q[i], r = q[(i + 1) % 4], L = dist(p, r); if (L < 1e-9) continue; var nx = -(r[1] - p[1]) / L * s, ny = (r[0] - p[0]) / L * s, da = (a[0] - p[0]) * nx + (a[1] - p[1]) * ny - 1e-4, db = (b[0] - p[0]) * nx + (b[1] - p[1]) * ny - 1e-4;
      if (da < 0 && db < 0) return null; if (da < 0) t0 = Math.max(t0, da / (da - db)); else if (db < 0) t1 = Math.min(t1, da / (da - db));
    }
    return t1 - t0 > 1e-6 ? [t0, t1] : null;
  }

  /* ---------- Espacios cerrados por muros (caras del grafo de ejes) ---------- */
  function espacios(ents) {
    var T = tramos(ents).map(function (s) { return { a: s.a.slice(), b: s.b.slice(), e: s.e, arc: s.arc }; }), nodes = [], edges = {}, i;
    // un extremo que termina en la cara de otro muro se lleva a su eje
    T.forEach(function (s) { ['a', 'b'].forEach(function (k) { T.forEach(function (o) { if (o === s) return; var r = segDist(s[k], o.a, o.b); if (r.d > 1e-6 && r.d < o.e / 2 + 0.03 && !(dist(s[k], o.a) < 1e-6 || dist(s[k], o.b) < 1e-6)) s[k] = r.q; }); }); });
    function node(p) { for (var n = 0; n < nodes.length; n++) if (Math.abs(nodes[n][0] - p[0]) < 0.006 && Math.abs(nodes[n][1] - p[1]) < 0.006) return n; nodes.push(p); return nodes.length - 1; }
    T.forEach(function (s) {
      var ts = [0, 1];
      T.forEach(function (o) { if (o === s) return; var x = cruce(s.a, s.b, o.a, o.b); if (x) ts.push(Math.max(0, Math.min(1, x.t))); else [o.a, o.b].forEach(function (q) { var r = segDist(q, s.a, s.b); if (r.d < 0.004) ts.push(r.t); }); });
      ts.sort(function (a, b) { return a - b; });
      for (i = 0; i + 1 < ts.length; i++) { var u = node(lerp(s.a, s.b, ts[i])), v = node(lerp(s.a, s.b, ts[i + 1])); if (u !== v) { var k = Math.min(u, v) + '_' + Math.max(u, v); edges[k] = Math.max(edges[k] || 0, s.e); } }
    });
    var adj = nodes.map(function () { return []; });
    Object.keys(edges).forEach(function (k) { var q = k.split('_'); adj[+q[0]].push(+q[1]); adj[+q[1]].push(+q[0]); });
    var go = true; while (go) { go = false; for (i = 0; i < adj.length; i++) if (adj[i].length === 1) { var o = adj[i][0]; adj[o] = adj[o].filter(function (x) { return x !== i; }); adj[i] = []; go = true; } } // muros sueltos no encierran
    adj.forEach(function (l, n) { l.sort(function (a, b) { return Math.atan2(nodes[a][1] - nodes[n][1], nodes[a][0] - nodes[n][0]) - Math.atan2(nodes[b][1] - nodes[n][1], nodes[b][0] - nodes[n][0]); }); });
    var used = {}, faces = [], holes = [];
    adj.forEach(function (l, n) { l.forEach(function (m) {
      if (used[n + '>' + m]) return; var u = n, v = m, loop = [], guard = 0;
      while (!used[u + '>' + v] && guard++ < 20000) { used[u + '>' + v] = 1; loop.push(u); var L = adj[v], k = L.indexOf(u), w = L[(k - 1 + L.length) % L.length]; u = v; v = w; }
      var P = loop.map(function (x) { return nodes[x]; }), A = area(P), es = loop.map(function (x, j) { var y = loop[(j + 1) % loop.length]; return edges[Math.min(x, y) + '_' + Math.max(x, y)]; });
      if (A > 0.2) faces.push({ p: P, e: es, a: A }); else if (A < -0.2) holes.push({ p: P, e: es, a: -A });
    }); });
    faces.forEach(function (f) { f.neta = Math.abs(area(inset(f.p, f.e))); f.h = []; });
    holes.forEach(function (h) { // isla de muros dentro de un espacio
      var q = [h.p[0], mid(h.p[0], h.p[1])], best = null;
      faces.forEach(function (f) { if (f.a > h.a + 0.01 && !f.p.some(function (x) { return dist(x, h.p[0]) < 0.006; }) && dentro(q[0], f.p) && dentro(q[1], f.p) && (!best || f.a < best.a)) best = f; });
      if (best) { best.neta -= Math.abs(area(inset(h.p, h.e))); best.h.push(h.p); }
    });
    return faces;
  }
  function area(p) { var s = 0; for (var i = 0; i < p.length; i++) { var q = p[(i + 1) % p.length]; s += p[i][0] * q[1] - q[0] * p[i][1]; } return s / 2; }
  function inset(p, es) { // contorno interior: cada lado se mete medio espesor
    var n = p.length, o = [], ln = function (i) { var a = p[i], b = p[(i + 1) % n], L = dist(a, b), h = es[i] / 2, nx = -(b[1] - a[1]) / L * h, ny = (b[0] - a[0]) / L * h; return [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny]]; };
    for (var i = 0; i < n; i++) { var A = ln((i - 1 + n) % n), B = ln(i), x1 = A[1][0] - A[0][0], y1 = A[1][1] - A[0][1], x2 = B[1][0] - B[0][0], y2 = B[1][1] - B[0][1], k = x1 * y2 - y1 * x2; if (Math.abs(k) < 1e-3 * Math.hypot(x1, y1) * Math.hypot(x2, y2)) { o.push(A[1], B[0]); continue; } var t = ((B[0][0] - A[0][0]) * y2 - (B[0][1] - A[0][1]) * x2) / k; o.push([A[0][0] + t * x1, A[0][1] + t * y1]); }
    return o;
  }
  function espacioEn(F, p) { var b = null; F.forEach(function (f) { if (dentro(p, f.p) && !f.h.some(function (h) { return dentro(p, h); }) && (!b || f.a < b.a)) b = f; }); return b; }

  /* ---------- Puertas y cotas ---------- */
  function hojas(e) { // bisagra (h), punta de la hoja abierta (t) y punto de cierre (z)
    var u = [Math.cos(e.a), Math.sin(e.a)], n = [-u[1] * (e.sd || 1), u[0] * (e.sd || 1)], h = e.w / 2, P = function (s, k, w) { return [e.x + u[0] * s + n[0] * k * w, e.y + u[1] * s + n[1] * k * w]; }, hd = e.hd || 1;
    if (e.k === 'do') return [-1, 1].map(function (s) { return { h: P(s * h, 0, 0), t: P(s * h, 1, h), z: P(0, 0, 0), r: h }; });
    return [{ h: P(-hd * h, 0, 0), t: P(-hd * h, 1, e.w), z: P(hd * h, 0, 0), r: e.w }];
  }
  function cota(e) {
    var a = e.a, b = e.b, u, n, p, q;
    if (e.m === 'h') { u = [1, 0]; n = [0, 1]; p = [a[0], a[1] + e.o]; q = [b[0], a[1] + e.o]; }
    else if (e.m === 'v') { u = [0, 1]; n = [1, 0]; p = [a[0] + e.o, a[1]]; q = [a[0] + e.o, b[1]]; }
    else { var L = dist(a, b) || 1; u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; n = [-u[1], u[0]]; p = [a[0] + n[0] * e.o, a[1] + n[1] * e.o]; q = [b[0] + n[0] * e.o, b[1] + n[1] * e.o]; }
    return { p: p, q: q, L: dist(p, q) };
  }
  function m2(v) { return v.toFixed(2); }

  /* ---------- Entidades → primitivas ----------
     o: { esc, luz (fondo claro), dxf } · primitivas: { k:'p', d:[[M|L|C|Z, …]], s, w(mm), da, f, l } · { k:'c', x, y, r } · { k:'t', x, y, s, h, al, rot, b, c } */
  function tinta(c, luz) {
    if (!c || c === 'auto') return luz ? '#18202B' : '#F3F5F7'; if (!luz) return c;
    var n = parseInt(c.slice(1), 16), v = [n >> 16 & 255, n >> 8 & 255, n & 255], L = (0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]) / 255, k = L > 0.42 ? 0.42 / L : 1;
    return '#' + v.map(function (x) { return ('0' + Math.round(x * k).toString(16)).slice(-2); }).join('');
  }
  function primitivas(doc, ents, o) {
    var out = [], esc = o.esc || doc.esc, mm = esc / 1000, W = {}, F = null, capas = {};
    doc.capas.forEach(function (c) { capas[c.id] = c; });
    function pt(e, x) { var c = capas[e.l] || doc.capas[0]; x.l = c.id; x.w = x.w || c.w; if (x.k === 't') x.c = tinta(c.c, o.luz); else { if (x.s !== null) x.s = tinta(c.c, o.luz); if (x.f === 1) x.f = tinta(c.c, o.luz); if (x.da == null) x.da = !!c.dash; } out.push(x); }
    function poly(e, p, cl, x) { var d = p.map(function (q, i) { return [i ? 'L' : 'M', q[0], q[1]]; }); if (cl) d.push(['Z']); pt(e, Object.assign({ k: 'p', d: d }, x)); }
    function bz(e, B, cl, x) { var d = [['M', B[0][0][0], B[0][0][1]]]; B.forEach(function (q) { d.push(['C', q[1][0], q[1][1], q[2][0], q[2][1], q[3][0], q[3][1]]); }); if (cl) d.push(['Z']); pt(e, Object.assign({ k: 'p', d: d }, x)); }
    // muros: relleno suave y contorno unido
    var mu = ents.filter(function (e) { return e.t === 'wall' || e.t === 'warc'; });
    if (mu.length) {
      var Mu = muros(ents);
      if (!o.dxf) Mu.quads.forEach(function (q) { poly(q, q.q, true, { s: null, f: o.luz ? '#D5DAE3' : '#3A465C', da: false }); });
      Mu.lineas.forEach(function (s) { poly(s, [s.a, s.b], false, { da: false }); });
    }
    ents.forEach(function (e) {
      switch (e.t) {
        case 'pl': poly(e, e.p, e.c); break;
        case 'circ': pt(e, { k: 'c', x: e.c[0], y: e.c[1], r: e.r }); break;
        case 'arc': bz(e, arcBez(e.c, e.r, e.a0, e.a1)); break;
        case 'sp': if (e.p.length === 2 && !e.c) poly(e, e.p); else bz(e, bez(e.p, e.c), e.c); break;
        case 'door': {
          var u = [Math.cos(e.a), Math.sin(e.a)], n = [-u[1], u[0]], h = e.w / 2, th = (e.e || 0.15) / 2, sd = e.sd || 1, P = function (s, k) { return [e.x + u[0] * s + n[0] * k, e.y + u[1] * s + n[1] * k]; };
          if (e.k === 'va') { poly(e, [P(-h, -th), P(h, -th)], false, { da: true }); poly(e, [P(-h, th), P(h, th)], false, { da: true }); }
          else if (e.k === 'co') { poly(e, [P(-h, 0), P(0.04, 0), P(0.04, 0.04), P(-h, 0.04)], true); poly(e, [P(-0.04, -0.04), P(h, -0.04), P(h, 0), P(-0.04, 0)], true); }
          else if (e.k === 'po') { poly(e, [P(-h, -0.02), P(h, -0.02), P(h, 0.02), P(-h, 0.02)], true); poly(e, [P(-h, th * sd), P(-h, th * sd + 0.6 * sd), P(h, th * sd + 0.6 * sd), P(h, th * sd)], false, { da: true }); }
          else hojas(e).forEach(function (H) {
            var g = 0.04, w = [(H.z[0] - H.h[0]) / H.r * g, (H.z[1] - H.h[1]) / H.r * g]; poly(e, [H.h, H.t, [H.t[0] + w[0], H.t[1] + w[1]], [H.h[0] + w[0], H.h[1] + w[1]]], true);
            var A = Math.atan2(H.t[1] - H.h[1], H.t[0] - H.h[0]), B = Math.atan2(H.z[1] - H.h[1], H.z[0] - H.h[0]), dA = B - A; while (dA > PI) dA -= 2 * PI; while (dA < -PI) dA += 2 * PI; bz(e, arcBez(H.h, H.r, A, A + dA), false, { w: 0.13 });
          });
          break;
        }
        case 'win': {
          var u2 = [Math.cos(e.a), Math.sin(e.a)], n2 = [-u2[1], u2[0]], h2 = e.w / 2, t2 = (e.e || 0.15) / 2, P2 = function (s, k) { return [e.x + u2[0] * s + n2[0] * k, e.y + u2[1] * s + n2[1] * k]; };
          poly(e, [P2(-h2, -t2), P2(h2, -t2), P2(h2, t2), P2(-h2, t2)], true); poly(e, [P2(-h2, -0.015), P2(h2, -0.015)]); poly(e, [P2(-h2, 0.015), P2(h2, 0.015)]); break;
        }
        case 'dim': {
          var D = cota(e), L = D.L || 1, v = [(D.q[0] - D.p[0]) / L, (D.q[1] - D.p[1]) / L], g = 1.2 * mm, ov = 1.8 * mm;
          [[e.a, D.p], [e.b, D.q]].forEach(function (k) { var l = dist(k[0], k[1]); if (l > g) { var w = [(k[1][0] - k[0][0]) / l, (k[1][1] - k[0][1]) / l]; poly(e, [[k[0][0] + w[0] * g, k[0][1] + w[1] * g], [k[1][0] + w[0] * ov, k[1][1] + w[1] * ov]], false, { da: false }); } });
          poly(e, [[D.p[0] - v[0] * ov, D.p[1] - v[1] * ov], [D.q[0] + v[0] * ov, D.q[1] + v[1] * ov]], false, { da: false });
          [D.p, D.q].forEach(function (q) { var t = 1.1 * mm, w = rot(v, -PI / 4); poly(e, [[q[0] - w[0] * t, q[1] - w[1] * t], [q[0] + w[0] * t, q[1] + w[1] * t]], false, { w: 0.4, da: false }); });
          var ro = Math.atan2(v[1], v[0]); if (ro > PI / 2 - 1e-4) ro -= PI; if (ro <= -PI / 2 - 1e-4) ro += PI; var c = mid(D.p, D.q), up = rot([0, -1.1 * mm], ro);
          pt(e, { k: 't', x: c[0] + up[0], y: c[1] + up[1], s: m2(D.L), h: 2.3 * mm, al: 'm', rot: ro }); break;
        }
        case 'text': String(e.s || '').split('\n').forEach(function (s, i) { var H = mmTexto(e) * mm, q = rot([0, i * H * 1.4], e.a || 0); pt(e, { k: 't', x: e.x + q[0], y: e.y + q[1], s: s, h: H, al: 's', rot: e.a || 0 }); }); break;
        case 'room': {
          if (!F) F = o.F || espacios(o.todos || ents); var f = espacioEn(F, [e.x, e.y]), H2 = mmTexto(e) * mm;
          pt(e, { k: 't', x: e.x, y: e.y, s: e.n, h: H2, al: 'm', b: 1 }); if (f) pt(e, { k: 't', x: e.x, y: e.y + H2 * 1.35, s: m2(f.neta) + ' m²', h: H2 * 0.78, al: 'm' }); break;
        }
        case 'sym': {
          var B = pieza(e), kx = e.w / B.w, ky = e.d / B.d, ks = Math.min(kx, ky), sx = e.fx ? -kx : kx, G = function (x, y) { var q = rot([x * sx, y * ky], e.a || 0); return [e.x + q[0], e.y + q[1]]; };
          B.f.forEach(function (s) {
            if (s[0] === 'r' || s[0] === 'R') poly(e, [G(s[1], s[2]), G(s[1] + s[3], s[2]), G(s[1] + s[3], s[2] + s[4]), G(s[1], s[2] + s[4])], true, s[0] === 'R' ? { f: 1 } : null);
            else if (s[0] === 'c') { var c0 = G(s[1], s[2]); if (Math.abs(kx - ky) < 0.02) pt(e, { k: 'c', x: c0[0], y: c0[1], r: s[3] * ks }); else elip(s[1], s[2], s[3], 0, 2 * PI, true); }
            else if (s[0] === 'e') bz(e, arcBez([0, 0], 1, 0, 2 * PI).map(function (b) { return b.map(function (p) { return G(p[0] * B.w / 2, p[1] * B.d / 2); }); }), true);
            else if (s[0] === 'a') elip(s[1], s[2], s[3], s[4] * PI / 180, s[5] * PI / 180, false);
            else if (s[0] === 'l') { var q = []; for (var i = 1; i < s.length; i += 2) q.push(G(s[i], s[i + 1])); poly(e, q); }
            else if (s[0] === 't') { var gi = Math.cos(e.a || 0) < -0.01, t0 = G(s[2], s[3] + s[4] * (gi ? -0.36 : 0.36)), ra = Math.round(((e.a || 0) + (gi ? PI : 0)) * 1e6) / 1e6; /* el letrero nunca queda de cabeza */ pt(e, { k: 't', x: t0[0], y: t0[1], s: s[1], h: s[4] * ks, al: 'm', rot: ra }); }
          });
          function elip(cx, cy, r, a0, a1, cl) { bz(e, arcBez([cx, cy], r, a0, a1).map(function (b) { return b.map(function (p) { return G(p[0], p[1]); }); }), cl); }
        }
      }
    });
    return out;
  }

  /* ---------- Primitivas → SVG ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function f3(v) { var r = Math.round(v * 1000) / 1000; return String(Object.is(r, -0) ? 0 : r); }
  // v: { k (unidades por metro), x, y (traslado), px (grosor fijo en pantalla) , kw (unidades por mm de grosor) }
  function aSvg(P, v) {
    var o = [], X = function (x) { return f3(x * v.k + (v.x || 0)); }, Y = function (y) { return f3(y * v.k + (v.y || 0)); }, last = null;
    P.forEach(function (p) {
      if (p.l !== last) { if (last !== null) o.push('</g>'); o.push('<g data-cad-layer="' + esc(p.l) + '" stroke-linecap="round" stroke-linejoin="round">'); last = p.l; }
      if (p.k === 't') { o.push('<text x="' + X(p.x) + '" y="' + Y(p.y) + '" font-family="Inter,Arial,Helvetica,sans-serif" font-size="' + f3(p.h * v.k / 0.72) + '"' + (p.b ? ' font-weight="700"' : '') + (p.al === 'm' ? ' text-anchor="middle"' : p.al === 'e' ? ' text-anchor="end"' : '') + ' fill="' + p.c + '"' + (p.rot ? ' transform="rotate(' + f3(p.rot * 180 / PI) + ' ' + X(p.x) + ' ' + Y(p.y) + ')"' : '') + '>' + esc(p.s) + '</text>'); return; }
      var w = v.px ? Math.max(1, p.w * 3.4) : p.w * (v.kw || 1), at = ' fill="' + (p.f || 'none') + '"' + (p.s ? ' stroke="' + p.s + '" stroke-width="' + f3(w) + '"' : ' stroke="none"') + (p.da ? ' stroke-dasharray="' + f3((v.px ? 9 : 2.4 * (v.kw || 1))) + ' ' + f3((v.px ? 6 : 1.4 * (v.kw || 1))) + '"' : '') + (v.px ? ' vector-effect="non-scaling-stroke"' : '');
      if (p.k === 'c') o.push('<circle cx="' + X(p.x) + '" cy="' + Y(p.y) + '" r="' + f3(p.r * v.k) + '"' + at + '/>');
      else o.push('<path d="' + p.d.map(function (c) { var s = c[0]; for (var i = 1; i < c.length; i += 2) s += (i > 1 ? ' ' : '') + X(c[i]) + ' ' + Y(c[i + 1]); return s; }).join('') + '"' + at + '/>');
    });
    if (last !== null) o.push('</g>');
    return o.join('');
  }
  function visibles(doc, lv) { var on = {}; doc.capas.forEach(function (c) { on[c.id] = c.on !== false; }); return doc.ents.filter(function (e) { return (e.lv | 0) === lv && on[e.l]; }); }
  function deNivel(doc, lv) { return doc.ents.filter(function (e) { return (e.lv | 0) === lv; }); }

  /* SVG 1:1 en metros para AutoCAD: data-pxm lleva la escala al conversor SVG → DXF */
  function svgCad(doc, lv) {
    var E = visibles(doc, lv), b = caja(E, doc.esc) || [0, 0, 10, 10], k = 100, m = 1, w = (b[2] - b[0] + 2 * m) * k, h = (b[3] - b[1] + 2 * m) * k;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + f3(w) + ' ' + f3(h) + '" width="' + f3(w) + '" height="' + f3(h) + '"><g data-pxm="100">' + aSvg(primitivas(doc, E, { luz: true, dxf: true, todos: deNivel(doc, lv) }), { k: k, x: (m - b[0]) * k, y: (m - b[1]) * k, kw: 1 }) + '</g></svg>';
  }

  /* ---------- Lámina a escala exacta (unidades = mm de papel) ---------- */
  function zona(h) { var tw = h.w > 500 ? 90 : h.w > 330 ? 72 : 58, m = h.w > 500 ? 12 : 8; return { m: m, tw: tw, x: m + 4, y: m + 4, w: h.w - 2 * m - tw - 8, h: h.h - 2 * m - 8 }; }
  function cabe(doc, lv, es) { var b = caja(visibles(doc, lv), es || doc.esc), z = zona(HOJAS[doc.hoja]), k = 1000 / (es || doc.esc); return !b || ((b[2] - b[0]) * k <= z.w && (b[3] - b[1]) * k <= z.h); }
  function escalaIdeal(doc, lv) { for (var i = 0; i < ESCALAS.length; i++) if (cabe(doc, lv, ESCALAS[i])) return ESCALAS[i]; return ESCALAS[ESCALAS.length - 1]; }
  function resumen(doc, lv) {
    var F = espacios(deNivel(doc, lv)), L = deNivel(doc, lv).filter(function (e) { return e.t === 'room'; }), o = [];
    F.forEach(function (f) { var n = L.filter(function (e) { return espacioEn(F, [e.x, e.y]) === f; }); o.push({ n: n.map(function (e) { return e.n; }).join(' · ') || 'Sin nombre', m2: f.neta }); });
    return o;
  }
  function lamina(doc, lv) {
    var H = HOJAS[doc.hoja], z = zona(H), k = 1000 / doc.esc, E = visibles(doc, lv), b = caja(E, doc.esc) || [0, 0, 1, 1], P = primitivas(doc, E, { luz: true, todos: deNivel(doc, lv) }), me = doc.meta || {};
    var ox = z.x + z.w / 2 - (b[0] + b[2]) / 2 * k, oy = z.y + z.h / 2 - (b[1] + b[3]) / 2 * k, Q = P.map(function (p) { return mover(p, k, ox, oy); });
    var INK = '#0B0F17', GOLD = '#B8932A', MUT = '#5A6475', tx = H.w - z.m - z.tw, x0 = tx + 4, wI = z.tw - 8, y = z.m, A = function (d, s, w, f) { Q.push({ k: 'p', d: d, s: s, w: w || 0.2, f: f || null, l: 'R-CUADRO' }); };
    function R(x, y, w, h, s, lw, f) { A([['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']], s, lw, f); }
    function T(x, y, s, h, o) { o = o || {}; Q.push({ k: 't', x: x, y: y, s: s, h: h * 0.72, al: o.al || 's', b: o.b, c: o.c || INK, l: 'R-CUADRO' }); }
    function corto(s, h, w) { s = String(s || ''); var n = Math.floor(w / (h * 0.52)); return s.length > n ? s.slice(0, Math.max(1, n - 1)) + '…' : s; }
    R(z.m, z.m, H.w - 2 * z.m, H.h - 2 * z.m, INK, 0.6); A([['M', tx, z.m], ['L', tx, H.h - z.m]], INK, 0.35);
    R(tx, z.m, z.tw, 21, null, 0, INK); R(tx, z.m + 21, z.tw, 0.9, null, 0, '#D4AF37');
    T(tx + z.tw / 2, z.m + 11, (me.marca || 'RINOVAIA').toUpperCase().split('').join(' '), 5.2, { al: 'm', b: 1, c: '#FFFFFF' }); T(tx + z.tw / 2, z.m + 16.5, me.lema || 'Arquitectura · Ingeniería · Construcción', 2.3, { al: 'm', c: '#C0C6D4' });
    y += 28; [['PROYECTO', me.proyecto || 'Proyecto sin nombre', 4], ['PLANO', me.titulo || 'Boceto arquitectónico', 3.4], ['NIVEL', doc.niveles[lv] || '', 3.2], ['CLIENTE', me.cliente || '—', 3], ['DIBUJÓ', me.dibujo || '—', 3]].forEach(function (r) { T(x0, y, r[0], 2, { c: GOLD, b: 1 }); y += r[2] + 1.2; T(x0, y, corto(r[1], r[2], wI), r[2], { b: r[0] === 'PROYECTO' }); y += 2.4; A([['M', x0, y], ['L', x0 + wI, y]], '#DDE2EA', 0.15); y += 4; });
    var piso = H.h - z.m - 47, S = resumen(doc, lv).sort(function (a, c) { return c.m2 - a.m2; });
    if (S.length && y < piso - 10) { T(x0, y, 'ÁREAS ÚTILES', 2, { c: GOLD, b: 1 }); y += 4; var tot = 0; S.forEach(function (s, i) { tot += s.m2; if (y < piso - 7) { T(x0, y, corto(s.n, 2.4, wI - 16), 2.4); T(x0 + wI, y, m2(s.m2) + ' m²', 2.4, { al: 'e' }); y += 3.7; } }); T(x0, y + 0.6, 'Total interior', 2.4, { b: 1 }); T(x0 + wI, y + 0.6, m2(tot) + ' m²', 2.4, { al: 'e', b: 1 }); y += 6; }
    var cs = doc.capas.filter(function (c) { return E.some(function (e) { return e.l === c.id; }); });
    if (cs.length && y < piso - 8) { T(x0, y, 'CAPAS', 2, { c: GOLD, b: 1 }); y += 4; cs.forEach(function (c) { if (y > piso - 2) return; Q.push({ k: 'p', d: [['M', x0, y - 0.8], ['L', x0 + 8, y - 0.8]], s: tinta(c.c, true), w: Math.max(0.3, c.w), da: !!c.dash, l: 'R-CUADRO' }); T(x0 + 10, y, corto(c.n, 2.3, wI - 10), 2.3); y += 3.6; }); }
    // escala gráfica
    var u = [0.5, 1, 2, 5, 10, 20, 50].filter(function (v) { return v * k * 4 <= wI - 4; }).pop() || 0.5, gy = H.h - z.m - 38; A([['M', tx, gy - 6], ['L', tx + z.tw, gy - 6]], INK, 0.25);
    for (var i = 0; i < 4; i++) R(x0 + i * u * k, gy, u * k, 1.6, INK, 0.15, i % 2 ? '#FFFFFF' : INK);
    [0, 2, 4].forEach(function (i) { T(x0 + i * u * k, gy + 5, (i * u) + (i === 4 ? ' m' : ''), 2.2, { al: i ? 'm' : 's' }); });
    T(x0, gy + 13, 'ESCALA', 2, { c: GOLD, b: 1 }); T(x0, gy + 18.5, '1:' + doc.esc, 5, { b: 1 }); T(x0 + wI / 2, gy + 13, 'CLAVE', 2, { c: GOLD, b: 1 }); T(x0 + wI / 2, gy + 18.5, me.clave || 'BO-0' + (lv + 1), 5, { b: 1 });
    T(x0, gy + 25, 'Cotas en metros · hoja ' + H.n, 2.2, { c: MUT }); T(x0, gy + 28.6, me.fecha || new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }), 2.2, { c: MUT }); T(x0, gy + 32.4, 'Boceto preliminar: no usar para construir.', 2.2, { c: MUT });
    return { w: H.w, h: H.h, p: Q };
  }
  function mover(p, k, x, y) { var q = Object.assign({}, p); if (p.k === 'p') q.d = p.d.map(function (c) { return c.map(function (v, i) { return i ? v * k + (i % 2 ? x : y) : v; }); }); else { q.x = p.x * k + x; q.y = p.y * k + y; if (p.k === 'c') q.r = p.r * k; else q.h = p.h * k; } return q; }
  function laminaSvg(L) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + L.w + ' ' + L.h + '" width="' + L.w + 'mm" height="' + L.h + 'mm"><rect width="' + L.w + '" height="' + L.h + '" fill="#FFFFFF"/>' + aSvg(L.p, { k: 1, kw: 1 }) + '</svg>'; }

  /* ---------- PDF vectorial al tamaño real del papel ----------
     ancho(texto, negrita) → ancho relativo a 1 pt (lo da el lienzo del navegador con Arial/Helvetica). */
  var W1252 = { 0x20AC: 128, 0x2026: 133, 0x2018: 145, 0x2019: 146, 0x201C: 147, 0x201D: 148, 0x2022: 149, 0x2013: 150, 0x2014: 151, 0x2033: 34, 0x2032: 39 };
  function win(s) { return String(s).replace(/[^\x20-\x7e]/g, function (c) { var n = c.charCodeAt(0); n = n >= 0xA0 && n <= 0xFF ? n : W1252[n] || 63; return '\\' + ('00' + n.toString(8)).slice(-3); }).replace(/[()]/g, '\\$&'); }
  function pdf(Ls, ancho) {
    var objs = [], K = 72 / 25.4, add = function (s) { objs.push(s); return objs.length; }, n = function (v) { return (Math.round(v * 1000) / 1000).toString(); }, rgb = function (c) { var v = parseInt(c.slice(1), 16); return [v >> 16 & 255, v >> 8 & 255, v & 255].map(function (x) { return n(x / 255); }).join(' '); };
    add('<< /Type /Catalog /Pages 2 0 R >>'); add(''); add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'); add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    var kids = Ls.map(function (L) {
      var o = ['1 J 1 j'], X = function (x) { return n(x * K); }, Y = function (y) { return n((L.h - y) * K); };
      L.p.forEach(function (p) {
        if (p.k === 't') { var fs = p.h / 0.72 * K, w = ancho ? ancho(p.s, p.b) * fs : p.s.length * fs * 0.5, dx = p.al === 'm' ? w / 2 : p.al === 'e' ? w : 0, a = -(p.rot || 0), c = Math.cos(a), s = Math.sin(a), px = p.x * K - dx * c, py = (L.h - p.y) * K - dx * s; o.push('BT /F' + (p.b ? 2 : 1) + ' ' + n(fs) + ' Tf ' + rgb(p.c) + ' rg ' + [c, s, -s, c, px, py].map(n).join(' ') + ' Tm (' + win(String(p.s).replace(/\\/g, '/')) + ') Tj ET'); return; }
        var d = p.k === 'c' ? [['M', p.x + p.r, p.y]].concat(arcBez([p.x, p.y], p.r, 0, 2 * PI).map(function (b) { return ['C', b[1][0], b[1][1], b[2][0], b[2][1], b[3][0], b[3][1]]; }), [['Z']]) : p.d;
        var st = (p.s ? rgb(p.s) + ' RG ' + n(p.w * K) + ' w ' + (p.da ? '[' + n(2.4 * K) + ' ' + n(1.4 * K) + '] 0 d ' : '[] 0 d ') : '') + (p.f ? rgb(p.f) + ' rg ' : '');
        o.push(st + d.map(function (c) { if (c[0] === 'Z') return 'h'; var s = []; for (var i = 1; i < c.length; i += 2) s.push(X(c[i]), Y(c[i + 1])); return s.join(' ') + ' ' + { M: 'm', L: 'l', C: 'c' }[c[0]]; }).join(' ') + ' ' + (p.s && p.f ? 'B' : p.f ? 'f' : 'S'));
      });
      var s = o.join('\n'), c = add('<< /Length ' + s.length + ' >>\nstream\n' + s + '\nendstream');
      return add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + n(L.w * K) + ' ' + n(L.h * K) + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + c + ' 0 R >>');
    });
    objs[1] = '<< /Type /Pages /Count ' + kids.length + ' /Kids [' + kids.map(function (k) { return k + ' 0 R'; }).join(' ') + '] >>';
    var t = '%PDF-1.4\n', off = []; objs.forEach(function (b, i) { off.push(t.length); t += (i + 1) + ' 0 obj\n' + b + '\nendobj\n'; });
    var xr = t.length; t += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + off.map(function (v) { return ('000000000' + v).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xr + '\n%%EOF';
    var u = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) u[i] = t.charCodeAt(i) & 255; return u;
  }

  /* ---------- Edición ---------- */
  // g: función punto → punto · an: giro que se suma a los ángulos · es: espejo (ángulo del eje) o null
  function transformar(e, g, an, es) {
    var o = clone(e), P = function (p) { var q = g(p); return [r5(q[0]), r5(q[1])]; }, A = function (a) { return es != null ? 2 * es - a : a + (an || 0); };
    if (o.p) o.p = o.p.map(P);
    if (o.c && Array.isArray(o.c)) { o.c = P(o.c); if (o.a0 != null) { if (es != null) { var a0 = A(o.a1), a1 = A(o.a0); var k = norm(a0) - a0; o.a0 = a0 + k; o.a1 = a1 + k; } else { o.a0 += an || 0; o.a1 += an || 0; } } }
    if (e.t === 'dim') { var c0 = cota(e), m0 = g(mid(c0.p, c0.q)); o.a = P(e.a); o.b = P(e.b); if (o.m !== 'a' && an && Math.abs(Math.sin(2 * an)) > 0.01) o.m = 'a'; else if (o.m !== 'a' && (Math.abs(Math.cos(an || 0)) < 0.01 || (es != null && Math.abs(Math.cos(2 * es)) < 0.01))) o.m = o.m === 'h' ? 'v' : 'h'; o.o = desfaseCota(o, m0); }
    if (o.x != null) { var q = P([o.x, o.y]); o.x = q[0]; o.y = q[1]; if (o.t === 'text' || o.t === 'room') { if (es == null && o.t === 'text') o.a = norm((o.a || 0) + (an || 0)); } else { o.a = A(o.a || 0); if (es != null) { if (o.t === 'sym') { o.a += PI; if (o.fx) delete o.fx; else o.fx = 1; } else o.sd = -(o.sd || 1); } } }
    return o;
  }
  function r5(v) { return Math.round(v * 1e5) / 1e5; }
  function desfaseCota(e, p) { if (e.m === 'h') return p[1] - e.a[1]; if (e.m === 'v') return p[0] - e.a[0]; var L = dist(e.a, e.b) || 1; return ((p[1] - e.a[1]) * (e.b[0] - e.a[0]) - (p[0] - e.a[0]) * (e.b[1] - e.a[1])) / L; }
  function desfase(e, d, p) { // paralela a distancia d, del lado del punto p
    var o = clone(e);
    if (e.r) { var s = dist(p, e.c) > e.r ? 1 : -1; o.r = e.r + s * d; return o.r > 0.01 ? o : null; }
    if (e.t !== 'pl' && e.t !== 'wall') return null;
    var P = e.p, n = P.length, best = null, i, m = e.c ? n : n - 1; for (i = 0; i < m; i++) { var a = P[i], b = P[(i + 1) % n], r = segDist(p, a, b); if (!best || r.d < best.d - 1e-9) best = { d: r.d, s: (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) }; }
    var sg = best.s < 0 ? -1 : 1, ln = []; for (i = 0; i < m; i++) { var a1 = P[i], b1 = P[(i + 1) % n], L = dist(a1, b1) || 1, x = -(b1[1] - a1[1]) / L * d * sg, y = (b1[0] - a1[0]) / L * d * sg; ln.push([[a1[0] + x, a1[1] + y], [b1[0] + x, b1[1] + y]]); }
    o.p = P.map(function (q, i) { var A = e.c ? ln[(i - 1 + m) % m] : ln[i - 1], B = ln[i]; if (!A) return B[0]; if (!B) return A[1]; var x1 = A[1][0] - A[0][0], y1 = A[1][1] - A[0][1], x2 = B[1][0] - B[0][0], y2 = B[1][1] - B[0][1], k = x1 * y2 - y1 * x2; if (Math.abs(k) < 1e-9) return B[0]; var t = ((B[0][0] - A[0][0]) * y2 - (B[0][1] - A[0][1]) * x2) / k; return [r5(A[0][0] + t * x1), r5(A[0][1] + t * y1)]; });
    return o;
  }
  // Recorta la parte señalada entre los cruces con otras entidades. null = no hay cruces; [] = se borra completa
  function recortar(e, p, otros) {
    if (['pl', 'wall', 'circ', 'arc', 'warc'].indexOf(e.t) < 0) return null;
    var q = tray(e)[0], acc = [0], i, cuts = [], best = null, cl = e.t === 'circ' || (!!e.c && !Array.isArray(e.c)); for (i = 1; i < q.length; i++) acc.push(acc[i - 1] + dist(q[i - 1], q[i])); var Lt = acc[acc.length - 1];
    for (i = 0; i + 1 < q.length; i++) { var r = segDist(p, q[i], q[i + 1]); if (!best || r.d < best.d) best = { d: r.d, s: acc[i] + r.t * (acc[i + 1] - acc[i]) }; otros.forEach(function (o) { if (o.i === e.i || o.t === 'dim' || o.t === 'text' || o.t === 'room' || o.t === 'door' || o.t === 'win') return; tray(o).forEach(function (z) { for (var j = 0; j + 1 < z.length; j++) { var x = cruce(q[i], q[i + 1], z[j], z[j + 1]); if (x) cuts.push(acc[i] + x.t * (acc[i + 1] - acc[i])); } }); }); }
    cuts = cuts.filter(function (s) { return cl || (s > 0.002 && s < Lt - 0.002); }).sort(function (a, b) { return a - b; }).filter(function (s, i, l) { return !i || s - l[i - 1] > 0.002; });
    if (!cuts.length || (cl && cuts.length < 2)) return null;
    var s0 = cuts.filter(function (s) { return s < best.s; }).pop(), s1 = cuts.filter(function (s) { return s >= best.s; })[0];
    function at(s) { for (var i = 1; i < q.length; i++) if (s <= acc[i] + 1e-9) return lerp(q[i - 1], q[i], (s - acc[i - 1]) / (acc[i] - acc[i - 1] || 1)); return q[q.length - 1]; }
    function part(a, b) { // tramo de a → b (b puede pasar de Lt si es cerrada)
      var o = clone(e); delete o.i; if (Array.isArray(e.c)) { var A0 = e.a0 == null ? 0 : e.a0, A = e.a0 == null ? 2 * PI : e.a1 - e.a0; o.a0 = A0 + a / Lt * A; o.a1 = A0 + b / Lt * A; if (o.t === 'circ') o.t = 'arc'; return o; }
      var P = [at(a)]; for (var k = 0; k < (cl ? 2 : 1); k++) for (var i = 0; i < q.length - (cl ? 1 : 0); i++) { var s = acc[i] + k * Lt; if (s > a + 0.001 && s < b - 0.001) P.push(q[i]); } P.push(at(b > Lt + 1e-9 ? b - Lt : b)); o.p = P.map(function (x) { return [r5(x[0]), r5(x[1])]; }); o.c = 0; return o;
    }
    if (cl) { if (s0 == null) s0 = cuts[cuts.length - 1] - Lt; if (s1 == null) s1 = cuts[0] + Lt; var a = s1 >= Lt ? s1 - Lt : s1, b = s0 < 0 ? s0 + Lt : s0; if (b <= a) b += Lt; return [part(a, b)]; }
    var out = []; if (s0 != null) out.push(part(0, s0)); if (s1 != null) out.push(part(s1, Lt)); return out;
  }
  function aMuro(e, g) { // línea, polilínea, arco o curva → muro
    var o = { t: 'wall', l: e.l, lv: e.lv, e: g };
    if (e.t === 'pl') { o.p = clone(e.p); o.c = e.c ? 1 : 0; return o; } if (e.t === 'arc') { o.t = 'warc'; o.c = e.c; o.r = e.r; o.a0 = e.a0; o.a1 = e.a1; return o; }
    if (e.t === 'circ') { o.t = 'warc'; o.c = e.c; o.r = e.r; o.a0 = 0; o.a1 = 2 * PI; return o; } if (e.t === 'sp') { o.p = tray(e)[0].map(function (p) { return [r3(p[0]), r3(p[1])]; }); o.c = 0; return o; } return null;
  }
  // Cadena de cotas exteriores (arriba y a la izquierda) de los muros rectos
  function cotasAuto(ents, es) {
    var xs = [], ys = [], T = tramos(ents).filter(function (s) { return !s.arc; }), b = caja(ents.filter(function (e) { return e.t === 'wall' || e.t === 'warc'; }), es), o = [], mm = es / 1000;
    if (!b || !T.length) return o;
    T.forEach(function (s) { if (Math.abs(s.a[0] - s.b[0]) < 0.01) xs.push(s.a[0]); if (Math.abs(s.a[1] - s.b[1]) < 0.01) ys.push(s.a[1]); });
    function uni(v) { return v.sort(function (a, c) { return a - c; }).filter(function (x, i, l) { return !i || x - l[i - 1] > 0.05; }); } xs = uni(xs); ys = uni(ys);
    var d1 = 9 * mm, d2 = 16 * mm; function D(a, c, off, m) { o.push({ t: 'dim', a: a, b: c, o: off, m: m, auto: 1 }); }
    for (var i = 0; i + 1 < xs.length; i++) D([xs[i], b[1]], [xs[i + 1], b[1]], -d1, 'h'); if (xs.length > 2) D([xs[0], b[1]], [xs[xs.length - 1], b[1]], -d2, 'h');
    for (i = 0; i + 1 < ys.length; i++) D([b[0], ys[i]], [b[0], ys[i + 1]], -d1, 'v'); if (ys.length > 2) D([b[0], ys[0]], [b[0], ys[ys.length - 1]], -d2, 'v');
    return o;
  }

  /* ---------- Boceto → distribución de los planos de la app (p.sk) ----------
     Cada espacio cerrado por muros se descompone en rectángulos; lo que queda libre dentro del contorno es exterior. */
  function mueble(e) { return e.t === 'sym' && !pieza(e).l; }
  // Muebles de una distribución → SVG de la lámina (s: unidades por metro; x0, y0: origen)
  function mobiliarioSvg(L, s, x0, y0) {
    var c = { id: 'A-MOBILIARIO', n: '', c: '#7D8696', w: 0.18, on: true }, E = L.map(function (q) { return Object.assign({ t: 'sym', l: c.id }, q); });
    return aSvg(primitivas({ esc: 100, capas: [c], niveles: [''], ents: E }, E, { luz: true }), { k: s, x: x0, y: y0, kw: 5.5 });
  }
  // Azotea: último nivel con ese nombre. No es un piso habitable; de ella y de los demás niveles se cuenta el equipo solar.
  function esAzotea(doc, lv) { return lv > 0 && lv === doc.niveles.length - 1 && /azotea|roof/i.test(doc.niveles[lv]); }
  function equipoSolar(doc) {
    var c = { panel: 0, bateria: 0, gabbat: 0, cargadorev: 0 }; doc.ents.forEach(function (e) { if (e.t === 'sym' && c[e.k] != null) c[e.k]++; });
    return { paneles: c.panel, baterias: c.bateria + c.gabbat, cargadores: c.cargadorev };
  }
  // Equipo que se lleva a la azotea del proyecto, y uso de cada espacio dibujado en ella (lo que no es un cuarto va a cielo abierto)
  var EQ_AZOTEA = { panel: 1, bateria: 1, gabbat: 1, inversor: 1, protecciones: 1, tinaco: 1 };
  function tipoAzotea(n) {
    var t = String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (/escalera/.test(t)) return 'circ'; if (/electric|energ|bater|inversor|maquinas|bombas|lavad|servicio|calentador/.test(t) && !/patio/.test(t)) return 'serv'; if (/bodega/.test(t)) return 'alm'; if (/bano|sanitario/.test(t)) return 'bano';
    return /cuarto|estudio|gimnasio|sala|recamara|oficina/.test(t) ? 'soc' : 'ext';
  }
  function aDistribucion(doc) {
    var N = doc.niveles.map(function (_, lv) { var E = deNivel(doc, lv); return { E: E, F: espacios(E), T: tramos(E) }; }), used = -1; N.forEach(function (n, i) { if (n.F.length && !esAzotea(doc, i)) used = i; });
    if (used < 0) return { error: 'Todavía no hay ningún espacio cerrado por muros. Dibuja con «Muro» o «Cuarto», o convierte tus líneas a muros.' };
    var lvAz = doc.niveles.length - 1, NA = lvAz > used && esAzotea(doc, lvAz) ? N[lvAz] : null; N = N.slice(0, used + 1); var falta = -1; N.forEach(function (n, i) { if (!n.F.length && falta < 0) falta = i; }); if (falta >= 0) return { error: 'El nivel «' + doc.niveles[falta] + '» no tiene espacios cerrados por muros.' };
    var b = [Infinity, Infinity, -Infinity, -Infinity], e = 0, avisos = [], obl = false;
    N.forEach(function (n) { n.F.forEach(function (f) { f.p.forEach(function (p) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); }); f.e.forEach(function (v) { e = Math.max(e, v); }); }); if (n.T.some(function (s) { return s.arc || (Math.abs(s.a[0] - s.b[0]) > 0.03 && Math.abs(s.a[1] - s.b[1]) > 0.03); })) obl = true; });
    var W = b[2] - b[0] + e, D = b[3] - b[1] + e, mx = function (v) { return v < b[0] + 0.02 ? 0 : v > b[2] - 0.02 ? W : v - b[0] + e / 2; }, my = function (v) { return v < b[1] + 0.02 ? 0 : v > b[3] - 0.02 ? D : v - b[1] + e / 2; };
    if (obl) avisos.push('Los muros inclinados o curvos se conservan en tu boceto; en el juego de planos automático se aproximan a trazos rectos.');
    var sin = 0; function nivel(n, lv, az) {
      function ejes(k, lo, hi) { var v = [lo, hi]; n.F.forEach(function (f) { f.p.forEach(function (p, i) { var a = f.p[(i + 1) % f.p.length], recto = Math.abs(p[1 - k] - a[1 - k]) > 0.05 && Math.abs(p[k] - a[k]) < 0.03; if (recto) v.push(p[k]); }); }); if (obl) n.F.forEach(function (f) { f.p.forEach(function (p) { if (v.every(function (x) { return Math.abs(x - p[k]) > 0.45; })) v.push(p[k]); }); }); return v.sort(function (a, c) { return a - c; }).filter(function (x, i, l) { return !i || x - l[i - 1] > 0.03; }); }
      var xs = ejes(0, b[0], b[2]), ys = ejes(1, b[1], b[3]), nx = xs.length - 1, ny = ys.length - 1, C = [], rooms = [], done = [], x, y;
      for (y = 0; y < ny; y++) for (x = 0; x < nx; x++) { var f = espacioEn(n.F, [(xs[x] + xs[x + 1]) / 2, (ys[y] + ys[y + 1]) / 2]); C.push(f ? n.F.indexOf(f) : -1); }
      var L = n.E.filter(function (q) { return q.t === 'room'; }), inf = n.F.map(function (f) { var q = L.filter(function (r) { return espacioEn(n.F, [r.x, r.y]) === f; }); if (!q.length) { if (az) return { n: 'Azotea', k: 'ext' }; sin++; return { n: null, k: null }; } return { n: q.map(function (r) { return r.n; }).join(' · ').slice(0, 40), k: az ? tipoAzotea(q[0].n) : tipoEspacio(q[0].n, q[0].k) }; }), cnt = {};
      for (y = 0; y < ny; y++) for (x = 0; x < nx; x++) {
        if (done[y * nx + x]) continue; var v = C[y * nx + x], x1 = x, y1 = y, ok = true; while (x1 + 1 < nx && !done[y * nx + x1 + 1] && C[y * nx + x1 + 1] === v) x1++;
        while (ok && y1 + 1 < ny) { for (var c = x; c <= x1; c++) if (done[(y1 + 1) * nx + c] || C[(y1 + 1) * nx + c] !== v) ok = false; if (ok) y1++; }
        for (var yy = y; yy <= y1; yy++) for (var xx = x; xx <= x1; xx++) done[yy * nx + xx] = 1;
        var rx = mx(xs[x]), ry = my(ys[y]), I = v < 0 ? { n: lv ? 'Azotea' : 'Patio', k: 'ext' } : inf[v]; cnt[v] = (cnt[v] || 0) + 1;
        rooms.push({ n: I.n, k: I.k, x: r2(rx), y: r2(ry), w: r2(mx(xs[x1 + 1]) - rx), h: r2(my(ys[y1 + 1]) - ry), g: v < 0 ? null : v + 1, sin: v >= 0 && !I.n });
      }
      rooms.forEach(function (q) { if (q.g && cnt[q.g - 1] === 1) q.g = null; });
      function pos(o) { var h = Math.abs(Math.sin(o.a)) < 0.03, vt = Math.abs(Math.cos(o.a)) < 0.03; if (!h && !vt) return null; var q = h ? { x: mx(o.x) - o.w / 2, y: my(o.y), o: 'h', w: r2(o.w) } : { x: mx(o.x), y: my(o.y) - o.w / 2, o: 'v', w: r2(o.w) }; q.x = r2(q.x); q.y = r2(q.y); return q; }
      var ext = function (o) { var u = [-Math.sin(o.a) * 0.4, Math.cos(o.a) * 0.4]; return !espacioEn(n.F, [o.x + u[0], o.y + u[1]]) || !espacioEn(n.F, [o.x - u[0], o.y - u[1]]); };
      var ds = n.E.filter(function (q) { return q.t === 'door' && q.k !== 'po' && anfitrion(q, n.T); }), main = null; if (!lv) ds.filter(ext).forEach(function (q) { if (!main || q.y > main.y) main = q; });
      function mob(filtro) { return n.E.filter(filtro).map(function (q) { var o = { k: q.k, x: r2(q.x - b[0] + e / 2), y: r2(q.y - b[1] + e / 2), a: r3(q.a || 0), w: q.w, d: q.d }; if (!BLOQUES[q.k]) { o.n = q.n; o.f = q.f; } if (q.fx) o.fx = 1; return o; }).filter(function (q) { return q.x > 0 && q.x < W && q.y > 0 && q.y < D; }).slice(0, 400); }
      var L0 = { rooms: rooms, doors: ds.map(function (q) { var o = pos(q); if (o && q === main) o.main = true; return o; }).filter(Boolean), wins: n.E.filter(function (q) { return q.t === 'win' && anfitrion(q, n.T); }).map(pos).filter(Boolean), mob: mob(mueble) };
      if (az) { L0.eq = mob(function (q) { return q.t === 'sym' && EQ_AZOTEA[q.k]; }); rooms.forEach(function (q) { delete q.sin; }); }
      return L0;
    }
    var levels = N.map(function (n, lv) { return nivel(n, lv, false); }), sk = { W: r2(W), D: r2(D), levels: levels };
    // La azotea dibujada viaja aparte (no suma como piso): cuartos, puertas, pérgolas, tinacos y equipo solar en su lugar
    if (NA) { var A = nivel(NA, lvAz, true); if (A.rooms.some(function (q) { return q.k !== 'ext'; }) || A.mob.length || A.eq.length) sk.azotea = A; }
    return { sk: sk, avisos: avisos, sinNombre: sin, solar: equipoSolar(doc) };
  }
  function r2(v) { return Math.round(v * 100) / 100; }

  return { ESCALAS: ESCALAS, HOJAS: HOJAS, CAPAS: CAPAS, BLOQUES: BLOQUES, pieza: pieza, ESPACIOS: ESPACIOS, tipoEspacio: tipoEspacio, nuevo: nuevo, sanear: sanear, clone: clone, idCapa: idCapa, capa: capa, tinta: tinta, dist: dist, rot: rot, pol: pol, mid: mid, segDist: segDist, dentro: dentro,
    arco3: arco3, tray: tray, distancia: distancia, caja: caja, cajaTexto: cajaTexto, cruce: cruce, referencias: referencias, tramos: tramos, anfitrion: anfitrion, muros: muros, espacios: espacios, espacioEn: espacioEn, area: area,
    primitivas: primitivas, aSvg: aSvg, visibles: visibles, deNivel: deNivel, svgCad: svgCad, zona: zona, cabe: cabe, escalaIdeal: escalaIdeal, resumen: resumen, lamina: lamina, laminaSvg: laminaSvg, pdf: pdf, cota: cota,
    transformar: transformar, desfaseCota: desfaseCota, desfase: desfase, recortar: recortar, aMuro: aMuro, cotasAuto: cotasAuto, aDistribucion: aDistribucion, equipoSolar: equipoSolar, mueble: mueble, mobiliarioSvg: mobiliarioSvg };
});
