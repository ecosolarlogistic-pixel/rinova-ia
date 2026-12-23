/* RINOVAIA — Boceto CAD · catálogo de muebles. Amplía BocetoMotor.BLOQUES con piezas a medidas reales por espacio.
   Cada pieza: n nombre · g espacio · w ancho · d fondo (m) · f formas (ver boceto-motor.js) · m:1 va contra el muro
   (su respaldo es el lado de arriba, y negativa) · v otras medidas [nombre, ancho, fondo] · s palabras para buscarla. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) make(require('./boceto-motor.js')); else if (root.BocetoMotor) make(root.BocetoMotor);
})(typeof self !== 'undefined' ? self : this, function (M) {
  'use strict';
  var B = {};
  /* ---------- Formas que se repiten ---------- */
  function caja(w, d) { return ['r', -w / 2, -d / 2, w, d]; }
  function mete(w, d, m) { return ['r', -w / 2 + m, -d / 2 + m, w - 2 * m, d - 2 * m]; }
  function lin(n, w, d) { var o = [], i; for (i = 1; i < n; i++) o.push(['l', -w / 2 + w * i / n, -d / 2, -w / 2 + w * i / n, d / 2]); return o; } // divisiones verticales
  function frente(w, d) { return ['l', -w / 2, d / 2 - 0.05, w / 2, d / 2 - 0.05]; }
  // silla de 0.44: r = lado del respaldo (0 arriba, 1 derecha, 2 abajo, 3 izquierda)
  function silla(x, y, r) { var h = 0.21, i = 0.15, L = [[x - h, y - i, x + h, y - i], [x + i, y - h, x + i, y + h], [x - h, y + i, x + h, y + i], [x - i, y - h, x - i, y + h]][r]; return [['r', x - h, y - h, 2 * h, 2 * h], ['l'].concat(L)]; }
  function fila(n, w, y, r) { var o = [], i; for (i = 0; i < n; i++) o = o.concat(silla(-w / 2 + w * (i + 0.5) / n, y, r)); return o; }
  function ronda(n, R, r) { var o = [], i, a; for (i = 0; i < n; i++) { a = 2 * Math.PI * i / n - Math.PI / 2; o.push(['c', R * Math.cos(a), R * Math.sin(a), r]); } return o; }
  function cama(w, d, alm) { var o = [caja(w, d)], i, a = w / alm; for (i = 0; i < alm; i++) o.push(['r', -w / 2 + a * i + 0.07, -d / 2 + 0.08, a - 0.14, 0.38]); return o.concat([['l', -w / 2, -d / 2 + 0.58, w / 2, -d / 2 + 0.58], ['l', -w / 2, -d / 2 + 0.8, w * 0.2, -d / 2 + 0.8, w / 2, -d / 2 + 0.58]]); }
  function sofa(w, d, n) { var b = 0.18, o = [caja(w, d), ['l', -w / 2 + b, d / 2, -w / 2 + b, -d / 2 + 0.23, w / 2 - b, -d / 2 + 0.23, w / 2 - b, d / 2]], i, a = (w - 2 * b) / n; for (i = 1; i < n; i++) o.push(['l', -w / 2 + b + a * i, -d / 2 + 0.23, -w / 2 + b + a * i, d / 2]); return o; }
  function comedor(w, d, n) { return [caja(w, d)].concat(fila(n, w, -d / 2 - 0.24, 0), fila(n, w, d / 2 + 0.24, 2)); }
  function hojas(x, y, r, n) { var o = [], i, a; for (i = 0; i < n; i++) { a = 2 * Math.PI * i / n; o.push(['l', x + 0.12 * r * Math.cos(a), y + 0.12 * r * Math.sin(a), x + r * 0.86 * Math.cos(a), y + r * 0.86 * Math.sin(a)]); } return o; }
  function planta(r, n) { return [['c', 0, 0, r], ['c', 0, 0, r * 0.42]].concat(hojas(0, 0, r, n)); }
  function monitor(x, y) { return ['r', x - 0.27, y, 0.54, 0.06]; }
  function add(g, o) { Object.keys(o).forEach(function (k) { o[k].g = g; B[k] = o[k]; }); }

  add('Recámara', {
    camaburos: { n: 'Cama king con burós', w: 3.1, d: 2, m: 1, s: 'recamara completa', f: cama(2, 2, 2).concat([['r', -1.55, -1, 0.5, 0.42], ['r', 1.05, -1, 0.5, 0.42], ['c', -1.3, -0.79, 0.12], ['c', 1.3, -0.79, 0.12]]) },
    litera: { n: 'Litera', w: 1, d: 2, m: 1, s: 'cama doble niños', f: cama(1, 2, 1).concat([['r', 0.28, 0.35, 0.22, 0.5], ['l', 0.28, 0.52, 0.5, 0.52], ['l', 0.28, 0.68, 0.5, 0.68]]) },
    sofacama: { n: 'Sofá cama', w: 1.9, d: 0.95, m: 1, s: 'futon', f: sofa(1.9, 0.95, 2).concat([['l', -0.77, 0.38, 0.77, 0.38]]), v: [['Cerrado', 1.9, 0.95], ['Abierto', 1.9, 1.9]] },
    buro: { n: 'Buró', w: 0.5, d: 0.4, m: 1, s: 'mesa de noche', f: [caja(0.5, 0.4), ['c', 0, -0.02, 0.11]] },
    comoda: { n: 'Cómoda', w: 1.2, d: 0.5, m: 1, s: 'cajonera', f: [caja(1.2, 0.5), frente(1.2, 0.5), ['l', 0, 0.2, 0, 0.25]] },
    tocador: { n: 'Tocador', w: 1.1, d: 0.95, m: 1, s: 'espejo maquillaje', f: [['r', -0.55, -0.475, 1.1, 0.45], ['l', -0.35, -0.43, 0.35, -0.43], ['c', 0, 0.24, 0.2]] },
    ropero: { n: 'Ropero', w: 1.5, d: 0.6, m: 1, s: 'armario guardarropa', f: [caja(1.5, 0.6), frente(1.5, 0.6), ['l', 0, -0.3, 0, 0.3]], v: [['2 puertas', 1, 0.6], ['3 puertas', 1.5, 0.6], ['4 puertas', 2, 0.6]] },
    vestidorl: { n: 'Clóset en L', w: 2.2, d: 2, m: 1, s: 'vestidor', f: [['l', -1.1, -1, 1.1, -1, 1.1, -0.4, -0.5, -0.4, -0.5, 1, -1.1, 1, -1.1, -1], ['l', -1, -0.7, 1, -0.7], ['l', -0.8, -0.6, -0.8, 0.9]] },
    piecama: { n: 'Banca pie de cama', w: 1.3, d: 0.45, s: 'baul', f: [caja(1.3, 0.45), mete(1.3, 0.45, 0.06)] },
    espejo: { n: 'Espejo de piso', w: 0.7, d: 0.12, m: 1, f: [caja(0.7, 0.12), ['l', -0.3, 0.03, 0.3, 0.03]] }
  });
  add('Infantil', {
    cuna: { n: 'Cuna', w: 0.7, d: 1.3, m: 1, s: 'bebe', f: [caja(0.7, 1.3), mete(0.7, 1.3, 0.06), ['r', -0.2, -0.54, 0.4, 0.24]] },
    cambiador: { n: 'Cambiador', w: 0.9, d: 0.55, m: 1, s: 'bebe pañales', f: [caja(0.9, 0.55), ['r', -0.35, -0.2, 0.7, 0.4]] },
    camaninos: { n: 'Cama infantil', w: 0.8, d: 1.6, m: 1, s: 'niños', f: cama(0.8, 1.6, 1) },
    mesitani: { n: 'Mesa infantil', w: 1.2, d: 1.2, s: 'niños sillas', f: [['c', 0, 0, 0.35]].concat(ronda(4, 0.48, 0.12)) },
    juguetero: { n: 'Juguetero', w: 1.2, d: 0.4, m: 1, s: 'juguetes', f: [caja(1.2, 0.4)].concat(lin(4, 1.2, 0.4)) }
  });
  add('Sala', {
    sofa2: { n: 'Love seat', w: 1.6, d: 0.9, m: 1, s: 'sofa 2 plazas', f: sofa(1.6, 0.9, 2) },
    sofa4: { n: 'Sofá 4 plazas', w: 2.7, d: 0.95, m: 1, s: 'sillon', f: sofa(2.7, 0.95, 4) },
    sofal: { n: 'Sala en L', w: 2.8, d: 2.2, m: 1, s: 'esquinero sofa modular', f: [['l', -1.4, -1.1, 1.4, -1.1, 1.4, -0.2, -0.5, -0.2, -0.5, 1.1, -1.4, 1.1, -1.4, -1.1], ['l', 1.22, -0.2, 1.22, -0.87, -1.17, -0.87, -1.17, 0.92, -0.5, 0.92], ['l', -0.5, -0.87, -0.5, -0.2], ['l', 0.36, -0.87, 0.36, -0.2], ['l', -1.17, -0.2, -0.5, -0.2], ['l', -1.17, 0.36, -0.5, 0.36]], v: [['Chica', 2.4, 1.8], ['Mediana', 2.8, 2.2], ['Grande', 3.2, 2.6]] },
    chaise: { n: 'Chaise longue', w: 0.8, d: 1.6, m: 1, s: 'divan', f: [caja(0.8, 1.6), ['l', -0.4, -0.55, 0.4, -0.55], ['l', -0.25, -0.55, -0.25, 0.2]] },
    reclinable: { n: 'Sillón reclinable', w: 0.95, d: 1, m: 1, s: 'reposet', f: sofa(0.95, 1, 1).concat([['l', -0.295, 0.25, 0.295, 0.25]]) },
    ocasional: { n: 'Silla ocasional', w: 0.7, d: 0.7, s: 'butaca', f: [['c', 0, 0, 0.35], ['a', 0, 0.03, 0.26, 180, 360]] },
    puff: { n: 'Puff', w: 0.5, d: 0.5, s: 'taburete otomana', f: [['c', 0, 0, 0.25], ['c', 0, 0, 0.03]] },
    centro: { n: 'Mesa de centro', w: 1.1, d: 0.6, f: [caja(1.1, 0.6), mete(1.1, 0.6, 0.07)] },
    centror: { n: 'Mesa de centro redonda', w: 0.8, d: 0.8, f: [['c', 0, 0, 0.4], ['c', 0, 0, 0.33]] },
    lateral: { n: 'Mesa lateral con lámpara', w: 0.5, d: 0.5, m: 1, s: 'esquinera', f: [caja(0.5, 0.5), ['c', 0, 0, 0.15], ['l', -0.06, 0, 0.06, 0], ['l', 0, -0.06, 0, 0.06]] },
    muebletv: { n: 'Mueble de TV', w: 1.8, d: 0.45, m: 1, s: 'centro de entretenimiento pantalla television', f: [caja(1.8, 0.45), ['r', -0.65, -0.12, 1.3, 0.07]].concat([['l', -0.3, 0.17, 0.3, 0.17]]), v: [['1.40 m', 1.4, 0.4], ['1.80 m', 1.8, 0.45], ['2.40 m', 2.4, 0.45]] },
    pantalla: { n: 'Pantalla en muro', w: 1.45, d: 0.08, m: 1, s: 'tv television', f: [caja(1.45, 0.08)], v: [['50 pulgadas', 1.12, 0.08], ['65 pulgadas', 1.45, 0.08], ['85 pulgadas', 1.9, 0.08]] },
    librero: { n: 'Librero', w: 1.2, d: 0.35, m: 1, s: 'estante libros', f: [caja(1.2, 0.35)].concat(lin(3, 1.2, 0.35), [['l', -0.6, -0.17, -0.2, 0.17]]) },
    chimenea: { n: 'Chimenea', w: 1.4, d: 0.5, m: 1, s: 'fuego', f: [caja(1.4, 0.5), ['l', -0.45, 0.25, -0.3, -0.12, 0.3, -0.12, 0.45, 0.25]] },
    piano: { n: 'Piano vertical', w: 1.5, d: 1.05, m: 1, s: 'musica', f: [['r', -0.75, -0.525, 1.5, 0.6], ['l', -0.7, -0.13, 0.7, -0.13], ['r', -0.35, 0.225, 0.7, 0.3]] },
    pianocola: { n: 'Piano de cola', w: 1.5, d: 1.9, s: 'musica', f: [['l', -0.75, 0.95, 0.75, 0.95, 0.75, 0.3, 0.6, 0, 0.2, -0.25, 0.05, -0.7, -0.15, -0.92, -0.45, -0.95, -0.7, -0.8, -0.75, -0.5, -0.75, 0.95], ['l', -0.7, 0.72, 0.7, 0.72]] }
  });
  add('Comedor', {
    comedor4: { n: 'Comedor 4 lugares', w: 1.2, d: 1.7, s: 'mesa sillas', f: comedor(1.2, 0.8, 2) },
    comedor8: { n: 'Comedor 8 lugares', w: 2.9, d: 1.9, s: 'mesa sillas', f: comedor(2, 1, 3).concat(silla(-1.24, 0, 3), silla(1.24, 0, 1)) },
    comedor10: { n: 'Comedor 10 lugares', w: 3.5, d: 2, s: 'mesa sillas', f: comedor(2.6, 1.1, 4).concat(silla(-1.54, 0, 3), silla(1.54, 0, 1)) },
    redonda4: { n: 'Mesa redonda 4 lugares', w: 1.8, d: 1.8, s: 'comedor sillas', f: [['c', 0, 0, 0.5]].concat(ronda(4, 0.7, 0.2)) },
    redonda6: { n: 'Mesa redonda 6 lugares', w: 2.2, d: 2.2, s: 'comedor sillas', f: [['c', 0, 0, 0.7]].concat(ronda(6, 0.9, 0.2)) },
    mesasola: { n: 'Mesa sola', w: 1.6, d: 0.9, s: 'comedor', f: [caja(1.6, 0.9)] },
    sillac: { n: 'Silla', w: 0.45, d: 0.45, s: 'comedor', f: [caja(0.45, 0.45), ['l', -0.225, -0.15, 0.225, -0.15]] },
    bufet: { n: 'Bufetero', w: 1.6, d: 0.45, m: 1, s: 'credenza aparador trinchador', f: [caja(1.6, 0.45), frente(1.6, 0.45)].concat([['l', -0.27, 0.175, -0.27, 0.225], ['l', 0.27, 0.175, 0.27, 0.225]]) },
    vitrina: { n: 'Vitrina', w: 1, d: 0.4, m: 1, s: 'cristalero', f: [caja(1, 0.4), ['l', -0.5, 0.13, 0.5, 0.13], ['l', 0, 0.13, 0, 0.2]] },
    cava: { n: 'Cava de vinos', w: 0.6, d: 0.6, m: 1, s: 'vino', f: [caja(0.6, 0.6), ['c', -0.14, -0.1, 0.09], ['c', 0.14, -0.1, 0.09], ['c', -0.14, 0.13, 0.09], ['c', 0.14, 0.13, 0.09]] }
  });
  add('Cocina', {
    isla: { n: 'Isla con bancos', w: 2.2, d: 1.45, s: 'barra desayunador', f: [['r', -1.1, -0.725, 2.2, 0.95], ['c', -0.7, 0.5, 0.19], ['c', 0, 0.5, 0.19], ['c', 0.7, 0.5, 0.19]] },
    cubierta: { n: 'Cubierta / gabinete', w: 1.2, d: 0.6, m: 1, s: 'mueble bajo barra', f: [caja(1.2, 0.6), ['l', -0.6, 0.24, 0.6, 0.24]] },
    cocinal: { n: 'Cocina en L', w: 2.8, d: 2.2, m: 1, s: 'cocineta integral', f: [['l', -1.4, -1.1, 1.4, -1.1, 1.4, -0.5, -0.8, -0.5, -0.8, 1.1, -1.4, 1.1, -1.4, -1.1], ['r', 0.1, -1, 0.6, 0.4], ['c', 0.4, -0.8, 0.03], ['c', -1.22, 0.15, 0.09], ['c', -0.98, 0.15, 0.09], ['c', -1.22, 0.45, 0.09], ['c', -0.98, 0.45, 0.09]] },
    alacena: { n: 'Alacena alta', w: 0.9, d: 0.35, m: 1, s: 'gabinete superior', f: [caja(0.9, 0.35), ['l', -0.45, -0.175, 0.45, 0.175], ['l', 0.45, -0.175, -0.45, 0.175]] },
    despensa: { n: 'Despensa', w: 0.9, d: 0.6, m: 1, s: 'alacena', f: [caja(0.9, 0.6), ['l', -0.45, 0, 0.45, 0], ['l', -0.45, -0.15, 0.45, -0.15], ['l', -0.45, 0.15, 0.45, 0.15]] },
    refrid: { n: 'Refrigerador dúplex', w: 0.92, d: 0.8, m: 1, s: 'refri', f: [caja(0.92, 0.8), ['l', -0.46, 0.32, 0.46, 0.32], ['l', 0, 0.32, 0, 0.4], ['t', 'REF', 0, 0, 0.16]] },
    parrilla: { n: 'Parrilla de 5 quemadores', w: 0.9, d: 0.52, m: 1, s: 'estufa', f: [caja(0.9, 0.52), ['c', 0, 0, 0.11], ['c', -0.3, -0.12, 0.08], ['c', 0.3, -0.12, 0.08], ['c', -0.3, 0.12, 0.08], ['c', 0.3, 0.12, 0.08]] },
    horno: { n: 'Torre de hornos', w: 0.6, d: 0.6, m: 1, s: 'horno microondas', f: [caja(0.6, 0.6), mete(0.6, 0.6, 0.08), ['l', -0.22, 0.27, 0.22, 0.27]] },
    lavavajillas: { n: 'Lavavajillas', w: 0.6, d: 0.6, m: 1, s: 'lavatrastes', f: [caja(0.6, 0.6), ['l', -0.3, 0.24, 0.3, 0.24], ['t', 'LV', 0, -0.02, 0.14]] },
    tarjadoble: { n: 'Tarja doble', w: 0.85, d: 0.5, m: 1, s: 'fregadero', f: [caja(0.85, 0.5), ['r', -0.38, -0.15, 0.35, 0.34], ['r', 0.03, -0.15, 0.35, 0.34], ['c', -0.205, 0.02, 0.03], ['c', 0.205, 0.02, 0.03]] },
    banco: { n: 'Banco de barra', w: 0.38, d: 0.38, s: 'periquera', f: [['c', 0, 0, 0.19], ['c', 0, 0, 0.13]] }
  });
  add('Baño', {
    lavabodoble: { n: 'Lavabo doble', w: 1.5, d: 0.55, m: 1, s: 'ovalin tocador', f: [caja(1.5, 0.55), ['c', -0.38, 0.03, 0.18], ['c', 0.38, 0.03, 0.18], ['l', -0.38, -0.22, -0.38, -0.1], ['l', 0.38, -0.22, 0.38, -0.1]] },
    wcsusp: { n: 'Inodoro suspendido', w: 0.37, d: 0.54, m: 1, s: 'wc taza sanitario', f: [['l', -0.185, 0.085, -0.185, -0.27, 0.185, -0.27, 0.185, 0.085], ['a', 0, 0.085, 0.185, 0, 180]] },
    bidet: { n: 'Bidé', w: 0.37, d: 0.56, m: 1, f: [['l', -0.185, 0.095, -0.185, -0.28, 0.185, -0.28, 0.185, 0.095], ['a', 0, 0.095, 0.185, 0, 180], ['c', 0, 0.02, 0.03]] },
    mingitorio: { n: 'Mingitorio', w: 0.38, d: 0.35, m: 1, s: 'urinario', f: [['l', -0.19, -0.015, -0.19, -0.175, 0.19, -0.175, 0.19, -0.015], ['a', 0, -0.015, 0.19, 0, 180]] },
    regaderar: { n: 'Regadera con cancel', w: 1.4, d: 0.9, m: 1, s: 'ducha', f: [caja(1.4, 0.9), ['l', -0.7, 0.4, 0.7, 0.4], ['l', -0.7, -0.45, 0.7, 0.4], ['l', 0.7, -0.45, -0.7, 0.4], ['c', 0, -0.025, 0.06]] },
    jacuzzi: { n: 'Jacuzzi', w: 1.8, d: 1.8, m: 1, s: 'hidromasaje tina', f: [caja(1.8, 1.8), ['c', 0, 0, 0.75], ['c', 0, 0, 0.05]] },
    tinalibre: { n: 'Tina exenta', w: 1.7, d: 0.8, s: 'bañera', f: [['l', -0.45, -0.4, 0.45, -0.4], ['l', -0.45, 0.4, 0.45, 0.4], ['a', -0.45, 0, 0.4, 90, 270], ['a', 0.45, 0, 0.4, 270, 450], ['c', 0.6, 0, 0.03]] },
    toallero: { n: 'Mueble de blancos', w: 0.6, d: 0.35, m: 1, s: 'toallas', f: [caja(0.6, 0.35), frente(0.6, 0.35)] }
  });
  add('Lavado', {
    secadora: { n: 'Secadora', w: 0.68, d: 0.7, m: 1, f: [caja(0.68, 0.7), ['c', 0, 0.03, 0.24], ['t', 'SEC', 0, 0.03, 0.13]] },
    lavadero: { n: 'Lavadero', w: 0.8, d: 0.65, m: 1, s: 'pileta', f: [caja(0.8, 0.65), ['r', -0.34, -0.25, 0.3, 0.5], ['r', 0.02, -0.25, 0.32, 0.5], ['l', 0.02, -0.1, 0.34, -0.1], ['l', 0.02, 0.05, 0.34, 0.05]] },
    boiler: { n: 'Calentador de agua', w: 0.5, d: 0.5, m: 1, s: 'boiler', f: [['c', 0, 0, 0.25], ['t', 'CAL', 0, 0, 0.13]] },
    planchar: { n: 'Burro de planchar', w: 1.3, d: 0.38, s: 'plancha', f: [['l', 0.35, -0.19, -0.65, -0.19, -0.65, 0.19, 0.35, 0.19, 0.65, 0, 0.35, -0.19]] },
    anaquel: { n: 'Anaquel', w: 1, d: 0.45, m: 1, s: 'estante bodega rack', f: [caja(1, 0.45), ['l', -0.5, -0.225, 0.5, 0.225]] }
  });
  add('Oficina', {
    ejecutivo: { n: 'Escritorio ejecutivo', w: 1.8, d: 2.2, s: 'oficina visitas', f: [['r', -0.9, -0.35, 1.8, 0.8], ['c', 0, -0.72, 0.3], monitor(0, -0.05)].concat(silla(-0.45, 0.78, 2), silla(0.45, 0.78, 2)) },
    escritoriol: { n: 'Escritorio en L', w: 1.6, d: 1.6, m: 1, s: 'oficina', f: [['l', -0.8, -0.8, 0.8, -0.8, 0.8, -0.2, -0.2, -0.2, -0.2, 0.8, -0.8, 0.8, -0.8, -0.8], monitor(0.25, -0.7), ['c', 0.2, 0.2, 0.27]] },
    estacion4: { n: 'Estación de 4 lugares', w: 2.8, d: 2.7, s: 'oficina trabajo cubiculo', f: [['r', -1.4, -0.7, 2.8, 1.4], ['l', -1.4, 0, 1.4, 0], ['l', 0, -0.7, 0, 0.7], monitor(-0.7, -0.22), monitor(0.7, -0.22), monitor(-0.7, 0.16), monitor(0.7, 0.16), ['c', -0.7, -1.06, 0.27], ['c', 0.7, -1.06, 0.27], ['c', -0.7, 1.06, 0.27], ['c', 0.7, 1.06, 0.27]] },
    sillaof: { n: 'Silla de oficina', w: 0.6, d: 0.6, s: 'ejecutiva', f: [['c', 0, 0, 0.27], ['a', 0, 0, 0.21, 200, 340]] },
    juntas8: { n: 'Mesa de juntas 8', w: 3.4, d: 2, s: 'reuniones sala', f: comedor(2.4, 1.1, 3).concat(silla(-1.44, 0, 3), silla(1.44, 0, 1)) },
    juntas12: { n: 'Mesa de juntas 12', w: 4.6, d: 2.2, s: 'reuniones sala', f: comedor(3.6, 1.3, 5).concat(silla(-2.04, 0, 3), silla(2.04, 0, 1)) },
    archivero: { n: 'Archivero', w: 0.47, d: 0.6, m: 1, s: 'cajones', f: [caja(0.47, 0.6), frente(0.47, 0.6)] },
    recepcion: { n: 'Recepción', w: 2.2, d: 1.5, s: 'mostrador lobby', f: [['l', -1.1, -0.65, -1.1, 0.75, 1.1, 0.75, 1.1, -0.65, 0.65, -0.65, 0.65, 0.1, -0.65, 0.1, -0.65, -0.65, -1.1, -0.65], ['l', -1.1, 0.42, 1.1, 0.42], ['c', 0, -0.35, 0.27]] },
    copiadora: { n: 'Impresora de piso', w: 0.7, d: 0.7, m: 1, s: 'copiadora multifuncional', f: [caja(0.7, 0.7), ['r', -0.28, -0.25, 0.56, 0.35], ['l', -0.35, 0.22, 0.35, 0.22]] },
    pizarron: { n: 'Pizarrón', w: 2.4, d: 0.08, m: 1, s: 'pintarron', f: [caja(2.4, 0.08)] },
    garrafon: { n: 'Despachador de agua', w: 0.35, d: 0.35, m: 1, s: 'garrafon enfriador', f: [caja(0.35, 0.35), ['c', 0, 0, 0.13]] }
  });
  add('Exterior', {
    jardin4: { n: 'Mesa con sombrilla', w: 2.4, d: 2.4, s: 'jardin terraza', f: [['c', 0, 0, 0.5], ['c', 0, 0, 1.2]].concat(ronda(4, 0.75, 0.2), hojas(0, 0, 1.39, 8)) },
    camastro: { n: 'Camastro', w: 0.7, d: 2, s: 'alberca asoleadero', f: [caja(0.7, 2), ['l', -0.35, -0.35, 0.35, -0.35], ['r', -0.22, -0.95, 0.44, 0.25]] },
    asador: { n: 'Asador', w: 1.4, d: 0.65, m: 1, s: 'parrilla bbq carne', f: [caja(1.4, 0.65), ['r', -0.35, -0.24, 0.7, 0.46], ['l', -0.18, -0.24, -0.18, 0.22], ['l', 0, -0.24, 0, 0.22], ['l', 0.18, -0.24, 0.18, 0.22]] },
    fogata: { n: 'Fogatero con bancas', w: 3, d: 2.25, s: 'firepit', f: [['c', 0, 0.375, 0.45], ['c', 0, 0.375, 0.3], ['a', 0, 0.375, 1.5, 150, 390], ['a', 0, 0.375, 1.05, 150, 390], ['l', -1.299, 1.125, -0.909, 0.9], ['l', 1.299, 1.125, 0.909, 0.9]] },
    bancaj: { n: 'Banca de jardín', w: 1.5, d: 0.6, m: 1, s: 'parque', f: [caja(1.5, 0.6), ['l', -0.75, -0.15, 0.75, -0.15], ['l', -0.75, 0.05, 0.75, 0.05]] },
    picnic: { n: 'Mesa de picnic', w: 1.8, d: 1.5, s: 'jardin', f: [['r', -0.9, -0.37, 1.8, 0.74], ['r', -0.9, -0.75, 1.8, 0.26], ['r', -0.9, 0.49, 1.8, 0.26]] },
    hamaca: { n: 'Hamaca', w: 3, d: 1, s: 'descanso', f: [['l', -1.5, 0, -0.95, -0.45, 0.95, -0.45, 1.5, 0, 0.95, 0.45, -0.95, 0.45, -1.5, 0], ['l', -1.5, 0, 1.5, 0]] },
    alberca: { n: 'Alberca', w: 6, d: 3, s: 'piscina chapoteadero', f: [caja(6, 3), mete(6, 3, 0.25), ['l', -2.75, -0.7, -2.2, -0.7, -2.2, 0.7, -2.75, 0.7]], v: [['Chapoteadero', 3, 2], ['6 × 3 m', 6, 3], ['8 × 4 m', 8, 4], ['12 × 5 m', 12, 5]] },
    palapa: { n: 'Palapa', w: 4, d: 4, s: 'pergola', f: [['c', 0, 0, 2], ['c', 0, 0, 0.12]].concat(hojas(0, 0, 2.3, 12)) },
    pergola: { n: 'Pérgola', w: 4, d: 3, s: 'terraza', f: [caja(4, 3), mete(4, 3, 0.15)].concat(lin(8, 4, 3)) },
    columpio: { n: 'Columpios', w: 3, d: 1.6, s: 'juegos niños', f: [['l', -1.5, 0, 1.5, 0], ['l', -1.5, -0.8, -1.5, 0.8], ['l', 1.5, -0.8, 1.5, 0.8], ['r', -0.85, -0.12, 0.5, 0.24], ['r', 0.35, -0.12, 0.5, 0.24]] },
    resbaladilla: { n: 'Resbaladilla', w: 0.6, d: 2.8, s: 'juegos tobogan niños', f: [caja(0.6, 2.8), ['l', -0.3, -0.7, 0.3, -0.7], ['l', -0.3, -0.95, 0.3, -0.95], ['l', -0.3, -1.18, 0.3, -1.18], ['l', -0.18, -0.7, -0.18, 1.4], ['l', 0.18, -0.7, 0.18, 1.4]] },
    moto: { n: 'Motocicleta', w: 0.8, d: 2.1, s: 'moto cochera', f: [['r', -0.08, -1.05, 0.16, 0.6], ['r', -0.09, 0.45, 0.18, 0.6], ['l', -0.4, -0.5, 0, -0.62, 0.4, -0.5], ['r', -0.17, -0.45, 0.34, 0.95]] },
    bici: { n: 'Bicicleta', w: 0.6, d: 1.75, s: 'ciclopuerto', f: [['r', -0.03, -0.875, 0.06, 0.65], ['r', -0.03, 0.225, 0.06, 0.65], ['l', -0.3, -0.42, 0.3, -0.42], ['l', 0, -0.42, 0, 0.3], ['c', 0, 0.2, 0.09]] },
    camioneta: { n: 'Camioneta', w: 2, d: 5.4, s: 'pickup auto cochera', f: [caja(2, 5.4), ['r', -0.85, -1.1, 1.7, 1.6], ['r', -0.85, 0.7, 1.7, 1.85], ['l', -0.85, -1.1, -0.7, -0.65, 0.7, -0.65, 0.85, -1.1]] }
  });
  add('Gimnasio y juegos', {
    caminadora: { n: 'Caminadora', w: 0.85, d: 1.9, s: 'gym correr cardio', f: [caja(0.85, 1.9), ['r', -0.25, -0.55, 0.5, 1.4], ['l', -0.42, -0.68, 0.42, -0.68]] },
    bicifija: { n: 'Bicicleta fija', w: 0.6, d: 1.2, s: 'gym spinning cardio', f: [['r', -0.3, -0.6, 0.6, 0.1], ['r', -0.3, 0.5, 0.6, 0.1], ['r', -0.06, -0.5, 0.12, 1], ['c', 0, -0.25, 0.2], ['l', -0.25, -0.38, 0.25, -0.38], ['c', 0, 0.22, 0.12]] },
    eliptica: { n: 'Elíptica', w: 0.7, d: 1.8, s: 'gym cardio', f: [caja(0.7, 1.8), ['r', -0.25, -0.25, 0.16, 0.9], ['r', 0.09, -0.25, 0.16, 0.9], ['c', 0, -0.6, 0.22]] },
    bancopesas: { n: 'Banco con barra', w: 2, d: 1.4, s: 'gym pesas press', f: [['r', -0.15, -0.6, 0.3, 1.3], ['l', -1, -0.4, 1, -0.4], ['r', -0.95, -0.65, 0.12, 0.5], ['r', 0.83, -0.65, 0.12, 0.5]] },
    mancuernas: { n: 'Rack de mancuernas', w: 1.8, d: 0.5, m: 1, s: 'gym pesas', f: [caja(1.8, 0.5)].concat(lin(8, 1.8, 0.5), [['l', -0.9, 0, 0.9, 0]]) },
    tapeteyoga: { n: 'Tapete de yoga', w: 0.61, d: 1.8, s: 'gym', f: [caja(0.61, 1.8), ['l', -0.305, -0.8, 0.305, -0.8]] },
    billar: { n: 'Mesa de billar', w: 2.54, d: 1.4, s: 'pool juego', f: [caja(2.54, 1.4), mete(2.54, 1.4, 0.13), ['c', -1.14, -0.57, 0.06], ['c', 0, -0.6, 0.06], ['c', 1.14, -0.57, 0.06], ['c', -1.14, 0.57, 0.06], ['c', 0, 0.6, 0.06], ['c', 1.14, 0.57, 0.06]] },
    pingpong: { n: 'Mesa de ping pong', w: 2.74, d: 1.52, s: 'tenis juego', f: [caja(2.74, 1.52), ['l', 0, -0.76, 0, 0.76], ['l', -1.37, 0, 1.37, 0]] },
    futbolito: { n: 'Futbolito', w: 1.4, d: 0.75, s: 'juego', f: [caja(1.4, 0.75), mete(1.4, 0.75, 0.1)].concat(lin(6, 1.4, 0.75)) }
  });
  add('Restaurante y local', {
    rest2: { n: 'Mesa de restaurante 2', w: 0.7, d: 1.6, s: 'cafeteria sillas', f: [['r', -0.35, -0.35, 0.7, 0.7]].concat(silla(0, -0.58, 0), silla(0, 0.58, 2)) },
    booth: { n: 'Booth 4 personas', w: 1.2, d: 1.9, s: 'gabinete restaurante', f: [['r', -0.6, -0.95, 1.2, 0.55], ['l', -0.6, -0.8, 0.6, -0.8], ['r', -0.55, -0.33, 1.1, 0.66], ['r', -0.6, 0.4, 1.2, 0.55], ['l', -0.6, 0.8, 0.6, 0.8]] },
    barra: { n: 'Barra con bancos', w: 3, d: 1.2, s: 'bar cantina', f: [['r', -1.5, -0.6, 3, 0.65], ['l', -1.5, -0.12, 1.5, -0.12], ['c', -1.2, 0.36, 0.19], ['c', -0.6, 0.36, 0.19], ['c', 0, 0.36, 0.19], ['c', 0.6, 0.36, 0.19], ['c', 1.2, 0.36, 0.19]] },
    gondola: { n: 'Góndola', w: 2, d: 0.9, s: 'tienda anaquel exhibidor', f: [caja(2, 0.9), ['l', -1, 0, 1, 0]].concat(lin(2, 2, 0.9)) },
    rackropa: { n: 'Rack de ropa', w: 1.5, d: 0.55, s: 'tienda perchero', f: [['l', -0.75, 0, 0.75, 0], ['l', -0.75, -0.275, -0.75, 0.275], ['l', 0.75, -0.275, 0.75, 0.275]].concat([-0.5, -0.3, -0.1, 0.1, 0.3, 0.5].map(function (x) { return ['l', x, -0.22, x + 0.05, 0.22]; })) },
    vitrinaref: { n: 'Refrigerador vitrina', w: 1.3, d: 0.75, m: 1, s: 'tienda refresco enfriador', f: [caja(1.3, 0.75), ['l', -0.65, 0.3, 0.65, 0.3], ['l', 0, 0.3, 0, 0.375], ['t', 'REF', 0, 0, 0.16]] },
    probador: { n: 'Probador', w: 1, d: 1.2, m: 1, s: 'tienda vestidor', f: [['l', -0.5, 0.6, -0.5, -0.6, 0.5, -0.6, 0.5, 0.6], ['l', -0.5, 0.55, -0.3, 0.5, -0.1, 0.6, 0.1, 0.5, 0.3, 0.6, 0.5, 0.55], ['r', -0.45, -0.55, 0.9, 0.35]] },
    sillonbarb: { n: 'Sillón de barbería', w: 0.7, d: 1.1, s: 'estetica salon belleza', f: [['r', -0.35, -0.3, 0.7, 0.65], ['r', -0.2, -0.55, 0.4, 0.25], ['r', -0.2, 0.35, 0.4, 0.2]] }
  });
  add('Escuela, salud y templo', {
    pupitre: { n: 'Pupitre', w: 0.6, d: 0.85, s: 'escuela aula mesabanco', f: [['r', -0.3, -0.425, 0.6, 0.4]].concat(silla(0, 0.2, 2)) },
    butaca: { n: 'Butaca', w: 0.55, d: 0.65, s: 'auditorio cine teatro', f: [caja(0.55, 0.65), ['l', -0.2, 0.325, -0.2, -0.17, 0.2, -0.17, 0.2, 0.325]] },
    bancat: { n: 'Banca de templo', w: 3, d: 0.6, s: 'iglesia capilla reclinatorio', f: [caja(3, 0.6), ['l', -1.5, -0.2, 1.5, -0.2]], v: [['2 m', 2, 0.6], ['3 m', 3, 0.6], ['4 m', 4, 0.6]] },
    altar: { n: 'Altar', w: 2, d: 0.9, s: 'iglesia templo capilla', f: [caja(2, 0.9), mete(2, 0.9, 0.08), ['l', 0, -0.2, 0, 0.2], ['l', -0.12, -0.08, 0.12, -0.08]] },
    ambon: { n: 'Ambón / atril', w: 0.6, d: 0.5, s: 'iglesia podio templo', f: [['l', -0.3, 0.25, 0.3, 0.25, 0.2, -0.25, -0.2, -0.25, -0.3, 0.25], ['l', -0.22, 0.12, 0.22, 0.12]] },
    camahosp: { n: 'Cama de hospital', w: 1, d: 2.15, m: 1, s: 'clinica consultorio', f: cama(1, 2.15, 1).concat([['l', -0.5, -0.4, -0.5, 0.5], ['l', 0.44, -0.3, 0.44, 0.5]]) },
    exploracion: { n: 'Mesa de exploración', w: 0.65, d: 1.85, m: 1, s: 'consultorio medico clinica', f: [caja(0.65, 1.85), ['l', -0.325, -0.4, 0.325, -0.4], ['r', -0.2, -0.86, 0.4, 0.25]] },
    dental: { n: 'Sillón dental', w: 0.9, d: 1.9, s: 'dentista consultorio', f: [['r', -0.45, -0.7, 0.6, 1.65], ['r', -0.3, -0.95, 0.3, 0.25], ['l', 0.15, -0.1, 0.3, -0.27], ['c', 0.32, -0.4, 0.13]] },
    camilla: { n: 'Mesa de masaje', w: 0.7, d: 1.95, s: 'spa camilla', f: [caja(0.7, 1.95), ['c', 0, -0.76, 0.13]] },
    sillaruedas: { n: 'Silla de ruedas', w: 0.7, d: 1.1, s: 'accesible discapacidad', f: [['r', -0.24, -0.3, 0.48, 0.5], ['r', -0.35, -0.45, 0.07, 0.62], ['r', 0.28, -0.45, 0.07, 0.62], ['r', -0.2, 0.3, 0.4, 0.25]] },
    espera: { n: 'Banca de espera 3', w: 1.65, d: 0.6, m: 1, s: 'sala recepcion', f: fila(3, 1.65, 0, 0).concat([['l', -0.825, 0.25, 0.825, 0.25]]) }
  });
  add('Decoración', {
    maceta: { n: 'Planta en maceta', w: 0.6, d: 0.6, s: 'decoracion', f: planta(0.3, 8), v: [['Chica', 0.35, 0.35], ['Mediana', 0.6, 0.6], ['Grande', 1, 1]] },
    jardinera: { n: 'Jardinera', w: 1.5, d: 0.4, m: 1, s: 'plantas', f: [caja(1.5, 0.4), ['c', -0.5, 0, 0.16], ['c', 0, 0, 0.16], ['c', 0.5, 0, 0.16]] },
    tapete: { n: 'Tapete', w: 2.4, d: 1.7, s: 'alfombra', f: [caja(2.4, 1.7), mete(2.4, 1.7, 0.12)], v: [['1.60 × 1.20 m', 1.6, 1.2], ['2.40 × 1.70 m', 2.4, 1.7], ['3.00 × 2.00 m', 3, 2]] },
    tapeter: { n: 'Tapete redondo', w: 2, d: 2, s: 'alfombra', f: [['c', 0, 0, 1], ['c', 0, 0, 0.88]] },
    lampara: { n: 'Lámpara de pie', w: 0.4, d: 0.4, s: 'luz', f: [['c', 0, 0, 0.2], ['c', 0, 0, 0.03], ['l', -0.2, 0, 0.2, 0], ['l', 0, -0.2, 0, 0.2]] },
    perchero: { n: 'Perchero', w: 0.45, d: 0.45, s: 'recibidor', f: [['c', 0, 0, 0.07]].concat(hojas(0, 0, 0.26, 6)) },
    consola: { n: 'Consola de recibidor', w: 1.1, d: 0.35, m: 1, s: 'entrada vestibulo', f: [caja(1.1, 0.35), ['c', -0.35, 0, 0.09]] },
    zapatera: { n: 'Zapatera', w: 0.8, d: 0.3, m: 1, s: 'recibidor zapatos', f: [caja(0.8, 0.3), frente(0.8, 0.3)] },
    biombo: { n: 'Biombo', w: 1.6, d: 0.3, s: 'division mampara', f: [['l', -0.8, 0.15, -0.4, -0.15, 0, 0.15, 0.4, -0.15, 0.8, 0.15]] },
    pecera: { n: 'Pecera', w: 1.2, d: 0.45, m: 1, s: 'acuario', f: [caja(1.2, 0.45), mete(1.2, 0.45, 0.04), ['l', -0.35, 0.02, -0.15, -0.06, 0.02, 0.02, -0.15, 0.1, -0.35, 0.02]] },
    camaperro: { n: 'Cama de mascota', w: 0.8, d: 0.6, s: 'perro gato', f: [caja(0.8, 0.6), mete(0.8, 0.6, 0.1)] }
  });
  add('Solar', {
    bateria: { n: 'Batería de litio', w: 0.65, d: 0.25, m: 1, l: 'FV-SOLAR', s: 'almacenamiento respaldo energia solar', f: [caja(0.65, 0.25), ['l', -0.22, 0, -0.1, 0], ['l', -0.16, -0.06, -0.16, 0.06], ['l', 0.1, 0, 0.22, 0]], v: [['5 kWh', 0.65, 0.2], ['10 kWh', 0.65, 0.25], ['15 kWh', 0.8, 0.3]] },
    gabbat: { n: 'Gabinete de baterías', w: 0.8, d: 0.6, m: 1, l: 'FV-SOLAR', s: 'rack banco almacenamiento respaldo bateria', f: [caja(0.8, 0.6), mete(0.8, 0.6, 0.06), ['l', -0.34, -0.08, 0.34, -0.08], ['l', -0.34, 0.08, 0.34, 0.08]] },
    cargadorev: { n: 'Cargador para auto eléctrico', w: 0.35, d: 0.2, m: 1, l: 'FV-SOLAR', s: 'wallbox ev electrolinera cochera', f: [caja(0.35, 0.2), ['l', 0.03, -0.07, -0.05, 0.01, 0.04, 0.01, -0.03, 0.08]] },
    protecciones: { n: 'Tablero de protecciones CD/CA', w: 0.5, d: 0.2, m: 1, l: 'FV-SOLAR', s: 'desconectador fusibles supresor solar', f: [caja(0.5, 0.2), ['l', -0.25, 0.1, 0.25, -0.1], ['l', -0.25, -0.1, 0.25, 0.1]] }
  });
  // Piezas que ya existían y también van contra el muro
  'cama camai closet escritorio sofa sillon wc lavabo regadera tina tarja estufa refri lavadora exhibidor'.split(' ').forEach(function (k) { if (M.BLOQUES[k]) M.BLOQUES[k].m = 1; });
  M.BLOQUES.mesa.g = 'Comedor'; M.BLOQUES.sofa.g = M.BLOQUES.sillon.g = 'Sala'; M.BLOQUES.lavadora.g = 'Lavado'; M.BLOQUES.escritorio.g = 'Oficina'; M.BLOQUES.auto.g = M.BLOQUES.arbol.g = 'Exterior';
  var cd = M.BLOQUES.cama; cd.n = 'Cama matrimonial o king'; cd.s = 'queen size colchon'; cd.v = [['Matrimonial', 1.35, 1.9], ['Queen size', 1.5, 2], ['King size', 2, 2], ['California king', 1.85, 2.15]];
  Object.keys(B).forEach(function (k) { if (!M.BLOQUES[k]) M.BLOQUES[k] = B[k]; });
  M.ESPACIOS_MUEBLE = ['Recámara', 'Infantil', 'Sala', 'Comedor', 'Cocina', 'Baño', 'Lavado', 'Oficina', 'Exterior', 'Gimnasio y juegos', 'Restaurante y local', 'Escuela, salud y templo', 'Decoración', 'Comercial', 'Arquitectura', 'Eléctrica', 'Hidrosanitaria', 'IT y seguridad', 'Solar'];
  return M;
});
