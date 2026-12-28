/* RINOVAIA — Juego de planos del anteproyecto.
   A partir del programa arquitectónico (recámaras, baños, estacionamiento, tipo de inmueble, distribución)
   reparte los espacios en la planta y dibuja cada lámina en SVG con su cuadro de datos:
   conjunto, plantas por nivel, fachada, corte, estructural, eléctrico, hidrosanitario y croquis de referencia. */
(function () {
  'use strict';
  var PR = window.RinovaProyecto, F = window.RinovaFacade;
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n1(v) { return (Math.round(v * 10) / 10).toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function n2(v) { return v.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function f(v) { return Math.round(v * 10) / 10; }

  var NAVY = '#0B0F17', INK = '#18202B', MUTED = '#5A6475', GOLD = '#B8932A', TECH = '#2F4B7C', SILVER = '#C0C6D4', WATER = '#2f6db0', SEWER = '#c0492f';
  var FILL = { soc: '#FBF8EF', rec: '#F3F6FB', bano: '#EEF6FA', serv: '#F4F5F7', coch: '#F7F7F7', circ: '#FFFFFF', com: '#FBF8EF', alm: '#F6F6F4', ofi: '#F3F6FB', depto: '#FFFFFF', ext: '#F1F7F1' };

  /* ---------- Reparto de espacios (treemap ordenado "squarified") ---------- */
  // Ancho mínimo de una franja (m): en inmuebles no habitacionales un espacio chico (recepción, barra, consultorio)
  // no se estira como pasillo a todo el fondo; se recorre al final, donde la franja restante ya es angosta.
  var minStrip = 0;
  function squarify(items, x, y, w, h, out, rot) {
    if (!items.length || w <= 0 || h <= 0) return;
    if (items.length === 1) { out.push(Object.assign({}, items[0], { x: x, y: y, w: w, h: h })); return; }
    var side = Math.min(w, h), row = [items[0]], i = 1;
    function sum(r) { return r.reduce(function (s, a) { return s + a.area; }, 0); }
    function worst(r) { var s = sum(r), mx = 0, mn = Infinity; r.forEach(function (a) { mx = Math.max(mx, a.area); mn = Math.min(mn, a.area); }); return Math.max(side * side * mx / (s * s), s * s / (side * side * mn)); }
    while (i < items.length && worst(row.concat(items[i])) <= worst(row)) { row.push(items[i]); i++; }
    var s = sum(row), k;
    rot = rot || 0;
    if (minStrip && i < items.length && rot < items.length && s / Math.max(w, h) < minStrip && row.every(function (r) { return r.k !== 'circ' && r.k !== 'ext'; })) {
      return squarify(items.slice(i).concat(row), x, y, w, h, out, rot + 1);
    }
    // lo que queda detrás de esta franja no debe quedar como rendija: se le da al menos el ancho mínimo
    var restA = sum(items.slice(i)), side2 = w >= h ? h : w;
    if (minStrip && restA > 0 && restA / side2 < minStrip && items.slice(i).every(function (r) { return r.k !== 'circ' && r.k !== 'ext'; })) {
      var dA = Math.min(minStrip * side2 - restA, s * 0.35), kr = (s - dA) / s, kq = (restA + dA) / restA;
      row = row.map(function (r) { return Object.assign({}, r, { area: r.area * kr }); });
      items = row.concat(items.slice(i).map(function (r) { return Object.assign({}, r, { area: r.area * kq }); })); s = sum(row);
    }
    if (w >= h) { var cw = s / h, yy = y; for (k = 0; k < row.length; k++) { var rh = row[k].area / cw; out.push(Object.assign({}, row[k], { x: x, y: yy, w: cw, h: rh })); yy += rh; } squarify(items.slice(i), x + cw, y, w - cw, h, out); }
    else { var rh2 = s / w, xx = x; for (k = 0; k < row.length; k++) { var ww = row[k].area / rh2; out.push(Object.assign({}, row[k], { x: xx, y: y, w: ww, h: rh2 })); xx += ww; } squarify(items.slice(i), x, y + rh2, w, h - rh2, out); }
  }
  // Ajusta las áreas objetivo al área disponible de la franja; los espacios "flex" absorben el resto.
  function fit(list, area, filler) {
    var fixed = 0, wsum = 0;
    list.forEach(function (r) { if (r.flex) wsum += r.w || 1; else fixed += r.a; });
    var items = list.map(function (r) { return Object.assign({}, r); }), scale = 1;
    if (wsum) {
      var rest = area - fixed;
      if (rest < area * 0.25 * Math.min(1, wsum)) { scale = (area * 0.75) / Math.max(1, fixed); rest = area * 0.25; }
      items.forEach(function (r) { r.area = r.flex ? rest * (r.w || 1) / wsum : r.a * scale; });
    } else {
      scale = area / Math.max(1, fixed);
      if (scale > 1.3 && filler) { items.push(Object.assign({ a: area - fixed * 1.15, k: 'ext' }, filler)); items.forEach(function (r) { r.area = r.k === 'ext' ? area - fixed * 1.15 : r.a * 1.15; }); }
      else items.forEach(function (r) { r.area = r.a * scale; });
    }
    // circulaciones primero para que el núcleo quede en la misma esquina en todos los niveles
    items.sort(function (a, b) { return (b.k === 'circ') - (a.k === 'circ'); });
    return items;
  }

  /* ---------- Distribución leída de un croquis o plano subido (p.sk) ----------
     p.sk = { W, D, levels: [{ rooms: [{ n, k, x, y, w, h, g }], doors: [{ x, y, o, w }] }], by }
     Medidas en metros desde la esquina superior izquierda del contorno construido; abajo = calle.
     Los rectángulos con el mismo «g» son un solo espacio (en L): el muro entre ellos se quita. */
  function hasSketch(p) { return !!(p.sk && Array.isArray(p.sk.levels) && p.sk.levels.length && p.sk.W > 0 && p.sk.D > 0); }
  // Azotea dibujada en el boceto, con la misma forma que una planta (la usan su lámina y el recorrido). null = sin azotea dibujada
  function azoteaLevel(p, r) {
    var A = PR.azotea && hasSketch(p) ? PR.azotea(p, r.W, r.D) : null; if (!A) return null;
    var cells = A.rooms.filter(function (q) { return q.w > 0.05 && q.h > 0.05; }).map(function (q, i) {
      var c = { id: 'skaz-' + i, wk: 'skaz-' + i, n: q.n, k: q.k, x: q.x, y: q.y, w: q.w, h: q.h, m2: q.w * q.h, g: q.g != null ? 'g' + q.g : null };
      c.tapa = A.pergolas.some(function (g) { return Math.max(0, Math.min(c.x + c.w, g.x + g.w) - Math.max(c.x, g.x)) * Math.max(0, Math.min(c.y + c.h, g.y + g.h) - Math.max(c.y, g.y)) > c.m2 * 0.4; });
      return c;
    }), removed = [];
    for (var a = 0; a < cells.length; a++) for (var b = a + 1; b < cells.length; b++) if (cells[a].g && cells[a].g === cells[b].g && sharedEdge(cells[a], cells[b])) removed.push({ a: cells[a].wk, b: cells[b].wk, auto: true });
    return { cells: cells, yMid: r.D / 2, note: '', removed: removed, doors: A.doors, wins: A.wins, mob: A.mob.concat((p.sk.azotea.eq || []).filter(function (q) { return q.k !== 'panel'; }).map(function (q) { return Object.assign({}, q, { x: q.x * r.W / p.sk.W, y: q.y * r.D / p.sk.D }); })), sk: true, az: A };
  }
  function sketchLevels(p, r) {
    var sk = p.sk, kx = r.W / sk.W, ky = r.D / sk.D, levels = [], F = Math.max(1, p.floors | 0);
    for (var li = 0; li < F; li++) {
      var src = sk.levels[Math.min(li, sk.levels.length - 1)], cells = [];
      (src.rooms || []).forEach(function (q, i) {
        if (!(q.w > 0.05 && q.h > 0.05)) return;
        var id = 'sk' + li + '-' + i, o = (p.rooms && p.rooms[id]) || {};
        var c = { id: id, n: o.n ? String(o.n).slice(0, 40) : q.n, k: q.k || 'soc', x: q.x * kx, y: q.y * ky, w: q.w * kx, h: q.h * ky, g: q.g != null ? 'g' + q.g : null, cars: q.cars };
        if (o.x && o.x.length) c.fx = o.x.filter(function (x) { return PR.EQUIPO[x]; });
        c.use = PR.useOf(c.n, c.k);
        if (c.k === 'coch' && !c.cars) c.cars = Math.max(1, Math.min(4, Math.floor(c.w / 2.5)));
        cells.push(c);
      });
      cells.forEach(function (c) { c.band = c.y + c.h / 2 > r.D / 2 ? 'front' : 'back'; c.wk = c.id; });
      var removed = applyWalls(p, li, cells);
      // los tramos de un mismo espacio en L quedan integrados
      for (var a = 0; a < cells.length; a++) for (var b = a + 1; b < cells.length; b++)
        if (cells[a].g && cells[a].g === cells[b].g && sharedEdge(cells[a], cells[b])) removed.push({ a: cells[a].wk, b: cells[b].wk, auto: true });
      cells.forEach(function (c) { c.m2 = c.w * c.h; c.a = c.base = Math.round(c.m2 * 2) / 2; });
      var doors = (li < sk.levels.length ? src.doors || [] : []).map(function (d) { return { x: d.x * kx, y: d.y * ky, o: d.o === 'v' ? 'v' : 'h', w: (d.w || 0.9) * (d.o === 'v' ? ky : kx), main: !!d.main }; });
      // ventanas dibujadas en el boceto (si el origen no las trae, se proponen por espacio)
      var wins = li < sk.levels.length && Array.isArray(src.wins) && src.wins.length ? src.wins.map(function (d) { return { x: d.x * kx, y: d.y * ky, o: d.o === 'v' ? 'v' : 'h', w: d.w * (d.o === 'v' ? ky : kx) }; }) : null;
      // muebles dibujados en el boceto: conservan su medida real
      var mob = li < sk.levels.length && Array.isArray(src.mob) && src.mob.length ? src.mob.map(function (q) { return Object.assign({}, q, { x: q.x * kx, y: q.y * ky }); }) : null;
      levels.push({ cells: cells, yMid: r.D / 2, note: '', removed: removed, doors: doors, wins: wins, mob: mob, sk: true });
    }
    return levels;
  }

  /* ---------- Planta baja de estacionamiento ----------
     Cajones a 90° de 2.50 × 5.00 m con pasillo de circulación de 6.00 m (doble sentido); con un frente angosto el pasillo
     baja hasta 3.50 m (un sentido). Las franjas corren de la calle al fondo: [cajones][pasillo][cajones] cada 16 m de
     frente; si hay más de un pasillo, una circulación transversal al fondo los une (y con fondo suficiente, otra fila de
     cajones detrás). La entrada vehicular abre el pasillo más cercano al lado elegido (p.pbAccV) y el acceso peatonal
     (vestíbulo, escalera y elevador, servicios) va en la franja más cercana a p.pbAccP, siempre al frente y a la calle.
     Un cajón para personas con discapacidad (3.80 m) queda junto al vestíbulo. Medidas en m desde la esquina posterior
     izquierda del desplante (y crece hacia la calle), como el resto de las plantas. */
  var CAJ = { w: 2.5, l: 5, pas: 6, pasMin: 3.5, pcd: 3.8, ent: 3 };
  function ladoX(l, W) { return l === 'izq' ? 0 : l === 'der' ? W : W / 2; }
  function parkingPlan(p, W, D) {
    var out = { cells: [], removed: [], cars: 0, pcd: 0, ok: false, W: W, D: D };
    if (!(W >= CAJ.l + CAJ.pasMin) || !(D >= 12)) { out.msg = 'El desplante (' + n1(W) + ' × ' + n1(D) + ' m) no alcanza para cajones a 90°: se necesitan al menos ' + n1(CAJ.l + CAJ.pasMin) + ' m de frente y 12 m de fondo construidos.'; return out; }
    // 1 · Franjas a lo ancho: S = cajones (5 m), A = pasillo (6 m), V = servicios
    var seq = [], rest = W;
    while (rest >= 2 * CAJ.l + CAJ.pas) { seq.push({ t: 'S', w: CAJ.l }, { t: 'A', w: CAJ.pas }, { t: 'S', w: CAJ.l }); rest -= 2 * CAJ.l + CAJ.pas; }
    if (rest >= CAJ.l + CAJ.pas) { seq.push({ t: 'A', w: CAJ.pas }, { t: 'S', w: CAJ.l }); rest -= CAJ.l + CAJ.pas; }
    else if (!seq.length) { var a0 = Math.min(rest - CAJ.l, CAJ.pas); seq.push({ t: 'S', w: CAJ.l }, { t: 'A', w: a0, uno: a0 < CAJ.pas - 0.01 }); rest -= CAJ.l + a0; }
    if (rest >= 2.5) seq.push({ t: 'V', w: rest });
    else if (rest > 0.01) { var nA0 = seq.filter(function (q) { return q.t === 'A'; }).length; seq.forEach(function (q) { if (q.t === 'A') q.w += rest / nA0; }); }
    var vx = ladoX(p.pbAccV || 'der', W), px = ladoX(p.pbAccP || 'izq', W);
    function place(list) { var x = 0; return list.map(function (q) { var o = Object.assign({}, q, { x0: x, x1: x + q.w }); x += q.w; return o; }); }
    function mid(q) { return (q.x0 + q.x1) / 2; }
    // la entrada vehicular toma el pasillo más cercano a su lado; el acceso peatonal, la franja de cajones o servicios más cercana al suyo
    function pick(list) {
      var A = list.filter(function (q) { return q.t === 'A'; }).sort(function (a, b) { return Math.abs(mid(a) - vx) - Math.abs(mid(b) - vx); })[0];
      var C = list.filter(function (q) { return q.t === 'V' ? q.w >= 4 : q.t === 'S'; }).sort(function (a, b) { return Math.abs(mid(a) - px) - Math.abs(mid(b) - px); })[0];
      return { L: list, A: A, C: C, sc: Math.abs(mid(A) - vx) + Math.abs(mid(C) - px) };
    }
    var c1 = pick(place(seq)), c2 = pick(place(seq.slice().reverse())), P = c2.sc < c1.sc - 0.01 ? c2 : c1, strips = P.L;
    // cajón PCD junto al vestíbulo: en la misma franja o, si el núcleo va en la franja de servicios, en la de cajones vecina
    var ci = strips.indexOf(P.C), pcdS = P.C.t === 'S' ? P.C : [strips[ci - 1], strips[ci + 1]].filter(function (q) { return q && q.t === 'S'; })[0];
    var aisles = strips.filter(function (q) { return q.t === 'A'; }), cross = aisles.length > 1, y1 = 0, cells = out.cells, no = 0;
    function cell(o) { o.m2 = o.w * o.h; o.area = o.m2; o.band = o.y + o.h > D - 0.01 ? 'front' : 'back'; o.wk = o.id; cells.push(o); return o; }
    // filas de cajones: slots a lo largo del eje («y» = franja de la calle al fondo, «x» = fila posterior)
    function stalls(x, y, w, h, axis, face, pcdEnd) {
      var len = axis === 'y' ? h : w, slots = [], a = 0, b = len;
      if (pcdEnd && len >= CAJ.pcd) { slots.push({ a0: len - CAJ.pcd, a1: len, pcd: true }); b = len - CAJ.pcd; out.pcd++; }
      var n = Math.floor((b - a) / CAJ.w + 1e-6), st = b - n * CAJ.w; // los cajones se cargan hacia el vestíbulo / la calle
      for (var i = 0; i < n; i++) slots.push({ a0: st + i * CAJ.w, a1: st + (i + 1) * CAJ.w });
      if (!slots.length) return null;
      slots.sort(function (q, r2) { return q.a0 - r2.a0; });
      var first = out.cars + 1; out.cars += slots.length;
      slots.forEach(function (q, k) { q.no = first + k; });
      return cell({ n: 'Cajones ' + (slots.length > 1 ? first + '–' + (first + slots.length - 1) : first), k: 'coch', pk: 'cajones', id: 'estac-caj-' + (++no), x: x, y: y, w: w, h: h, axis: axis, face: face, slots: slots, cars: slots.length });
    }
    // 2 · Circulación transversal al fondo (une los pasillos) y fila posterior de cajones
    if (cross) {
      var back = D >= 2 * CAJ.l + CAJ.pas + 6;
      if (back) stalls(0, 0, W, CAJ.l, 'x', 'S');
      var yb = back ? CAJ.l : 0;
      cell({ n: 'Circulación vehicular', k: 'coch', pk: 'pasillo', id: 'estac-pas-fondo', x: 0, y: yb, w: W, h: CAJ.pas, dir: 'x' });
      y1 = yb + CAJ.pas;
    }
    // 3 · Franjas de la calle al fondo
    strips.forEach(function (q, i) {
      var H = D - y1;
      if (q.t === 'A') {
        var ent = q === P.A;
        if (ent) {
          cell({ n: q.uno ? 'Entrada vehicular (un sentido)' : 'Entrada y salida vehicular', k: 'coch', pk: 'entrada', id: 'estac-entrada', x: q.x0, y: D - CAJ.ent, w: q.w, h: CAJ.ent, dir: 'y', uno: !!q.uno });
          out.entrada = { x0: q.x0, x1: q.x1, uno: !!q.uno };
        }
        cell({ n: 'Circulación vehicular', k: 'coch', pk: 'pasillo', id: 'estac-pas-' + i, x: q.x0, y: y1, w: q.w, h: H - (ent ? CAJ.ent : 0), dir: 'y', uno: !!q.uno });
        return;
      }
      var face = strips[i + 1] && strips[i + 1].t === 'A' ? 'E' : 'W', top = D;
      if (q === P.C) {
        // acceso peatonal: vestíbulo a la calle, escalera y elevador, servicios; cajón PCD junto al vestíbulo
        var core = [['Vestíbulo', 'circ', 'vestibulo', 3], ['Escalera y elevador', 'circ', 'estac-escalera', Math.max(3.6, 18 / q.w)], ['Cuarto de máquinas', 'serv', 'estac-maquinas', 2.5]];
        if (p.type === 'deptos') core.push(['Basura y medidores', 'serv', 'estac-basura', 2.5]);
        if (p.type === 'oficinas') core.push(['Cuarto de datos (site)', 'serv', 'estac-site', 2.5]);
        core.forEach(function (c, k) {
          if (k > 1 && top - c[3] < y1 + (q.t === 'S' ? CAJ.pcd : 0)) return; // con poco fondo, los servicios ceden
          top -= c[3]; cell({ n: c[0], k: c[1], id: c[2], x: q.x0, y: top, w: q.w, h: c[3] });
        });
        out.peatonal = { x0: q.x0, x1: q.x1 };
      }
      if (top - y1 < 0.5) return;
      if (q.t === 'V') { cell({ n: q === P.C ? 'Bodega' : 'Servicios y bodega', k: 'serv', id: 'estac-bodega-' + i, x: q.x0, y: y1, w: q.w, h: top - y1 }); return; }
      if (!stalls(q.x0, y1, q.w, top - y1, 'y', face, q === pcdS) && top - y1 > 0.5) cell({ n: 'Bodega', k: 'serv', id: 'estac-bodega-' + i, x: q.x0, y: y1, w: q.w, h: top - y1 });
    });
    // sin muros entre cajones y circulaciones: es una sola planta abierta
    var ck = cells.filter(function (c) { return c.k === 'coch'; });
    ck.forEach(function (a, i) { ck.slice(i + 1).forEach(function (b) { out.removed.push({ a: a.wk, b: b.wk }); }); });
    out.ok = out.cars > 0;
    if (!out.ok) out.msg = 'El desplante no alcanza para cajones después del vestíbulo y la circulación.';
    out.aisles = aisles.length;
    // columnas del estacionamiento: en los paños de los pasillos y muros (nunca dentro de la circulación)
    var cx = [0, W]; aisles.forEach(function (q) { cx.push(q.x0, q.x1); });
    out.colX = cx.filter(function (v, i, a) { return a.indexOf(v) === i; }).sort(function (a, b) { return a - b; });
    out.crossY = cross ? [y1 - CAJ.pas, y1] : null;
    return out;
  }
  function parkingLevel(p, r) {
    var pk = parkingPlan(p, r.W, r.D);
    if (!pk.ok) return null;
    return { cells: pk.cells.map(function (c) { return Object.assign({}, c); }), yMid: r.D / 2, note: 'Estacionamiento en planta baja', removed: pk.removed.slice(), parking: pk };
  }
  function layoutLevels(p, r) {
    if (hasSketch(p)) return sketchLevels(p, r);
    var prog = PR.program(p), levels = [];
    // Núcleo de escalera: el mismo cubo en todas las plantas, pegado a un lado, con vestíbulo o pasillo
    // al frente y al fondo; así la escalera arranca y llega a una circulación, nunca a la puerta de una recámara.
    var isStair = function (x) { return /^Escalera$/.test(x.n); };
    var core = null;
    if (prog.length > 1 && /casa|comercial|bodega/.test(p.type) && prog.every(function (lv) { return lv.front.concat(lv.back).some(isStair); }) && r.W - 2.6 >= 5.5 && r.D >= 7) {
      var lv0 = prog[0], fa0 = lv0.front.reduce(function (s, x) { return s + (x.flex ? 30 * (x.w || 1) : x.a); }, 0), ba0 = lv0.back.filter(function (x) { return !isStair(x); }).reduce(function (s, x) { return s + (x.flex ? 30 * (x.w || 1) : x.a); }, 0);
      var hB0 = r.D - Math.max(0.36, Math.min(0.68, fa0 / Math.max(1, fa0 + ba0))) * r.D, sh = Math.min(3.9, r.D - 2.4);
      var s0 = Math.max(0, Math.min(r.D - sh, hB0 - sh / 2));
      if (s0 < 1.1) s0 = 0; if (r.D - (s0 + sh) < 1.1) sh = r.D - s0;
      core = { w: 2.6, y0: s0, y1: s0 + sh };
    }
    var pkL = PR.pbEstac(p) ? parkingLevel(p, r) : null;
    prog.forEach(function (lv, li) {
      if (lv.parking) { levels.push(pkL || { cells: [{ n: 'Estacionamiento', k: 'coch', id: 'estac', x: 0, y: 0, w: r.W, h: r.D, m2: r.W * r.D, area: r.W * r.D, band: 'front', wk: 'estac', cars: 1 }], yMid: r.D / 2, note: lv.note, removed: [] }); return; }
      var X0 = 0, cells = [], W = r.W, D = r.D;
      if (core) {
        var st = lv.front.concat(lv.back).filter(isStair)[0];
        lv = { front: lv.front.filter(function (x) { return !isStair(x); }), back: lv.back.filter(function (x) { return !isStair(x); }), note: lv.note };
        cells.push(Object.assign({}, st, { x: 0, y: core.y0, w: core.w, h: core.y1 - core.y0, area: core.w * (core.y1 - core.y0) }));
        if (core.y0 > 0.01) cells.push({ n: 'Pasillo', k: 'circ', id: 'pasillo-n' + li + '-fondo', x: 0, y: 0, w: core.w, h: core.y0, area: core.w * core.y0 });
        if (D - core.y1 > 0.01) cells.push({ n: li === 0 ? 'Vestíbulo' : 'Pasillo', k: 'circ', id: (li === 0 ? 'vestibulo' : 'pasillo-n' + li + '-frente'), x: 0, y: core.y1, w: core.w, h: D - core.y1, area: core.w * (D - core.y1) });
        X0 = core.w; W = r.W - core.w;
      }
      var fa = lv.front.reduce(function (s, x) { return s + (x.flex ? 30 * (x.w || 1) : x.a); }, 0);
      var ba = lv.back.reduce(function (s, x) { return s + (x.flex ? 30 * (x.w || 1) : x.a); }, 0);
      var hF = !ba ? D : !fa ? 0 : Math.max(0.36, Math.min(0.68, fa / (fa + ba))) * D, hB = D - hF;
      var top = li === 0 ? (p.type === 'casa' ? 'Jardín' : 'Área común') : 'Terraza';
      minStrip = /casa|deptos/.test(p.type) ? 0 : 2.6;
      squarify(fit(lv.back, W * hB, { n: top }), X0, 0, W, hB, cells);
      squarify(fit(lv.front, W * hF, { n: li === 0 ? (p.type === 'casa' ? 'Jardín frontal' : 'Plaza de acceso') : 'Terraza' }), X0, hB, W, hF, cells);
      cells.forEach(function (c) { c.band = c.y < hB - 0.01 ? 'back' : 'front'; c.wk = c.id || 'k:' + c.n + ':' + c.band; });
      minStrip = 0;
      var removed = applyWalls(p, li, cells, W, D);
      cells.forEach(function (c) {
        c.m2 = c.w * c.h;
        if (c.unit && (c.k === 'depto' || (p.type === 'hotel' && c.k === 'rec'))) { c.sub = []; squarify(fit(unitRooms(p), c.m2 * 0.94), c.x, c.y, c.w, c.h, c.sub); c.sub.forEach(function (s) { s.m2 = s.w * s.h; }); }
      });
      levels.push({ cells: cells, yMid: hB, note: lv.note, removed: removed });
    });
    return levels;
  }
  /* ---------- Muros editables ----------
     p.walls = { m: [{ l, a, b, d }], x: [{ l, a, b }] }: a y b son las claves de los dos espacios que separa el
     muro. «m» desplaza la línea completa del muro d metros (positivo = derecha / hacia la calle) y «x» lo quita
     (los dos espacios quedan integrados). Si el programa cambia y los espacios ya no colindan, se ignora. */
  var WEPS = 0.03, WMIN = 1.2;
  function sharedEdge(A, B) {
    var o = null, c;
    if (Math.abs(A.x + A.w - B.x) < WEPS) { o = 'v'; c = B.x; } else if (Math.abs(B.x + B.w - A.x) < WEPS) { o = 'v'; c = A.x; }
    if (o) { var lo = Math.max(A.y, B.y), hi = Math.min(A.y + A.h, B.y + B.h); if (hi - lo > 0.05) return { o: o, c: c, lo: lo, hi: hi }; }
    o = null;
    if (Math.abs(A.y + A.h - B.y) < WEPS) { o = 'h'; c = B.y; } else if (Math.abs(B.y + B.h - A.y) < WEPS) { o = 'h'; c = A.y; }
    if (o) { var lo2 = Math.max(A.x, B.x), hi2 = Math.min(A.x + A.w, B.x + B.w); if (hi2 - lo2 > 0.05) return { o: o, c: c, lo: lo2, hi: hi2 }; }
    return null;
  }
  // Todos los espacios que tocan la misma línea de muro (recta continua) y de qué lado quedan
  function wallLine(cells, e) {
    var lo = e.lo, hi = e.hi, grow = true, mem = [];
    function span(c) { return e.o === 'v' ? [c.y, c.y + c.h] : [c.x, c.x + c.w]; }
    function side(c) { var a = e.o === 'v' ? c.x : c.y, l = e.o === 'v' ? c.w : c.h; return Math.abs(a + l - e.c) < WEPS ? -1 : Math.abs(a - e.c) < WEPS ? 1 : 0; }
    while (grow) {
      grow = false;
      cells.forEach(function (c) { if (!side(c)) return; var sp = span(c); if (Math.min(hi, sp[1]) - Math.max(lo, sp[0]) > 0.05 && (sp[0] < lo - 1e-6 || sp[1] > hi + 1e-6)) { lo = Math.min(lo, sp[0]); hi = Math.max(hi, sp[1]); grow = true; } });
    }
    cells.forEach(function (c) { var sd = side(c), sp = span(c); if (sd && Math.min(hi, sp[1]) - Math.max(lo, sp[0]) > 0.05) mem.push({ c: c, side: sd }); });
    var mn = -Infinity, mx = Infinity;
    mem.forEach(function (m) { var l = e.o === 'v' ? m.c.w : m.c.h; if (m.side < 0) mn = Math.max(mn, WMIN - l); else mx = Math.min(mx, l - WMIN); });
    return { mem: mem, lo: lo, hi: hi, min: Math.min(0, mn), max: Math.max(0, mx) };
  }
  function moveWall(cells, e, d) {
    var L = wallLine(cells, e); d = Math.max(L.min, Math.min(L.max, d)); if (Math.abs(d) < 1e-3) return 0;
    L.mem.forEach(function (m) {
      if (e.o === 'v') { if (m.side < 0) m.c.w += d; else { m.c.x += d; m.c.w -= d; } }
      else { if (m.side < 0) m.c.h += d; else { m.c.y += d; m.c.h -= d; } }
    });
    return d;
  }
  function byKey(cells, k) { for (var i = 0; i < cells.length; i++) if (cells[i].wk === k) return cells[i]; return null; }
  function applyWalls(p, li, cells) {
    var w = p.walls || {}, out = [];
    (w.m || []).forEach(function (m) {
      if (m.l !== li) return; var A = byKey(cells, m.a), B = byKey(cells, m.b), e = A && B && sharedEdge(A, B);
      if (e) moveWall(cells, e, +m.d || 0);
    });
    (w.x || []).forEach(function (x) { if (x.l === li && byKey(cells, x.a) && byKey(cells, x.b)) out.push({ a: x.a, b: x.b }); });
    return out;
  }
  function isRemoved(lv, a, b) { return (lv.removed || []).some(function (x) { return (x.a === a && x.b === b) || (x.a === b && x.b === a); }); }
  // Muros interiores entre espacios (un tramo por cada par que colinda)
  function wallSegments(lv) {
    var cells = lv.cells, out = [];
    for (var i = 0; i < cells.length; i++) for (var j = i + 1; j < cells.length; j++) {
      var e = sharedEdge(cells[i], cells[j]); if (!e) continue;
      var A = cells[i], B = cells[j];
      // a = izquierda/arriba, b = derecha/abajo
      var aFirst = e.o === 'v' ? A.x < B.x : A.y < B.y;
      e.a = (aFirst ? A : B).wk; e.b = (aFirst ? B : A).wk; e.A = aFirst ? A : B; e.B = aFirst ? B : A;
      e.off = isRemoved(lv, e.a, e.b); out.push(e);
    }
    return out;
  }
  function wallRange(lv, e) { var L = wallLine(lv.cells, e); return { min: L.min, max: L.max }; }
  // Lados de un espacio menos los tramos de muro quitados
  function sideLines(c, offs) {
    var sides = [['h', c.y, c.x, c.x + c.w], ['h', c.y + c.h, c.x, c.x + c.w], ['v', c.x, c.y, c.y + c.h], ['v', c.x + c.w, c.y, c.y + c.h]], out = [];
    sides.forEach(function (sd) {
      var parts = [[sd[2], sd[3]]];
      offs.forEach(function (e) {
        if (e.o !== sd[0] || Math.abs(e.c - sd[1]) > WEPS) return;
        var nx = []; parts.forEach(function (pt) { if (e.hi <= pt[0] || e.lo >= pt[1]) nx.push(pt); else { if (e.lo > pt[0] + 0.02) nx.push([pt[0], e.lo]); if (e.hi < pt[1] - 0.02) nx.push([e.hi, pt[1]]); } }); parts = nx;
      });
      parts.forEach(function (pt) { out.push(sd[0] === 'h' ? [pt[0], sd[1], pt[1], sd[1]] : [sd[1], pt[0], sd[1], pt[1]]); });
    });
    return out;
  }
  var SHORT = { 'Rec. principal': 'Rec. 1', 'Medio baño': '½ B', 'Lavado': 'Lav.', 'Estancia · comedor · cocina': 'Estancia' };
  function unitRooms(p) {
    if (p.type === 'hotel') return [{ n: 'Recámara', a: 19, k: 'rec', id: 'h-rec' }, { n: 'Baño', a: 5.5, k: 'bano', id: 'h-bano' }, { n: 'Clóset', a: 2.5, k: 'serv', id: 'h-closet' }];
    return PR.deptoRooms(p.beds, p.baths, p.halfBaths, p.layout, p).map(function (r) {
      var renamed = p.rooms && p.rooms[r.id] && p.rooms[r.id].n;
      var n = renamed ? r.n : SHORT[r.n] || r.n.replace(/^Recámara (\d+)$/, 'Rec. $1').replace(/^Baño principal$/, 'Baño');
      return Object.assign({}, r, { n: n });
    });
  }
  /* ---------- Marco de lámina ---------- */
  var VW = 1100, VH = 780, TB = 74;
  function frame(body, meta) {
    var o = [];
    o.push('<svg class="plan-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + VW + ' ' + VH + '" font-family="Inter,system-ui,sans-serif" data-sheet="' + esc(meta.code) + '">');
    o.push('<rect width="' + VW + '" height="' + VH + '" fill="#FFFFFF"/>');
    o.push('<rect data-cad-layer="R-CUADRO" x="10" y="10" width="' + (VW - 20) + '" height="' + (VH - 20) + '" fill="none" stroke="' + INK + '" stroke-width="1.2"/>');
    o.push(body);
    var y = VH - 10 - TB, x = 10;
    o.push('<g font-size="11" fill="' + MUTED + '" data-cad-layer="R-CUADRO">');
    o.push('<rect x="' + x + '" y="' + y + '" width="' + (VW - 20) + '" height="' + TB + '" fill="#FBFCFD" stroke="' + INK + '" stroke-width="1.2"/>');
    o.push('<rect x="' + x + '" y="' + y + '" width="190" height="' + TB + '" fill="' + NAVY + '"/>');
    o.push('<text x="' + (x + 20) + '" y="' + (y + 32) + '" font-family="Montserrat,Inter,sans-serif" font-size="17" font-weight="600" letter-spacing="4" fill="#FFFFFF">RINOVAIA</text>');
    o.push('<text x="' + (x + 20) + '" y="' + (y + 50) + '" font-size="8.5" letter-spacing="1" fill="#A9B1C1">ARQUITECTURA · INGENIERÍA</text>');
    o.push('<rect x="' + (x + 20) + '" y="' + (y + 58) + '" width="34" height="2" fill="#D4AF37"/>');
    var cols = [[210, 'PROYECTO', meta.project, 250], [470, 'UBICACIÓN', meta.loc, 200], [680, 'LÁMINA', meta.name, 230], [920, 'CLAVE', meta.code, 80]];
    cols.forEach(function (c) {
      o.push('<line x1="' + (x + c[0] - 10) + '" y1="' + y + '" x2="' + (x + c[0] - 10) + '" y2="' + (y + TB) + '" stroke="' + SILVER + '"/>');
      o.push('<text x="' + (x + c[0]) + '" y="' + (y + 20) + '" font-size="9" letter-spacing="1.2" font-weight="700">' + c[1] + '</text>');
      o.push('<text x="' + (x + c[0]) + '" y="' + (y + 40) + '" font-size="' + (c[1] === 'CLAVE' ? 18 : 13) + '" font-weight="700" fill="' + INK + '">' + esc(clip(c[2], c[3] / 7.2)) + '</text>');
    });
    o.push('<text x="' + (x + 210) + '" y="' + (y + 62) + '" font-size="10">' + esc(meta.sub || '') + '</text>');
    o.push('<text x="' + (x + 680) + '" y="' + (y + 62) + '" font-size="10">Escala gráfica · Fecha ' + esc(meta.date) + '</text>');
    o.push('<text x="' + (x + 920) + '" y="' + (y + 62) + '" font-size="9" fill="' + GOLD + '" font-weight="700">ANTEPROYECTO</text>');
    o.push('</g></svg>');
    return o.join('');
  }
  function clip(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, Math.max(3, n - 1)) + '…' : s; }
  function north(x, y) { return '<g data-cad-layer="A-NORTE" transform="translate(' + x + ' ' + y + ')"><circle r="18" fill="#fff" stroke="' + INK + '"/><path d="M0 -15 L7 10 L0 5 L-7 10Z" fill="' + INK + '"/><text y="-22" text-anchor="middle" font-size="11" font-weight="700" fill="' + INK + '">N</text></g>'; }
  function scaleBar(s) { // s px/m, alineada a la derecha sobre el cuadro de datos
    var step = [1, 2, 5, 10, 20, 50].filter(function (v) { return v * s >= 28; })[0] || 50, w = 4 * step * s, x = VW - 30 - w, y = VH - TB - 30;
    var o = ['<g font-size="9" fill="' + MUTED + '" data-cad-layer="A-ESCALA" data-pxm="' + f(s * 100) / 100 + '">'];
    for (var i = 0; i < 4; i++) o.push('<rect x="' + f(x + i * step * s) + '" y="' + y + '" width="' + f(step * s) + '" height="5" fill="' + (i % 2 ? '#fff' : INK) + '" stroke="' + INK + '" stroke-width=".6"/>');
    o.push('<text x="' + f(x) + '" y="' + (y + 16) + '">0</text><text x="' + f(x + w) + '" y="' + (y + 16) + '" text-anchor="end">' + 4 * step + ' m</text></g>');
    return o.join('');
  }

  /* ---------- Planta arquitectónica / instalaciones ---------- */
  function planSheet(ctx, li, layers) {
    var p = ctx.p, r = ctx.r, lv = li === 'az' ? ctx.az : ctx.levels[li];
    var areaW = VW - 220, areaH = VH - TB - 160;
    var s = Math.min(areaW / r.W, areaH / r.D), W = r.W * s, D = r.D * s;
    var x0 = 110 + (areaW - W) / 2, y0 = 70 + (areaH - D) / 2;
    function X(m) { return f(x0 + m * s); } function Y(m) { return f(y0 + m * s); }
    var o = [], i, j, on = layers;
    var bx = r.W / p.bays;

    // Ejes y columnas
    if (on.arq || on.est) {
      o.push('<g stroke="' + SILVER + '" stroke-width=".8" stroke-dasharray="10 4 2 4" data-cad-layer="A-EJES">');
      for (i = 0; i <= p.bays; i++) o.push('<line x1="' + X(bx * i) + '" y1="' + f(y0 - 36) + '" x2="' + X(bx * i) + '" y2="' + f(y0 + D + 14) + '"/>');
      for (j = 0; j <= r.rows; j++) o.push('<line x1="' + f(x0 - 36) + '" y1="' + Y(r.D / r.rows * j) + '" x2="' + f(x0 + W + 14) + '" y2="' + Y(r.D / r.rows * j) + '"/>');
      o.push('</g><g font-size="10.5" font-weight="700" fill="' + TECH + '" text-anchor="middle" data-cad-layer="A-EJES-REF">');
      for (i = 0; i <= p.bays; i++) o.push('<circle cx="' + X(bx * i) + '" cy="' + f(y0 - 48) + '" r="10.5" fill="#fff" stroke="' + TECH + '"/><text x="' + X(bx * i) + '" y="' + f(y0 - 44.5) + '">' + (i + 1) + '</text>');
      for (j = 0; j <= r.rows; j++) o.push('<circle cx="' + f(x0 - 48) + '" cy="' + Y(r.D / r.rows * j) + '" r="10.5" fill="#fff" stroke="' + TECH + '"/><text x="' + f(x0 - 48) + '" y="' + f(y0 + r.D / r.rows * j * s + 3.5) + '">' + String.fromCharCode(65 + j) + '</text>');
      o.push('</g>');
    }
    var faint = !on.arq;
    // Espacios
    o.push('<g>');
    lv.cells.forEach(function (c) {
      o.push('<rect' + (c.id ? ' data-rid="' + esc(c.id) + '"' : '') + ' x="' + X(c.x) + '" y="' + Y(c.y) + '" width="' + f(c.w * s) + '" height="' + f(c.h * s) + '" fill="' + (faint ? '#fff' : FILL[c.k] || '#fff') + '"/>');
      if (c.sub) c.sub.forEach(function (u) { if (u.id) o.push('<rect data-rid="' + esc(u.id) + '" x="' + X(u.x) + '" y="' + Y(u.y) + '" width="' + f(u.w * s) + '" height="' + f(u.h * s) + '" fill="transparent"/>'); });
    });
    o.push('</g>');
    // Mobiliario: los espacios que la persona amuebló en su boceto llevan sus piezas; los demás, la propuesta automática
    var propio = lv.mob && window.BocetoMotor;
    function conMueble(c) { return lv.cells.some(function (o) { return (o === c || (c.g && o.g === c.g)) && lv.mob.some(function (q) { return q.x > o.x && q.x < o.x + o.w && q.y > o.y && q.y < o.y + o.h; }); }); }
    if (on.arq) o.push('<g data-cad-layer="A-MOBILIARIO">' + (propio ? furniture(lv.cells.filter(function (c) { return !conMueble(c) && (!lv.az || /Escalera/.test(c.n)); }), X, Y, s, p, r) + window.BocetoMotor.mobiliarioSvg(lv.mob, s, +X(0), +Y(0)) : furniture(lv.cells, X, Y, s, p, r)) + '</g>');
    // Muros interiores
    o.push('<g fill="none" stroke="' + (faint ? '#9AA3B2' : INK) + '" stroke-linecap="square" data-cad-layer="A-MUROS">');
    var segs = wallSegments(lv), offs = segs.filter(function (e) { return e.off; });
    lv.cells.forEach(function (c) {
      var attr = ' stroke-width="' + (c.k === 'ext' ? 1 : 2.6) + '"' + (c.k === 'ext' ? ' stroke-dasharray="4 3"' : '');
      if (!offs.length) o.push('<rect x="' + X(c.x) + '" y="' + Y(c.y) + '" width="' + f(c.w * s) + '" height="' + f(c.h * s) + '"' + attr + '/>');
      else sideLines(c, offs).forEach(function (q) { o.push('<line x1="' + X(q[0]) + '" y1="' + Y(q[1]) + '" x2="' + X(q[2]) + '" y2="' + Y(q[3]) + '"' + attr + '/>'); });
      if (c.sub) c.sub.forEach(function (u) { o.push('<rect x="' + X(u.x) + '" y="' + Y(u.y) + '" width="' + f(u.w * s) + '" height="' + f(u.h * s) + '" stroke-width="1.2"/>'); });
    });
    o.push('<rect x="' + f(x0) + '" y="' + f(y0) + '" width="' + f(W) + '" height="' + f(D) + '" stroke-width="5.5"/></g>');
    // Columnas
    if ((on.arq || on.est) && !lv.az) {
      var cs = Math.max(6, Math.min(14, (r.col.s[0] / 100) * s));
      o.push('<g fill="' + INK + '" data-cad-layer="E-COLUMNAS">');
      var pkC = lv.parking && lv.parking.colX;
      if (pkC) for (j = 0; j <= r.rows; j++) { var yy = r.D / r.rows * j, cr = lv.parking.crossY; if (cr && yy > cr[0] + 0.3 && yy < cr[1] - 0.3) continue; pkC.forEach(function (xx) { o.push('<rect x="' + f(X(xx) - cs / 2) + '" y="' + f(Y(yy) - cs / 2) + '" width="' + f(cs) + '" height="' + f(cs) + '"/>'); }); }
      else for (i = 0; i <= p.bays; i++) for (j = 0; j <= r.rows; j++) o.push('<rect x="' + f(X(bx * i) - cs / 2) + '" y="' + f(Y(r.D / r.rows * j) - cs / 2) + '" width="' + f(cs) + '" height="' + f(cs) + '"/>');
      o.push('</g>');
    }
    // Puertas y ventanas
    if (on.arq) o.push('<g data-cad-layer="A-PUERTAS-VENTANAS">' + openings(lv, X, Y, s, li, r, p) + '</g>');
    // Rótulos
    o.push('<g text-anchor="middle" fill="' + INK + '" data-cad-layer="A-TEXTO">');
    // un espacio en L (varios rectángulos del mismo grupo) lleva un solo rótulo, en su tramo mayor, con el área total
    var gArea = {}, gMain = {};
    lv.cells.forEach(function (c) { if (!c.g) return; gArea[c.g] = (gArea[c.g] || 0) + c.m2; var g0 = gMain[c.g]; if (!g0 || (c.tapa ? g0.tapa && c.m2 > g0.m2 : g0.tapa || c.m2 > g0.m2)) gMain[c.g] = c; }); // bajo la pérgola solar el rótulo no se leería
    lv.cells.forEach(function (c) {
      if (c.g && gMain[c.g] !== c) return;
      var fs = c.w * s > 130 && c.h * s > 60 ? 13 : c.w * s > 70 ? 11 : 9.5, cx = X(c.x + c.w / 2), cy = Y(c.y + c.h / 2); if (lv.az && c.k !== 'ext') { fs = Math.min(fs, (c.w * s - 10) / (c.n.length * 0.58)); cy = Y(c.y + c.h * 0.72); }
      if (c.sub) {
        o.push('<text x="' + cx + '" y="' + f(Y(c.y) + 15) + '" font-size="11" font-weight="800" fill="' + TECH + '">' + esc(c.n.toUpperCase()) + ' · ' + n1(c.m2) + ' m²</text>');
        if (on.arq) c.sub.forEach(function (u) { if (u.w * s > 34 && u.h * s > 22) o.push('<text x="' + X(u.x + u.w / 2) + '" y="' + f(Y(u.y + u.h / 2) + 3) + '" font-size="' + (u.w * s > 70 ? 10 : 8.5) + '" font-weight="600">' + esc(u.n) + '</text>'); });
        return;
      }
      if (c.w * s < 40 || c.h * s < 26) return;
      o.push('<text x="' + cx + '" y="' + f(cy - 2) + '" font-size="' + fs + '" font-weight="700">' + esc(lv.az ? c.n : clip(c.n, c.w * s / (fs * 0.58))) + '</text>');
      o.push('<text x="' + cx + '" y="' + f(cy + fs + 1) + '" font-size="' + (fs - 2) + '" fill="' + MUTED + '">' + n1(c.g ? gArea[c.g] : c.m2) + ' m²</text>');
    });
    o.push('</g>');
    if (on.ele) o.push('<g data-cad-layer="IE-ELECTRICA">' + electric(lv, X, Y, s, li, x0, y0, D) + '</g>');
    if (on.hid) o.push('<g data-cad-layer="IH-HIDROSANITARIA">' + hydraulic(lv, X, Y, s, x0, y0, W, D) + '</g>');
    // Cotas
    if (on.cot) {
      o.push('<g stroke="' + GOLD + '" fill="' + GOLD + '" font-size="11.5" font-weight="600" stroke-width="1" data-cad-layer="A-COTAS">');
      var cy2 = y0 + D + 40;
      o.push('<line x1="' + f(x0) + '" y1="' + f(cy2) + '" x2="' + f(x0 + W) + '" y2="' + f(cy2) + '"/>');
      for (i = 0; i <= p.bays; i++) o.push('<line x1="' + X(bx * i) + '" y1="' + f(cy2 - 5) + '" x2="' + X(bx * i) + '" y2="' + f(cy2 + 5) + '"/>');
      o.push('<text x="' + f(x0 + W / 2) + '" y="' + f(cy2 + 18) + '" text-anchor="middle" stroke="none">' + n2(r.W) + ' m</text>');
      if (bx * s > 46) for (i = 0; i < p.bays; i++) o.push('<text x="' + X(bx * (i + 0.5)) + '" y="' + f(cy2 - 5) + '" text-anchor="middle" stroke="none" font-size="9.5">' + n2(bx) + '</text>');
      var cx2 = x0 + W + 34;
      o.push('<line x1="' + f(cx2) + '" y1="' + f(y0) + '" x2="' + f(cx2) + '" y2="' + f(y0 + D) + '"/><line x1="' + f(cx2 - 5) + '" y1="' + f(y0) + '" x2="' + f(cx2 + 5) + '" y2="' + f(y0) + '"/><line x1="' + f(cx2 - 5) + '" y1="' + f(y0 + D) + '" x2="' + f(cx2 + 5) + '" y2="' + f(y0 + D) + '"/>');
      o.push('<text x="' + f(cx2 + 10) + '" y="' + f(y0 + D / 2) + '" stroke="none" transform="rotate(90 ' + f(cx2 + 10) + ' ' + f(y0 + D / 2) + ')" text-anchor="middle">' + n2(r.D) + ' m</text>');
      o.push('</g>');
    }
    if (lv.az) o.push(azoteaSvg(lv.az, r.energy && r.energy.layout, X, Y, s, 0.42));
    if ((li === 0 || lv.az) && on.arq) o.push('<text x="' + f(x0 + W / 2) + '" y="' + f(y0 + D + 72) + '" font-size="11" font-weight="700" letter-spacing="3" text-anchor="middle" fill="' + MUTED + '">— C A L L E —</text>');
    o.push(north(VW - 60, 62));
    o.push(scaleBar(s));
    o.push(legend(on));
    // Capa para tocar y arrastrar muros (solo en «Planos por nivel»)
    if (on.edit) {
      o.push('<g class="es-walls" data-s="' + f(s) + '" fill="none">');
      segs.forEach(function (e) {
        var rg = wallRange(lv, e), x1 = e.o === 'v' ? X(e.c) : X(e.lo), y1 = e.o === 'v' ? Y(e.lo) : Y(e.c), x2 = e.o === 'v' ? X(e.c) : X(e.hi), y2 = e.o === 'v' ? Y(e.hi) : Y(e.c);
        var nm = function (C) { return C.k === 'ext' ? C.n : (p.rooms && p.rooms[C.id] && p.rooms[C.id].n) || C.n; };
        o.push('<g data-wall="' + esc(e.a + '|' + e.b) + '" data-o="' + e.o + '" data-len="' + f(e.hi - e.lo) + '" data-min="' + f(rg.min) + '" data-max="' + f(rg.max) + '" data-na="' + esc(nm(e.A)) + '" data-nb="' + esc(nm(e.B)) + '"' + (e.off ? ' data-off="1"' : '') + '>' +
          (e.off ? '<line class="wl-off" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#9AA3B2" stroke-width="1.2" stroke-dasharray="5 4"/>' : '') +
          '<line class="wl-mark" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="transparent" stroke-width="7" stroke-linecap="round"/>' +
          '<line class="wl-hit" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="transparent" stroke-width="22" pointer-events="stroke"/></g>');
      });
      o.push('</g>');
    }
    return o.join('');
  }
  function legend(on) {
    var it = [];
    if (on.ele) it.push(['<circle r="5" fill="#fff" stroke="' + GOLD + '"/><path d="M-3.5 -3.5l7 7M3.5 -3.5l-7 7" stroke="' + GOLD + '"/>', 'Luminaria'], ['<path d="M-2 -5 a5 5 0 0 1 0 10z" fill="#fff" stroke="' + GOLD + '"/>', 'Contacto'], ['<rect x="-6" y="-4" width="12" height="8" fill="' + GOLD + '"/>', 'Tablero']);
    if (on.hid) it.push(['<line x1="-8" x2="8" stroke="' + WATER + '" stroke-width="2"/>', 'Agua fría'], ['<line x1="-8" x2="8" stroke="' + SEWER + '" stroke-width="2" stroke-dasharray="4 3"/>', 'Drenaje'], ['<rect x="-5" y="-5" width="10" height="10" fill="#fff" stroke="' + SEWER + '"/>', 'Registro']);
    if (!it.length) return '';
    return '<g font-size="10" fill="' + MUTED + '">' + it.map(function (x, i) { return '<g transform="translate(' + (VW - 140) + ' ' + (120 + i * 22) + ')">' + x[0] + '<text x="14" y="3.5">' + x[1] + '</text></g>'; }).join('') + '</g>';
  }
  // Equipamiento agregado en el espacio (tina, jacuzzi, chimenea, isla…): símbolo a escala con rótulo
  var FXDIM = { tina: [1.7, 0.8], jacuzzi: [2.0, 2.0], regadera: [1.2, 1.0], lavabo2: [1.5, 0.55], vestidor: [2.0, 0.6], escritorio: [1.3, 0.6], estar: [2.0, 0.9], chimenea: [1.5, 0.45], bar: [2.2, 0.6], cava: [1.6, 0.5], isla: [2.2, 1.0], desayunador: [1.2, 1.2] };
  function fixtures(o, c, x, y, w, h, s) {
    var slots = [[1, 1], [0, 1], [1, 0.5], [0, 0.5]];
    c.fx.forEach(function (k, i) {
      var dm = FXDIM[k] || [1, 1], fw = Math.min(dm[0] * s, w * 0.42), fh = Math.min(dm[1] * s, h * 0.38), sl = slots[i % 4];
      var fx0 = sl[0] ? x + w - fw - 5 : x + 5, fy0 = sl[1] === 1 ? y + h - fh - 5 : y + h / 2 - fh / 2;
      var g = '<g stroke="' + TECH + '" stroke-width="1.1">';
      if (k === 'tina') g += '<rect x="' + f(fx0) + '" y="' + f(fy0) + '" width="' + f(fw) + '" height="' + f(fh) + '" rx="' + f(Math.min(fw, fh) * 0.25) + '" fill="#EEF6FA"/><rect x="' + f(fx0 + 3) + '" y="' + f(fy0 + 3) + '" width="' + f(fw - 6) + '" height="' + f(fh - 6) + '" rx="' + f(Math.min(fw, fh) * 0.3) + '"/>';
      else if (k === 'jacuzzi') { var rr = Math.min(fw, fh) / 2; g += '<rect x="' + f(fx0) + '" y="' + f(fy0) + '" width="' + f(rr * 2) + '" height="' + f(rr * 2) + '" rx="3" fill="#EEF6FA"/><circle cx="' + f(fx0 + rr) + '" cy="' + f(fy0 + rr) + '" r="' + f(rr * 0.78) + '"/><circle cx="' + f(fx0 + rr) + '" cy="' + f(fy0 + rr) + '" r="' + f(rr * 0.15) + '"/>'; fw = rr * 2; fh = rr * 2; }
      else if (k === 'chimenea') g += '<rect x="' + f(fx0) + '" y="' + f(fy0) + '" width="' + f(fw) + '" height="' + f(fh) + '" fill="#F3E6D8"/><path d="M' + f(fx0 + fw * 0.3) + ' ' + f(fy0 + fh) + 'l' + f(fw * 0.2) + ' ' + f(-fh * 0.8) + 'l' + f(fw * 0.2) + ' ' + f(fh * 0.8) + '"/>';
      else if (k === 'isla' || k === 'bar') g += '<rect x="' + f(fx0) + '" y="' + f(fy0) + '" width="' + f(fw) + '" height="' + f(fh) + '" fill="#F1EFEA"/><circle cx="' + f(fx0 + fw * 0.25) + '" cy="' + f(fy0 + fh + 5) + '" r="3.5"/><circle cx="' + f(fx0 + fw * 0.75) + '" cy="' + f(fy0 + fh + 5) + '" r="3.5"/>';
      else if (k === 'desayunador') g += '<circle cx="' + f(fx0 + fw / 2) + '" cy="' + f(fy0 + fh / 2) + '" r="' + f(Math.min(fw, fh) * 0.35) + '" fill="#F1EFEA"/>';
      else g += '<rect x="' + f(fx0) + '" y="' + f(fy0) + '" width="' + f(fw) + '" height="' + f(fh) + '" fill="#F4F6FA" stroke-dasharray="' + (k === 'vestidor' || k === 'cava' ? '3 2' : '0') + '"/>';
      g += '</g>';
      if (fw > 22 && fh > 9) g += '<text x="' + f(fx0 + fw / 2) + '" y="' + f(fy0 + fh / 2 + 3) + '" font-size="7.5" font-weight="700" text-anchor="middle" fill="' + TECH + '" stroke="none">' + esc(PR.EQUIPO[k] ? PR.EQUIPO[k].n.split(' ')[0] : k) + '</text>';
      o.push(g);
    });
  }
  function furniture(cells, X, Y, s, p, r) {
    var evLeft = r && r.energy ? r.energy.chargers : 0;
    var o = ['<g fill="none" stroke="#7D8696" stroke-width="1">'];
    function all(c) { return c.sub ? c.sub : [c]; }
    cells.forEach(function (c0) {
      all(c0).forEach(function (c) {
        var x = X(c.x), y = Y(c.y), w = c.w * s, h = c.h * s, m = Math.min(w, h);
        if (w < 26 || h < 26) return;
        var use = c.use || PR.useOf(c.n, c.k);
        if (c.fx && c.fx.length) fixtures(o, c, x, y, w, h, s);
        if (use === 'estudio' && (c.k === 'rec' || c.k === 'soc')) { // escritorio y librero
          var dw2 = Math.min(w * 0.5, 1.4 * s); o.push('<rect x="' + f(x + w / 2 - dw2 / 2) + '" y="' + f(y + 5) + '" width="' + f(dw2) + '" height="' + f(Math.min(h * 0.2, 0.65 * s)) + '"/><circle cx="' + f(x + w / 2) + '" cy="' + f(y + 5 + Math.min(h * 0.2, 0.65 * s) + 0.35 * s) + '" r="' + f(0.25 * s) + '"/><rect x="' + f(x + 5) + '" y="' + f(y + h * 0.3) + '" width="' + f(Math.min(w * 0.12, 0.36 * s)) + '" height="' + f(h * 0.5) + '"/>');
        } else if (use === 'gimnasio' && (c.k === 'rec' || c.k === 'soc')) {
          for (var gm = 0; gm < 3; gm++) o.push('<rect x="' + f(x + w * (0.12 + gm * 0.28)) + '" y="' + f(y + h * 0.3) + '" width="' + f(w * 0.18) + '" height="' + f(h * 0.4) + '" rx="3" stroke-dasharray="3 2"/>');
        } else if ((use === 'tv' || use === 'juegos') && (c.k === 'rec' || c.k === 'soc')) {
          var sw0 = Math.min(w * 0.55, 2.4 * s); o.push('<path d="M' + f(x + w / 2 - sw0 / 2) + ' ' + f(y + h - 0.95 * s) + 'h' + f(sw0) + 'v' + f(0.8 * s) + 'h' + f(-sw0) + 'z"/><line x1="' + f(x + w / 2 - sw0 * 0.4) + '" y1="' + f(y + 6) + '" x2="' + f(x + w / 2 + sw0 * 0.4) + '" y2="' + f(y + 6) + '" stroke-width="3"/>');
        } else if (c.k === 'rec' && c.n.indexOf('Vestidor') < 0) { // cama
          var bw = Math.min(w * 0.55, (use === 'principal' || c.n === 'Rec. 1' ? 1.9 : use === 'bebe' ? 0.8 : 1.35) * s), bh = Math.min(h * 0.6, (use === 'bebe' ? 1.3 : 2.0) * s);
          var bxp = x + (w - bw) / 2, byp = y + 6;
          o.push('<rect x="' + f(bxp) + '" y="' + f(byp) + '" width="' + f(bw) + '" height="' + f(bh) + '" rx="2"/><line x1="' + f(bxp) + '" y1="' + f(byp + bh * 0.22) + '" x2="' + f(bxp + bw) + '" y2="' + f(byp + bh * 0.22) + '"/>');
        } else if (c.k === 'bano') {
          var r1 = Math.min(0.22 * s, m * 0.16);
          o.push('<ellipse cx="' + f(x + w - r1 - 6) + '" cy="' + f(y + r1 * 1.4 + 6) + '" rx="' + f(r1) + '" ry="' + f(r1 * 1.3) + '"/><rect x="' + f(x + 6) + '" y="' + f(y + 6) + '" width="' + f(Math.min(0.5 * s, w * 0.3)) + '" height="' + f(Math.min(0.4 * s, h * 0.25)) + '" rx="3"/>');
          if (c.n.indexOf('Medio') < 0 && c.n !== '½ B' && h > 50) o.push('<rect x="' + f(x + 6) + '" y="' + f(y + h - Math.min(0.9 * s, h * 0.4) - 6) + '" width="' + f(Math.min(0.9 * s, w * 0.45)) + '" height="' + f(Math.min(0.9 * s, h * 0.4)) + '"/><path d="M' + f(x + 6) + ' ' + f(y + h - 6) + 'l' + f(Math.min(0.9 * s, w * 0.45)) + ' ' + f(-Math.min(0.9 * s, h * 0.4)) + '"/>');
        } else if (c.pk) {
          parkingMarks(o, c, x, y, w, h, s);
        } else if (c.k === 'coch') {
          var cars = c.cars || 1, cw = 2.5 * s, ch = 5 * s, nfit = Math.max(1, Math.floor(w / cw)), rowsC = Math.max(1, Math.floor(h / (ch + (h > ch * 2 + 6 * s ? 0 : 0))));
          var cap = Math.min(cars, nfit * Math.min(rowsC, 2));
          for (var q = 0; q < cap; q++) { var ci = q % nfit, cr = Math.floor(q / nfit), cxp = x + ci * cw + cw * 0.12, cyp = cr === 0 ? y + h - ch + 0.3 * s : y + 0.3 * s; o.push('<rect x="' + f(cxp) + '" y="' + f(cyp) + '" width="' + f(cw * 0.76) + '" height="' + f(ch * 0.88) + '" rx="' + f(cw * 0.2) + '"/><line x1="' + f(cxp) + '" y1="' + f(cyp + ch * 0.3) + '" x2="' + f(cxp + cw * 0.76) + '" y2="' + f(cyp + ch * 0.3) + '"/>'); }
          c.drawnCars = cap;
          // cargadores para autos eléctricos en el muro del fondo de la cochera
          for (var ev = 0; ev < Math.min(evLeft, cap); ev++) { var ex = x + (ev % nfit) * cw + cw * 0.5, ey = y + 4; o.push('<g stroke="' + GOLD + '" stroke-width="1.3"><rect x="' + f(ex - 7) + '" y="' + f(ey) + '" width="14" height="9" fill="#FFF8E1"/><path d="M' + f(ex + 1) + ' ' + f(ey + 1.5) + 'l-3 3.5h3l-2 3" fill="none"/></g>'); }
          if (evLeft) o.push('<text x="' + f(x + w / 2) + '" y="' + f(y + 22) + '" font-size="8" font-weight="700" text-anchor="middle" fill="' + GOLD + '" stroke="none">CARGADOR EV</text>');
          evLeft = 0;
        } else if (c.k === 'circ' && c.n.indexOf('Escalera') === 0) {
          var stW = Math.min(w, 2.6 * s); o.push('<rect x="' + f(x + 4) + '" y="' + f(y + 4) + '" width="' + f(stW - 8) + '" height="' + f(h - 8) + '"/>');
          for (var st = 1; st < 14; st++) o.push('<line x1="' + f(x + 4) + '" y1="' + f(y + 4 + (h - 8) * st / 14) + '" x2="' + f(x + stW - 4) + '" y2="' + f(y + 4 + (h - 8) * st / 14) + '"/>');
          o.push('<path d="M' + f(x + stW / 2) + ' ' + f(y + h - 10) + 'V' + f(y + 14) + 'l-4 6m4 -6l4 6" stroke="' + INK + '"/>');
          if (c.n.indexOf('elevador') > -1 && w > stW + 1.8 * s) o.push('<rect x="' + f(x + stW + 6) + '" y="' + f(y + 6) + '" width="' + f(1.8 * s) + '" height="' + f(1.8 * s) + '"/><path d="M' + f(x + stW + 6) + ' ' + f(y + 6) + 'l' + f(1.8 * s) + ' ' + f(1.8 * s) + 'M' + f(x + stW + 6 + 1.8 * s) + ' ' + f(y + 6) + 'l' + f(-1.8 * s) + ' ' + f(1.8 * s) + '"/>');
        } else if (/Cocina/.test(c.n) || c.n === 'Estancia' || c.n === 'Estancia · comedor · cocina') {
          var kd = 0.6 * s; o.push('<path d="M' + f(x + 4) + ' ' + f(y + 4) + 'h' + f(Math.min(w * 0.6, 3.2 * s)) + 'v' + f(kd) + 'h' + f(-Math.min(w * 0.6, 3.2 * s) + kd) + 'v' + f(Math.min(h * 0.5, 2.2 * s)) + 'h' + f(-kd) + 'z"/>');
          o.push('<circle cx="' + f(x + 4 + kd * 1.6) + '" cy="' + f(y + 4 + kd / 2) + '" r="' + f(kd * 0.3) + '"/><circle cx="' + f(x + 4 + kd * 2.5) + '" cy="' + f(y + 4 + kd / 2) + '" r="' + f(kd * 0.3) + '"/>');
        } else if (/Comedor|Sala · comedor/.test(c.n)) {
          var tw = Math.min(w * 0.4, 1.8 * s), th = Math.min(h * 0.3, 1.0 * s); o.push('<rect x="' + f(x + w / 2 - tw / 2) + '" y="' + f(y + h * 0.62 - th / 2) + '" width="' + f(tw) + '" height="' + f(th) + '" rx="2"/>');
        } else if (/^Sala$|Estancia familiar/.test(c.n)) {
          var sw = Math.min(w * 0.55, 2.4 * s); o.push('<path d="M' + f(x + w / 2 - sw / 2) + ' ' + f(y + h - 0.95 * s) + 'h' + f(sw) + 'v' + f(0.8 * s) + 'h' + f(-sw) + 'z"/><rect x="' + f(x + w / 2 - sw * 0.3) + '" y="' + f(y + h - 2.1 * s) + '" width="' + f(sw * 0.6) + '" height="' + f(0.6 * s) + '" rx="2"/>');
        } else if (c.k === 'alm' && !(p && p.type && p.type !== 'bodega')) {
          for (var rk = 0; rk * 3 * s < w - 2 * s; rk++) o.push('<rect x="' + f(x + s + rk * 3 * s) + '" y="' + f(y + 0.12 * h) + '" width="' + f(1.1 * s) + '" height="' + f(h * 0.76) + '" stroke-dasharray="3 2"/>');
        } else if (c.k === 'serv' && /Andenes/.test(c.n)) {
          var dk = c.docks || 1; for (var d = 0; d < dk; d++) { var dw = w / dk; o.push('<rect x="' + f(x + d * dw + dw * 0.15) + '" y="' + f(y + 3) + '" width="' + f(dw * 0.7) + '" height="' + f(Math.min(h * 0.35, 1.2 * s)) + '" fill="#E9EDF2"/>'); }
        } else if (c.k === 'ext') {
          for (var t = 0; t < 3; t++) o.push('<circle cx="' + f(x + w * (0.25 + t * 0.25)) + '" cy="' + f(y + h * (t % 2 ? 0.35 : 0.65)) + '" r="' + f(Math.min(m * 0.12, 0.9 * s)) + '" stroke="#7FA685"/>');
        }
      });
    });
    o.push('</g>');
    return o.join('');
  }

  // Estacionamiento: rayas de cajones con su número, cajón PCD con franja de transferencia, flechas de circulación y de entrada
  function parkingMarks(o, c, x, y, w, h, s) {
    function arrow(x1, y1, x2, y2, col) {
      var a = Math.atan2(y2 - y1, x2 - x1), L = 7;
      o.push('<g stroke="' + (col || INK) + '" stroke-width="1.4"><line x1="' + f(x1) + '" y1="' + f(y1) + '" x2="' + f(x2) + '" y2="' + f(y2) + '"/><path d="M' + f(x2 - L * Math.cos(a - 0.45)) + ' ' + f(y2 - L * Math.sin(a - 0.45)) + 'L' + f(x2) + ' ' + f(y2) + 'L' + f(x2 - L * Math.cos(a + 0.45)) + ' ' + f(y2 - L * Math.sin(a + 0.45)) + '"/></g>');
    }
    if (c.pk === 'cajones') {
      var ax = c.axis === 'x', depth = (ax ? c.h : c.w) * s;
      c.slots.forEach(function (q) {
        var a0 = q.a0 * s, a1 = q.a1 * s, sx = ax ? x + a0 : x, sy = ax ? y : y + a0, sw = ax ? a1 - a0 : w, sh = ax ? h : a1 - a0;
        o.push('<rect x="' + f(sx) + '" y="' + f(sy) + '" width="' + f(sw) + '" height="' + f(sh) + '" stroke="#4A5466" stroke-width="1.1"/>');
        if (q.pcd) { // franja de transferencia de 1.30 m achurada y símbolo de accesibilidad
          var fw = 1.3 * s, fx0 = ax ? sx + sw - fw : sx, fy0 = ax ? sy : sy + sh - fw;
          o.push('<g stroke="' + TECH + '" stroke-width=".8">');
          for (var t = fw; t <= (ax ? sh : sw); t += 6) o.push(ax ? '<line x1="' + f(fx0) + '" y1="' + f(sy + t) + '" x2="' + f(fx0 + fw) + '" y2="' + f(sy + t - fw) + '"/>' : '<line x1="' + f(sx + t) + '" y1="' + f(fy0) + '" x2="' + f(sx + t - fw) + '" y2="' + f(fy0 + fw) + '"/>');
          o.push('</g>');
          var ccx = ax ? sx + (sw - fw) / 2 : sx + sw / 2, ccy = ax ? sy + sh / 2 : sy + (sh - fw) / 2;
          o.push('<rect x="' + f(ccx - 11) + '" y="' + f(ccy - 11) + '" width="22" height="22" rx="3" fill="' + TECH + '" stroke="none"/><circle cx="' + f(ccx) + '" cy="' + f(ccy - 5) + '" r="2.2" fill="#fff" stroke="none"/><path d="M' + f(ccx) + ' ' + f(ccy - 2) + 'v5h5l2 5M' + f(ccx - 2) + ' ' + f(ccy) + 'a5.5 5.5 0 1 0 7 6.5" stroke="#fff" stroke-width="1.5" fill="none"/>');
          return;
        }
        // auto en planta (punteado), con el frente hacia el muro y la cajuela al pasillo
        var cl = Math.min(depth * 0.86, 4.4 * s), cw = Math.min((a1 - a0) * 0.72, 1.8 * s), inset = depth * 0.06;
        var toward = c.face === 'E' || c.face === 'S' ? 1 : -1; // lado del pasillo
        var bx = ax ? sx + (sw - cw) / 2 : (toward > 0 ? x + inset : x + w - inset - cl), by = ax ? (toward > 0 ? y + inset : y + h - inset - cl) : sy + (sh - cw) / 2;
        o.push('<rect x="' + f(bx) + '" y="' + f(by) + '" width="' + f(ax ? cw : cl) + '" height="' + f(ax ? cl : cw) + '" rx="' + f(Math.min(cw, cl) * 0.22) + '" stroke-dasharray="3 2" opacity=".75"/>');
        var tx = ax ? sx + sw / 2 : (toward > 0 ? x + w - 12 : x + 12), ty = ax ? (toward > 0 ? y + h - 8 : y + 14) : sy + sh / 2 + 3.5;
        o.push('<text x="' + f(tx) + '" y="' + f(ty) + '" font-size="8.5" font-weight="700" text-anchor="middle" fill="' + TECH + '" stroke="none">' + q.no + '</text>');
      });
    } else if (c.pk === 'pasillo') {
      var hz = c.dir === 'x', cxm = x + w / 2, cym = y + h / 2;
      o.push('<line x1="' + f(hz ? x + 10 : cxm) + '" y1="' + f(hz ? cym : y + 10) + '" x2="' + f(hz ? x + w - 10 : cxm) + '" y2="' + f(hz ? cym : y + h - 10) + '" stroke="' + GOLD + '" stroke-dasharray="10 6" stroke-width="1.2"/>');
      var L = hz ? w : h, step = Math.max(80, L / 4);
      for (var k = step / 2; k < L - 20; k += step) {
        if (hz) { arrow(x + k - 14, cym - 0.9 * s, x + k + 14, cym - 0.9 * s, GOLD); arrow(x + k + 14, cym + 0.9 * s, x + k - 14, cym + 0.9 * s, GOLD); }
        else if (!c.uno && c.w > 3.9) { arrow(cxm - 0.9 * s, y + k + 14, cxm - 0.9 * s, y + k - 14, GOLD); arrow(cxm + 0.9 * s, y + k - 14, cxm + 0.9 * s, y + k + 14, GOLD); }
        else arrow(cxm, y + k + 14, cxm, y + k - 14, GOLD);
      }
    } else if (c.pk === 'entrada') {
      var em = x + w / 2;
      if (c.uno) arrow(em, y + h - 4, em, y + 6, GOLD);
      else { arrow(em - 0.9 * s, y + h - 4, em - 0.9 * s, y + 6, GOLD); arrow(em + 0.9 * s, y + 6, em + 0.9 * s, y + h - 4, GOLD); }
    }
  }
  // Puertas y ventanas de una distribución leída del croquis
  function skOpenings(lv, X, Y, s, li, r) {
    var o = [], cells = lv.cells, segs = wallSegments(lv), doors = lv.doors.slice();
    if (!doors.length) { // sin puertas leídas: cada espacio abre hacia la circulación o el área social con la que más colinda
      var done = {};
      cells.forEach(function (A) {
        if (A.k === 'ext' || A.k === 'soc' || A.k === 'circ') return;
        var best = null, bl = 0;
        segs.forEach(function (e) {
          if (e.off || (e.A !== A && e.B !== A)) return;
          var B = e.A === A ? e.B : e.A, len = e.hi - e.lo; if (B.k === 'ext' || len < 0.95) return;
          var sc = len + (B.k === 'circ' ? 6 : B.k === 'soc' ? 3 : 0) - (B.k === 'bano' ? 8 : 0) - (B.k === 'rec' && A.k !== 'bano' ? 4 : 0);
          if (sc > bl) { bl = sc; best = e; }
        });
        if (!best) return; var key = best.a + '|' + best.b; if (done[key]) return; done[key] = 1;
        var dw0 = Math.min(0.9, best.hi - best.lo - 0.2), mid = (best.lo + best.hi) / 2 - dw0 / 2;
        doors.push(best.o === 'v' ? { x: best.c, y: mid, o: 'v', w: dw0 } : { x: mid, y: best.c, o: 'h', w: dw0 });
      });
    }
    var main = doors.filter(function (d) { return d.main; })[0];
    doors.forEach(function (d) {
      var L = d.w * s, xx = X(d.x), yy = Y(d.y), dir = (d.o === 'h' ? d.y : d.x) > (d.o === 'h' ? r.D : r.W) - 0.3 ? -1 : 1;
      if (lv.az) { var px = d.o === 'h' ? d.x + d.w / 2 : d.x + 0.2, py = d.o === 'h' ? d.y + 0.2 : d.y + d.w / 2; dir = lv.az.cuartos.some(function (c) { return px > c.x && px < c.x + c.w && py > c.y && py < c.y + c.h; }) ? -1 : 1; } // en la azotea abren hacia afuera: no estorban al equipo ni a la escalera
      if (d.o === 'h') o.push('<rect x="' + xx + '" y="' + f(yy - 3) + '" width="' + f(L) + '" height="6" fill="#fff"/><path d="M' + xx + ' ' + yy + ' v' + f(dir * L) + ' A' + f(L) + ' ' + f(L) + ' 0 0 ' + (dir > 0 ? 0 : 1) + ' ' + f(+xx + L) + ' ' + yy + '" fill="none" stroke="' + MUTED + '" stroke-width="1"/>');
      else o.push('<rect x="' + f(xx - 3) + '" y="' + yy + '" width="6" height="' + f(L) + '" fill="#fff"/><path d="M' + xx + ' ' + yy + ' h' + f(dir * L) + ' A' + f(L) + ' ' + f(L) + ' 0 0 ' + (dir > 0 ? 1 : 0) + ' ' + xx + ' ' + f(+yy + L) + '" fill="none" stroke="' + MUTED + '" stroke-width="1"/>');
    });
    // ventanas en los muros exteriores de los espacios habitables y baños
    o.push('<g stroke="' + TECH + '" stroke-width="1.4">');
    function ventana(or, c, a, L) { // or: 'h' | 'v' · c: posición del muro · a: inicio (m) · L: largo en unidades de la lámina
      if (or === 'h') { var wx = X(a), ey = Y(c); o.push('<rect x="' + wx + '" y="' + f(ey - 3) + '" width="' + f(L) + '" height="6" fill="#fff" stroke="none"/><line x1="' + wx + '" y1="' + f(ey - 2) + '" x2="' + f(+wx + L) + '" y2="' + f(ey - 2) + '"/><line x1="' + wx + '" y1="' + f(ey + 2) + '" x2="' + f(+wx + L) + '" y2="' + f(ey + 2) + '"/>'); }
      else { var ex = X(c), wy = Y(a); o.push('<rect x="' + f(ex - 3) + '" y="' + wy + '" width="6" height="' + f(L) + '" fill="#fff" stroke="none"/><line x1="' + f(ex - 2) + '" y1="' + wy + '" x2="' + f(ex - 2) + '" y2="' + f(+wy + L) + '"/><line x1="' + f(ex + 2) + '" y1="' + wy + '" x2="' + f(ex + 2) + '" y2="' + f(+wy + L) + '"/>'); }
    }
    if (lv.wins) lv.wins.forEach(function (w) { ventana(w.o, w.o === 'h' ? w.y : w.x, w.o === 'h' ? w.x : w.y, w.w * s); });
    else cells.forEach(function (c) {
      var hab = /soc|rec|ofi|depto|com/.test(c.k) || (c.k === 'serv' && /Cocina/.test(c.n)), small = c.k === 'bano';
      if (!hab && !small) return;
      var k = small ? 0.3 : 0.6, ed = [];
      if (c.y <= 0.02) ed.push(['h', 0, c.x, c.w]); if (c.y + c.h >= r.D - 0.02) ed.push(['h', r.D, c.x, c.w]);
      if (c.x <= 0.02) ed.push(['v', 0, c.y, c.h]); if (c.x + c.w >= r.W - 0.02) ed.push(['v', r.W, c.y, c.h]);
      ed.forEach(function (q) {
        var a = q[2] + q[3] * (1 - k) / 2, L = q[3] * k * s;
        if (main && q[0] === main.o && Math.abs(q[1] - (main.o === 'h' ? main.y : main.x)) < 0.05) return;
        ventana(q[0], q[1], a, L);
      });
    });
    o.push('</g>');
    if (li === 0) { // acceso principal
      var ax, ay = Y(r.D), dw = Math.min(0.9 * s, 30);
      if (main && main.o === 'h') ax = X(main.x + main.w / 2);
      else { var acc = cells.filter(function (c) { return c.y + c.h >= r.D - 0.02 && (c.k === 'soc' || c.k === 'circ'); }).sort(function (a, b) { return (b.k === 'circ') - (a.k === 'circ') || b.m2 - a.m2; })[0] || cells[0]; ax = X(acc.x + acc.w / 2); }
      if (!main) o.push('<rect x="' + f(ax - dw * 0.7) + '" y="' + f(ay - 4) + '" width="' + f(dw * 1.4) + '" height="8" fill="#fff"/>');
      o.push('<path d="M' + ax + ' ' + f(ay + 26) + 'v-16" stroke="' + GOLD + '" stroke-width="2"/><path d="M' + f(ax - 5) + ' ' + f(ay + 14) + 'l5 -6l5 6" fill="none" stroke="' + GOLD + '" stroke-width="2"/><text x="' + ax + '" y="' + f(ay + 38) + '" font-size="10" font-weight="700" text-anchor="middle" fill="' + GOLD + '">' + (lv.parking ? 'ACCESO PEATONAL' : 'ACCESO') + '</text>');
    }
    return o.join('');
  }
  function openings(lv, X, Y, s, li, r, p) {
    if (lv.sk) return skOpenings(lv, X, Y, s, li, r);
    var offs = wallSegments(lv).filter(function (e) { return e.off; });
    var o = [], dw = Math.min(0.9 * s, 30);
    lv.cells.forEach(function (c) {
      if (c.k === 'ext') return;
      // puerta hacia la franja central (o hacia arriba si es interior de franja)
      var towardMid = c.band === 'front' ? c.y : c.y + c.h, dy = Y(towardMid);
      if (c.w * s < dw * 1.6) return;
      var dx = X(c.x + c.w / 2) - dw / 2, dir = c.band === 'front' ? 1 : -1;
      if (c.k === 'coch' || c.k === 'alm' || (c.k === 'com' && li === 0)) return;
      var mx = c.x + c.w / 2;
      if (offs.some(function (e) { return e.o === 'h' && Math.abs(e.c - towardMid) < WEPS && mx > e.lo && mx < e.hi; })) return;
      o.push('<rect x="' + f(dx) + '" y="' + f(dy - 3) + '" width="' + f(dw) + '" height="6" fill="#fff"/>');
      o.push('<path d="M' + f(dx) + ' ' + f(dy) + ' v' + f(dir * dw) + ' A' + f(dw) + ' ' + f(dw) + ' 0 0 ' + (dir > 0 ? 0 : 1) + ' ' + f(dx + dw) + ' ' + f(dy) + '" fill="none" stroke="' + MUTED + '" stroke-width="1"/>');
    });
    // ventanas en fachada y fondo para espacios habitables
    o.push('<g stroke="' + TECH + '" stroke-width="1.4">');
    lv.cells.forEach(function (c) {
      var hab = /soc|rec|ofi|depto|com/.test(c.k) || (c.k === 'serv' && /Cocina/.test(c.n));
      if (!hab) return;
      var edges = [];
      if (c.y + c.h >= r.D - 0.01) edges.push(Y(r.D)); if (c.y <= 0.01) edges.push(Y(0));
      edges.forEach(function (ey) {
        var wx = X(c.x + c.w * 0.2), ww = c.w * s * 0.6;
        o.push('<rect x="' + f(wx) + '" y="' + f(ey - 3) + '" width="' + f(ww) + '" height="6" fill="#fff" stroke="none"/><line x1="' + f(wx) + '" y1="' + f(ey - 2) + '" x2="' + f(wx + ww) + '" y2="' + f(ey - 2) + '"/><line x1="' + f(wx) + '" y1="' + f(ey + 2) + '" x2="' + f(wx + ww) + '" y2="' + f(ey + 2) + '"/>');
      });
    });
    o.push('</g>');
    if (li === 0) { // acceso principal
      var acc = lv.cells.filter(function (c) { return c.band === 'front' && c.k !== 'coch' && c.k !== 'ext'; })[0] || lv.cells[0];
      var ax = X(acc.x + acc.w / 2) - dw * 0.7, ay = Y(r.D);
      o.push('<rect x="' + f(ax) + '" y="' + f(ay - 4) + '" width="' + f(dw * 1.4) + '" height="8" fill="#fff"/><path d="M' + f(ax + dw * 0.7) + ' ' + f(ay + 26) + 'v-16" stroke="' + GOLD + '" stroke-width="2"/><path d="M' + f(ax + dw * 0.7 - 5) + ' ' + f(ay + 14) + 'l5 -6l5 6" fill="none" stroke="' + GOLD + '" stroke-width="2"/>' + (lv.parking ? '<text x="' + f(ax + dw * 0.7 + 10) + '" y="' + f(ay + 24) + '" font-size="9.5" font-weight="700" fill="' + GOLD + '">ACCESO PEATONAL</text>' : '<text x="' + f(ax + dw * 0.7) + '" y="' + f(ay + 38) + '" font-size="10" font-weight="700" text-anchor="middle" fill="' + GOLD + '">ACCESO</text>'));
      // del estacionamiento al vestíbulo: puerta en el muro que comparten
      if (lv.parking) lv.cells.filter(function (c) { return c.id === 'vestibulo'; }).forEach(function (v) {
        var nb = lv.cells.filter(function (c) { return c.k === 'coch' && c.y < v.y + v.h - 0.5 && c.y + c.h > v.y + 0.5 && (Math.abs(c.x - (v.x + v.w)) < 0.03 || Math.abs(c.x + c.w - v.x) < 0.03); })[0];
        if (!nb) return; var right = Math.abs(nb.x - (v.x + v.w)) < 0.03, ex = X(right ? v.x + v.w : v.x), ey = Y(Math.max(v.y, nb.y) + 0.3), dir2 = right ? -1 : 1;
        o.push('<rect x="' + f(ex - 3) + '" y="' + f(ey) + '" width="6" height="' + f(dw) + '" fill="#fff"/><path d="M' + f(ex) + ' ' + f(ey) + ' h' + f(dir2 * dw) + ' A' + f(dw) + ' ' + f(dw) + ' 0 0 ' + (dir2 > 0 ? 1 : 0) + ' ' + f(ex) + ' ' + f(ey + dw) + '" fill="none" stroke="' + MUTED + '" stroke-width="1"/>');
      });
      var coch = lv.cells.filter(function (c) { return c.pk === 'entrada'; })[0] || lv.cells.filter(function (c) { return c.k === 'coch' && !c.pk; })[0];
      if (coch && coch.pk) { var vx0 = X(coch.x + 0.3), vw = coch.w * s - 0.6 * s; o.push('<rect x="' + f(vx0) + '" y="' + f(ay - 4) + '" width="' + f(vw) + '" height="8" fill="#fff"/><line x1="' + f(vx0) + '" y1="' + f(ay) + '" x2="' + f(vx0 + vw) + '" y2="' + f(ay) + '" stroke="' + MUTED + '" stroke-dasharray="6 3"/><path d="M' + f(vx0 + vw / 2 - 5) + ' ' + f(ay + 10) + 'l5 -6l5 6M' + f(vx0 + vw / 2) + ' ' + f(ay + 4) + 'v14" fill="none" stroke="' + GOLD + '" stroke-width="2"/><text x="' + f(vx0 + vw / 2 + 10) + '" y="' + f(ay + 18) + '" font-size="9.5" font-weight="700" fill="' + GOLD + '">' + (coch.uno ? 'ENTRADA VEHICULAR' : 'ENTRADA / SALIDA VEHICULAR') + '</text>'); }
      else if (coch) { var gx = X(coch.x + coch.w * 0.1), gw = coch.w * s * 0.8; o.push('<rect x="' + f(gx) + '" y="' + f(ay - 4) + '" width="' + f(gw) + '" height="8" fill="#fff"/><line x1="' + f(gx) + '" y1="' + f(ay) + '" x2="' + f(gx + gw) + '" y2="' + f(ay) + '" stroke="' + MUTED + '" stroke-dasharray="6 3"/>'); }
    }
    return o.join('');
  }
  function electric(lv, X, Y, s, li, x0, y0, D) {
    var o = [], tb = { x: x0 + 16, y: y0 + lv.yMid * s + 14 };
    var pts = [];
    lv.cells.forEach(function (c) { (c.sub || [c]).forEach(function (u) { if (u.w * s > 30 && u.h * s > 30 && u.k !== 'ext') pts.push(u); }); });
    o.push('<g stroke="' + GOLD + '" fill="none" stroke-width="1.1" opacity=".75">');
    pts.forEach(function (c) { var cx = X(c.x + c.w / 2), cy = Y(c.y + c.h * 0.3); o.push('<path d="M' + cx + ' ' + cy + ' Q' + f((cx + tb.x) / 2) + ' ' + f(Math.min(cy, tb.y) - 30) + ' ' + f(tb.x) + ' ' + f(tb.y) + '" stroke-dasharray="5 3"/>'); });
    o.push('</g><g stroke="' + GOLD + '" stroke-width="1.3" fill="#fff">');
    pts.forEach(function (c) {
      var cx = X(c.x + c.w / 2), cy = Y(c.y + c.h * 0.3);
      o.push('<circle cx="' + cx + '" cy="' + cy + '" r="6"/><path d="M' + f(cx - 4.2) + ' ' + f(cy - 4.2) + 'l8.4 8.4M' + f(cx + 4.2) + ' ' + f(cy - 4.2) + 'l-8.4 8.4"/>');
      [[X(c.x) + 6, Y(c.y + c.h * 0.72), 1], [X(c.x + c.w) - 6, Y(c.y + c.h * 0.72), 0]].forEach(function (pt) { o.push('<path d="M' + f(pt[0]) + ' ' + f(pt[1] - 5) + ' a5 5 0 0 ' + pt[2] + ' 0 10z"/>'); });
    });
    o.push('</g><rect x="' + f(tb.x - 9) + '" y="' + f(tb.y - 7) + '" width="18" height="14" fill="' + GOLD + '"/><text x="' + f(tb.x + 14) + '" y="' + f(tb.y + 4) + '" font-size="10" font-weight="700" fill="' + GOLD + '">TAB-' + (li === 0 ? 'PB' : 'N' + li) + '</text>');
    return o.join('');
  }
  function hydraulic(lv, X, Y, s, x0, y0, W, D) {
    var o = [], wet = [];
    lv.cells.forEach(function (c) { (c.sub || [c]).forEach(function (u) { if (u.k === 'bano' || /Cocina|Lav|Patio de servicio|Estancia|Sanitarios|Cuarto de máquinas/.test(u.n) || (u.fx || []).some(function (x) { return PR.EQUIPO[x] && PR.EQUIPO[x].wet; })) wet.push(u); }); });
    var tx = x0 + 12, ty = y0 + D + 30, mid = y0 + lv.yMid * s, reg = { x: x0 + W - 18, y: y0 + D + 22 };
    o.push('<g fill="none" stroke-width="1.8">');
    wet.forEach(function (c, k) {
      var cx = X(c.x + c.w * 0.3), cy = Y(c.y + c.h * 0.4), off = (k % 4) * 3;
      o.push('<path d="M' + f(tx) + ' ' + f(ty) + ' V' + f(mid + off) + ' H' + cx + ' V' + cy + '" stroke="' + WATER + '"/>');
      var sx = X(c.x + c.w * 0.7), sy = Y(c.y + c.h * 0.6);
      o.push('<path d="M' + sx + ' ' + sy + ' V' + f(mid - 6 - off) + ' H' + f(reg.x) + ' V' + f(reg.y) + '" stroke="' + SEWER + '" stroke-dasharray="6 4"/>');
    });
    o.push('</g><g fill="#fff" stroke-width="1.4">');
    wet.forEach(function (c) { o.push('<circle cx="' + X(c.x + c.w * 0.3) + '" cy="' + Y(c.y + c.h * 0.4) + '" r="4" stroke="' + WATER + '"/>'); });
    o.push('<rect x="' + f(reg.x - 7) + '" y="' + f(reg.y - 7) + '" width="14" height="14" stroke="' + SEWER + '"/></g>');
    o.push('<g font-size="9.5" font-weight="700"><text x="' + f(tx + 6) + '" y="' + f(ty + 4) + '" fill="' + WATER + '">TOMA Ø 19 mm</text><text x="' + f(reg.x - 10) + '" y="' + f(reg.y + 20) + '" text-anchor="end" fill="' + SEWER + '">REGISTRO · A COLECTOR</text></g>');
    return o.join('');
  }

  /* ---------- Conjunto ---------- */
  function siteSheet(ctx) {
    var p = ctx.p, r = ctx.r, o = [];
    // Terreno medido en la ficha (sin planos): linderos reales, forma irregular y restricciones del reglamento
    var TR = PR.terreno && !hasSketch(p) ? PR.terreno(p) : null;
    var Bw = TR ? Math.max(TR.fr, TR.back) : p.front, Dm = TR ? Math.max(TR.izq, TR.der) : p.depth, Dn = TR ? Math.min(TR.izq, TR.der) : p.depth;
    var areaW = VW - 260, areaH = VH - TB - 150, s = Math.min(areaW / Bw, areaH / Dm);
    var LW = Bw * s, LD = Dm * s, x0 = 130 + (areaW - LW) / 2, y0 = 60 + (areaH - LD) / 2;
    var yard = PR.siteYard(p, r);
    var sideM = TR ? Math.max(TR.rl, (Math.min(TR.fr, TR.back) - r.W) / 2) : (p.front - r.W) / 2, rear = yard ? yard.rear : TR ? Dm - Dn + Math.max(Dn * 0.03, TR.rb) : p.depth * 0.03, setback = Dm - r.D - rear;
    var bx = x0 + sideM * s, by = y0 + rear * s;
    if (TR && TR.irr) o.push('<polygon points="' + [[0, Dm], [TR.fr, Dm], [TR.back, Dm - TR.der], [0, Dm - TR.izq]].map(function (q) { return f(x0 + q[0] * s) + ',' + f(y0 + q[1] * s); }).join(' ') + '" fill="#F1F7F1" stroke="' + INK + '" stroke-width="1.5" stroke-dasharray="14 4 3 4"/>');
    else o.push('<rect x="' + f(x0) + '" y="' + f(y0) + '" width="' + f(TR ? TR.fr * s : LW) + '" height="' + f(LD) + '" fill="#F1F7F1" stroke="' + INK + '" stroke-width="1.5" stroke-dasharray="14 4 3 4"/>');
    if (TR && (TR.rf || TR.rb || TR.rl)) o.push('<rect x="' + f(x0 + TR.rl * s) + '" y="' + f(y0 + (Dm - Dn + TR.rb) * s) + '" width="' + f((Math.min(TR.fr, TR.back) - 2 * TR.rl) * s) + '" height="' + f((Dn - TR.rf - TR.rb) * s) + '" fill="none" stroke="' + GOLD + '" stroke-width="1" stroke-dasharray="6 4"/><text x="' + f(x0 + TR.rl * s + 4) + '" y="' + f(y0 + (Dm - Dn + TR.rb) * s + 12) + '" font-size="9.5" fill="' + GOLD + '">Área permitida por restricciones</text>');
    o.push('<rect x="' + f(bx) + '" y="' + f(by) + '" width="' + f(r.W * s) + '" height="' + f(r.D * s) + '" fill="#E9EDF2" stroke="' + INK + '" stroke-width="3"/>');
    o.push('<g stroke="' + INK + '" stroke-width=".5" opacity=".35">');
    for (var h = -r.D * s; h < r.W * s; h += 10) o.push('<line x1="' + f(Math.max(bx, bx + h)) + '" y1="' + f(by + (h < 0 ? -h : 0)) + '" x2="' + f(Math.min(bx + r.W * s, bx + h + r.D * s)) + '" y2="' + f(by + Math.min(r.D * s, r.W * s - h)) + '"/>');
    o.push('</g>');
    var azC = ctx.az && ctx.az.az; if (azC) o.push(azCuartosSvg(azC, function (m) { return f(bx + m * s); }, function (m) { return f(by + m * s); }, s, false), azC.pergolas.map(function (g) { return '<rect x="' + f(bx + g.x * s) + '" y="' + f(by + g.y * s) + '" width="' + f(g.w * s) + '" height="' + f(g.h * s) + '" fill="none" stroke="' + GOLD + '" stroke-width="1.6"/>'; }).join(''));
    if (r.energy && r.energy.layout) o.push(pvSvg(r.energy.layout, function (m) { return f(bx + m * s); }, function (m) { return f(by + m * s); }, s, 0.55));
    o.push('<text x="' + f(bx + r.W * s / 2) + '" y="' + f(by + r.D * s / 2) + '" text-anchor="middle" font-size="14" font-weight="800" fill="' + INK + '">' + esc(PR.tipoNombre(p).toUpperCase()) + '</text>');
    o.push('<text x="' + f(bx + r.W * s / 2) + '" y="' + f(by + r.D * s / 2 + 18) + '" text-anchor="middle" font-size="11" fill="' + MUTED + '">' + p.floors + (p.floors === 1 ? ' nivel' : ' niveles') + ' · desplante ' + n1(r.footprint) + ' m²</text>');
    if (yard) o.push(gardenSvg(yard, function (m) { return f(x0 + m * s); }, function (m) { return f(by - m * s); }, s));
    // estacionamiento en el remetimiento frontal
    var fit = r.parkSurface || 0, extra = p.type === 'casa' ? 0 : Math.min(p.parking, fit);
    if (extra) {
      var cw = 2.5 * s, ch = 5 * s, sy = by + r.D * s + 0.4 * s;
      for (var i = 0; i < extra; i++) o.push('<rect x="' + f(x0 + 0.5 * s + i * cw) + '" y="' + f(sy) + '" width="' + f(cw) + '" height="' + f(ch) + '" fill="#fff" stroke="' + TECH + '"/><text x="' + f(x0 + 0.5 * s + i * cw + cw / 2) + '" y="' + f(sy + ch / 2 + 4) + '" font-size="9" text-anchor="middle" fill="' + TECH + '">' + (i + 1) + '</text>');
    }
    o.push('<g stroke="' + GOLD + '" fill="' + GOLD + '" font-size="11.5" font-weight="600">');
    o.push('<line x1="' + f(x0) + '" y1="' + f(y0 + LD + 28) + '" x2="' + f(x0 + LW) + '" y2="' + f(y0 + LD + 28) + '"/><text x="' + f(x0 + LW / 2) + '" y="' + f(y0 + LD + 44) + '" text-anchor="middle" stroke="none">Frente ' + n2(p.front) + ' m</text>');
    if (TR && TR.irr) o.push('<text x="' + f(x0 + TR.back * s / 2) + '" y="' + f(y0 + (Dm - Math.max(TR.izq, TR.der)) * s - 8) + '" text-anchor="middle" stroke="none">Posterior ' + n2(TR.back) + ' m</text><text x="' + f(x0 + (TR.fr + TR.back) / 2 * s + 10) + '" y="' + f(y0 + (Dm - TR.der / 2) * s) + '" stroke="none" font-size="10.5">Der. ' + n2(TR.der) + ' m</text>');
    o.push('<line x1="' + f(x0 - 26) + '" y1="' + f(y0 + (TR ? (Dm - TR.izq) * s : 0)) + '" x2="' + f(x0 - 26) + '" y2="' + f(y0 + LD) + '"/><text x="' + f(x0 - 34) + '" y="' + f(y0 + LD / 2) + '" text-anchor="middle" stroke="none" transform="rotate(-90 ' + f(x0 - 34) + ' ' + f(y0 + LD / 2) + ')">' + (TR && TR.irr ? 'Izq. ' : 'Fondo ') + n2(p.depth) + ' m</text>');
    o.push('<line x1="' + f(x0 + LW + 22) + '" y1="' + f(by + r.D * s) + '" x2="' + f(x0 + LW + 22) + '" y2="' + f(y0 + LD) + '"/><text x="' + f(x0 + LW + 30) + '" y="' + f(by + r.D * s + setback * s / 2 + 4) + '" stroke="none" font-size="10">Restricción ' + n2(setback) + ' m</text>');
    o.push('</g>');
    o.push('<rect x="' + f(x0 - 60) + '" y="' + f(y0 + LD + 56) + '" width="' + f(LW + 120) + '" height="34" fill="#E9EDF2"/><text x="' + f(x0 + LW / 2) + '" y="' + f(y0 + LD + 78) + '" text-anchor="middle" font-size="11" font-weight="700" letter-spacing="3" fill="' + MUTED + '">CALLE</text>');
    // cuadro de áreas
    if (yard) o.push('<line x1="' + f(x0 + LW + 22) + '" y1="' + f(y0) + '" x2="' + f(x0 + LW + 22) + '" y2="' + f(by) + '" stroke="' + GOLD + '"/><text x="' + f(x0 + LW + 30) + '" y="' + f(y0 + rear * s / 2 + 4) + '" font-size="10" font-weight="600" fill="' + GOLD + '">Jardín ' + n2(rear) + ' m</text>');
    var lot = TR ? TR.area : p.front * p.depth, rows = [['Terreno', n1(lot) + ' m²' + (TR && TR.sup ? ' (escr. ' + n1(TR.sup) + ')' : '')], ['Desplante', n1(r.footprint) + ' m²'], ['COS', Math.round(r.footprint / lot * 100) + ' %'], ['Construcción', n1(r.area) + ' m²'], ['CUS', n2(r.area / lot)], ['Área libre', n1(lot - r.footprint) + ' m²'], ['Cajones', p.parking + ' (req. ' + PR.parkingRequired(p, r.area) + ')']];
    o.push('<g font-size="11"><rect x="' + (VW - 215) + '" y="100" width="190" height="' + (30 + rows.length * 22) + '" fill="#FBFCFD" stroke="' + SILVER + '"/><text x="' + (VW - 203) + '" y="120" font-size="9.5" letter-spacing="1.2" font-weight="700" fill="' + MUTED + '">CUADRO DE ÁREAS</text>');
    rows.forEach(function (rw, k) { o.push('<text x="' + (VW - 203) + '" y="' + (144 + k * 22) + '" fill="' + MUTED + '">' + rw[0] + '</text><text x="' + (VW - 37) + '" y="' + (144 + k * 22) + '" text-anchor="end" font-weight="700" fill="' + INK + '">' + rw[1] + '</text>'); });
    o.push('</g>');
    o.push(north(VW - 60, 62), scaleBar(s));
    return o.join('');
  }

  // Pérgolas (con los módulos que las techan) de la azotea dibujada; op: opacidad de los módulos para que se vea lo que hay debajo
  function azoteaSvg(A, pv, X, Y, s, op) {
    var o = [], L = (pv || []).filter(function (q) { return q.alt != null; });
    if (L.length) o.push('<g data-cad-layer="FV-SOLAR">' + pvSvg(L, X, Y, s, op) + '</g>');
    A.pergolas.forEach(function (g) {
      var N = L.filter(function (q) { var x = q.x + q.w / 2, y = q.y + q.h / 2; return q.top && x > g.x && x < g.x + g.w && y > g.y && y < g.y + g.h; }).length, nx = Math.max(1, Math.ceil((g.w - 0.3) / 3.4)), nz = Math.max(1, Math.ceil((g.h - 0.3) / 5)), i, j;
      o.push('<g data-cad-layer="A-PERGOLA"><rect x="' + X(g.x) + '" y="' + Y(g.y) + '" width="' + f(g.w * s) + '" height="' + f(g.h * s) + '" fill="none" stroke="' + GOLD + '" stroke-width="2.2" stroke-dasharray="9 4"/>');
      for (i = 0; i <= nx; i++) for (j = 0; j <= nz; j++) o.push('<rect x="' + f(+X(g.x + 0.12 + (g.w - 0.24) * i / nx) - 4) + '" y="' + f(+Y(g.y + 0.15 + (g.h - 0.3) * j / nz) - 4) + '" width="8" height="8" fill="' + GOLD + '" stroke="#fff" stroke-width=".8"/>');
      var t = N ? 'PÉRGOLA SOLAR · ' + N + ' módulos · da sombra y genera · ' + n1(g.w * g.h) + ' m² techados' : 'PÉRGOLA · ' + n1(g.w * g.h) + ' m²', fs = Math.min(12, (g.w * s - 24) / (t.length * 0.6));
      var tw = t.length * fs * 0.6 + 12, ty = +Y(g.y + g.h) - fs - 14; // franja al frente de la pérgola: no tapa la mesa ni las celdas
      o.push('</g><g data-cad-layer="A-TEXTO"><rect x="' + f(+X(g.x + g.w / 2) - tw / 2) + '" y="' + f(ty) + '" width="' + f(tw) + '" height="' + f(fs + 8) + '" rx="3" fill="#fff" stroke="' + GOLD + '"/><text x="' + X(g.x + g.w / 2) + '" y="' + f(ty + fs + 1.5) + '" text-anchor="middle" font-size="' + f(fs) + '" font-weight="800" fill="#6B4C10">' + t + '</text></g>');
    });
    return o.join('');
  }
  // Cuartos, puertas y equipo de la azotea dibujada (láminas FV-01 y de conjunto)
  function azCuartosSvg(A, X, Y, s, det) {
    var o = [];
    A.cuartos.forEach(function (c) {
      o.push('<rect x="' + X(c.x) + '" y="' + Y(c.y) + '" width="' + f(c.w * s) + '" height="' + f(c.h * s) + '" fill="' + (c.electrico ? '#FFF6DC' : '#E4E8EE') + '" stroke="' + INK + '" stroke-width="' + (det ? 3 : 1.6) + '"/>');
      if (det) c.puertas.forEach(function (d) {
        var h = d.lado === 'N' || d.lado === 'S', x = c.x + (h ? d.a : d.lado === 'E' ? c.w : 0), y = c.y + (h ? (d.lado === 'S' ? c.h : 0) : d.a), L = d.w * s, dr = d.lado === 'S' || d.lado === 'E' ? 1 : -1;
        o.push(h ? '<rect x="' + X(x) + '" y="' + f(+Y(y) - 3) + '" width="' + f(L) + '" height="6" fill="#fff"/><path d="M' + X(x) + ' ' + Y(y) + 'v' + f(dr * L) + 'A' + f(L) + ' ' + f(L) + ' 0 0 ' + (dr > 0 ? 0 : 1) + ' ' + f(+X(x) + L) + ' ' + Y(y) + '" fill="none" stroke="' + MUTED + '"/>'
          : '<rect x="' + f(+X(x) - 3) + '" y="' + Y(y) + '" width="6" height="' + f(L) + '" fill="#fff"/><path d="M' + X(x) + ' ' + Y(y) + 'h' + f(dr * L) + 'A' + f(L) + ' ' + f(L) + ' 0 0 ' + (dr > 0 ? 1 : 0) + ' ' + X(x) + ' ' + f(+Y(y) + L) + '" fill="none" stroke="' + MUTED + '"/>');
      });
      if (det && c.w * s > 40) o.push('<text x="' + X(c.x + c.w / 2) + '" y="' + f(+Y(c.y + c.h * 0.74) + 4) + '" text-anchor="middle" font-size="' + f(Math.min(10.5, (c.w * s - 8) / (c.n.length * 0.58))) + '" font-weight="700" fill="' + INK + '" stroke="#fff" stroke-width="3" paint-order="stroke">' + esc(c.n) + '</text>' + (c.escalera ? '<text x="' + X(c.x + c.w / 2) + '" y="' + f(+Y(c.y + c.h * 0.74) + 17) + '" text-anchor="middle" font-size="9" fill="' + MUTED + '">acceso a azotea</text>' : ''));
    });
    if (det) {
      var N = { gabbat: 'BAT', bateria: 'BAT', inversor: 'INV', protecciones: 'PROT' };
      A.equipo.forEach(function (q) { if (!N[q.k]) return; o.push('<rect x="' + X(q.x) + '" y="' + Y(q.y) + '" width="' + f(q.w * s) + '" height="' + f(q.h * s) + '" fill="' + TECH + '"/><text x="' + X(q.x + q.w / 2) + '" y="' + f(+Y(q.y + q.h / 2) + 2.6) + '" text-anchor="middle" font-size="7" font-weight="700" fill="' + (q.w * s > 15 ? '#fff' : TECH) + '"' + (q.w * s > 15 ? '' : ' dx="-18"') + '>' + N[q.k] + '</text>'); });
      A.tinacos.forEach(function (q) { var cr = Math.min(q.w, q.h) * s / 2; o.push('<circle cx="' + X(q.x + q.w / 2) + '" cy="' + Y(q.y + q.h / 2) + '" r="' + f(cr) + '" fill="#fff" stroke="' + INK + '" stroke-width="1.4"/><text x="' + X(q.x + q.w / 2) + '" y="' + f(+Y(q.y + q.h / 2) + 3) + '" text-anchor="middle" font-size="7.5" fill="' + MUTED + '">TINACO</text>'); });
    }
    return o.join('');
  }
  // Módulos fotovoltaicos en planta (azotea)
  function pvSvg(list, X, Y, s, op) {
    var o = ['<g opacity="' + (op || 1) + '">'];
    list.forEach(function (q) {
      var x = +X(q.x), y = +Y(q.y), w = q.w * s, h = q.h * s;
      o.push('<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) + '" fill="#1F3A66" stroke="#9FB4D6" stroke-width=".6"/>');
      if (h > 14) for (var k = 1; k < 3; k++) o.push('<line x1="' + f(x) + '" y1="' + f(y + h * k / 3) + '" x2="' + f(x + w) + '" y2="' + f(y + h * k / 3) + '" stroke="#6F8BB8" stroke-width=".4"/>');
    });
    o.push('</g>');
    return o.join('');
  }
  // Zona de la azotea: polígono si tiene vértices libres, rectángulo si no (abre la etiqueta; el llamador pone los atributos)
  function zShape(z, x0, y0, s) {
    if (z.poly) return '<path d="M' + z.poly.map(function (q) { return f(x0 + q.x * s) + ' ' + f(y0 + q.y * s); }).join('L') + 'Z"';
    return '<rect x="' + f(x0 + z.x0 * s) + '" y="' + f(y0 + z.y0 * s) + '" width="' + f((z.x1 - z.x0) * s) + '" height="' + f((z.y1 - z.y0) * s) + '"';
  }
  // Lámina FV-01: azotea con el arreglo fotovoltaico, equipos y cuadro del sistema
  function energySheet(ctx) {
    var p = ctx.p, r = ctx.r, en = r.energy, o = [];
    // Medidas de la azotea: las reales del plano de azotea, o la huella del proyecto
    var RW = en.roofW || r.W, RD = en.roofD || r.D, real = !!en.roofReal;
    var areaW = VW - 470, areaH = VH - TB - 150, s = Math.min(areaW / RW, areaH / RD), W = RW * s, D = RD * s, x0 = 90 + (areaW - W) / 2, y0 = 70 + (areaH - D) / 2;
    o.push('<rect x="' + f(x0) + '" y="' + f(y0) + '" width="' + f(W) + '" height="' + f(D) + '" fill="#F4F5F7" stroke="' + INK + '" stroke-width="4"/>');
    o.push('<rect x="' + f(x0 + 0.25 * s) + '" y="' + f(y0 + 0.25 * s) + '" width="' + f(W - 0.5 * s) + '" height="' + f(D - 0.5 * s) + '" fill="none" stroke="' + MUTED + '" stroke-dasharray="6 4"/>');
    (real || !PR.patios ? [] : PR.patios(p, r.W, r.D)).forEach(function (q) { // vacío del patio
      var a = x0 + q.x * s, b = y0 + q.y * s, w = q.w * s, h = q.h * s;
      o.push('<rect x="' + f(a) + '" y="' + f(b) + '" width="' + f(w) + '" height="' + f(h) + '" fill="#fff" stroke="' + INK + '" stroke-width="3"/><path d="M' + f(a) + ' ' + f(b) + 'l' + f(w) + ' ' + f(h) + 'M' + f(a + w) + ' ' + f(b) + 'l' + f(-w) + ' ' + f(h) + '" stroke="' + MUTED + '" stroke-dasharray="8 5"/>' + '<text x="' + f(a + w / 2) + '" y="' + f(b + h / 2) + '" font-size="' + f(Math.min(13, w / ((q.n.length + 8) * 0.72))) + '" font-weight="700" text-anchor="middle" fill="' + INK + '">' + esc(q.n.toUpperCase() + ' · VACÍO') + '</text>');
    });
    // Plano de azotea subido: la imagen de fondo (tenue) y las zonas útiles y obstáculos que marcó el usuario
    var azLbl = [], rf = p.energy && p.energy.roof, pic = rf && rf.id && window.RinovaAzotea ? window.RinovaAzotea.img(p) : null, rz = PR.roofZones ? PR.roofZones(p, r.W, r.D) : null;
    if (pic && pic.rect) o.push('<image href="' + pic.rect + '" x="' + f(x0) + '" y="' + f(y0) + '" width="' + f(W) + '" height="' + f(D) + '" preserveAspectRatio="none" opacity=".4"/>');
    else if (pic && pic.src && rf.frame) {
      var fr = rf.frame, cid = 'azClip' + Math.round(Math.random() * 1e6);
      o.push('<clipPath id="' + cid + '"><rect x="' + f(x0) + '" y="' + f(y0) + '" width="' + f(W) + '" height="' + f(D) + '"/></clipPath><image href="' + pic.src + '" x="' + f(x0 - fr.x / fr.w * W) + '" y="' + f(y0 - fr.y / fr.h * D) + '" width="' + f(W / fr.w) + '" height="' + f(D / fr.h) + '" preserveAspectRatio="none" opacity=".35" clip-path="url(#' + cid + ')"/>');
    }
    if (rz) {
      rz.ok.forEach(function (z, k) { o.push(zShape(z, x0, y0, s) + ' fill="rgba(46,139,87,.08)" stroke="#2E8B57" stroke-width="1.4" stroke-dasharray="7 4"/>'); azLbl.push('<text x="' + f(x0 + z.x0 * s + 5) + '" y="' + f(y0 + z.y1 * s - 5) + '" font-size="10" font-weight="700" fill="#1E6B43" paint-order="stroke" stroke="#fff" stroke-width="3">ÁREA DE PANELES ' + (k + 1) + ' · ' + n1((z.x1 - z.x0) * (z.y1 - z.y0)) + ' m²</text>'); });
      (rz.top || []).forEach(function (z, k) { o.push(zShape(z, x0, y0, s) + ' fill="rgba(184,134,43,.10)" stroke="' + GOLD + '" stroke-width="1.6" stroke-dasharray="4 3"/>'); azLbl.push('<text x="' + f(x0 + z.x0 * s + 4) + '" y="' + f(y0 + z.y1 * s - 5) + '" font-size="9.5" font-weight="700" fill="#8A6418" paint-order="stroke" stroke="#fff" stroke-width="3">ESTRUCTURA ELEVADA · ' + n1(z.hz || 2.6) + ' m</text>'); });
      rz.no.forEach(function (z, k) { o.push(zShape(z, x0, y0, s) + ' fill="rgba(192,57,43,.12)" stroke="#C0392B" stroke-width="1.4"/>' + (z.poly ? '' : '<line x1="' + f(x0 + z.x0 * s) + '" y1="' + f(y0 + z.y0 * s) + '" x2="' + f(x0 + z.x1 * s) + '" y2="' + f(y0 + z.y1 * s) + '" stroke="#C0392B" stroke-width=".8"/><line x1="' + f(x0 + z.x1 * s) + '" y1="' + f(y0 + z.y0 * s) + '" x2="' + f(x0 + z.x0 * s) + '" y2="' + f(y0 + z.y1 * s) + '" stroke="#C0392B" stroke-width=".8"/>') + '<text x="' + f(x0 + z.x0 * s + 4) + '" y="' + f(y0 + z.y0 * s + 12) + '" font-size="9.5" font-weight="700" fill="#C0392B">OBSTÁCULO ' + (k + 1) + '</text>'); });
    }
    var azF = !real && ctx.az ? ctx.az.az : null, fxX = function (m) { return f(x0 + m * s); }, fxY = function (m) { return f(y0 + m * s); }, pgF = !real && PR.pergolaFx ? PR.pergolaFx(p, r.W, r.D) : null;
    if (azF) o.push(azCuartosSvg(azF, fxX, fxY, s, true));
    if (en.layout) o.push(pvSvg(azF ? (en.layoutRoof || en.layout).filter(function (q) { return q.alt == null; }) : en.layoutRoof || en.layout, function (m) { return f(x0 + m * s); }, function (m) { return f(y0 + m * s); }, s));
    // Carport: contorno de la estructura, columnas (máx. 4 m entre ejes) y alturas de inicio (frente) y fin (fondo)
    var cpb = en.carport && en.carport.box;
    if (cpb) {
      var cX = x0 + cpb.x0 * s, cY = y0 + cpb.y0 * s, cW = (cpb.x1 - cpb.x0) * s, cH = (cpb.y1 - cpb.y0) * s, ncx = Math.max(1, Math.ceil((cpb.x1 - cpb.x0 - 0.2) / 4)), ncz = Math.max(1, Math.ceil((cpb.y1 - cpb.y0 - 0.2) / 4));
      if (en.carport.pts) o.push('<path d="M' + en.carport.pts.map(function (q) { return f(x0 + q.x * s) + ' ' + f(y0 + q.y * s); }).join('L') + 'Z" fill="rgba(184,134,43,.06)" stroke="' + GOLD + '" stroke-width="1.2" stroke-dasharray="3 3"/>');
      o.push('<rect x="' + f(cX) + '" y="' + f(cY) + '" width="' + f(cW) + '" height="' + f(cH) + '" fill="none" stroke="' + GOLD + '" stroke-width="2.2" stroke-dasharray="8 4"/>');
      var obIn = function (mx, my) { return rz && rz.no.concat(rz.top || []).some(function (z) { return mx > z.x0 - 0.1 && mx < z.x1 + 0.1 && my > z.y0 - 0.1 && my < z.y1 + 0.1; }); };
      for (var ci = 0; ci <= ncx; ci++) for (var cj = 0; cj <= ncz; cj++) if (!obIn(cpb.x0 + 0.1 + ci / ncx * (cpb.x1 - cpb.x0 - 0.2), cpb.y0 + 0.1 + cj / ncz * (cpb.y1 - cpb.y0 - 0.2))) o.push('<rect x="' + f(cX + 0.1 * s + ci / ncx * (cW - 0.2 * s) - 3) + '" y="' + f(cY + 0.1 * s + cj / ncz * (cH - 0.2 * s) - 3) + '" width="6" height="6" fill="' + GOLD + '" stroke="#fff" stroke-width=".8"/>');
      azLbl.push('<text x="' + f(cX + 4) + '" y="' + f(cY - 6) + '" font-size="10" font-weight="700" fill="#8A6418" paint-order="stroke" stroke="#fff" stroke-width="3">CARPORT · ' + n2(cpb.x1 - cpb.x0) + ' × ' + n2(cpb.y1 - cpb.y0) + ' m · inicio (frente) ' + n1(en.carport.h0) + ' m → fin (fondo) ' + n1(en.carport.h1) + ' m · ' + n1(Math.abs(en.carport.ang) * 180 / Math.PI) + '°</text>');
    }
    o.push(azLbl.join(''));
    if (azF) o.push(azoteaSvg(azF, en.layoutRoof || en.layout, fxX, fxY, s, 1));
    if (pgF) o.push('<rect x="' + fxX(pgF.x) + '" y="' + fxY(pgF.y) + '" width="' + f(pgF.w * s) + '" height="' + f(pgF.h * s) + '" fill="none" stroke="' + GOLD + '" stroke-width="2" stroke-dasharray="7 4"/><text x="' + fxX(pgF.x + pgF.w / 2) + '" y="' + f(+fxY(pgF.y + pgF.h) - 6) + '" font-size="11" font-weight="700" text-anchor="middle" fill="#6B4C10" stroke="#fff" stroke-width="3.5" paint-order="stroke">' + (en.pergolaSolar ? 'PÉRGOLA SOLAR · ' + en.pergolaSolar + ' módulos' : 'PÉRGOLA / TERRAZA') + '</text>');
    o.push('<text x="' + f(x0 + W / 2) + '" y="' + f(y0 + D + 40) + '" font-size="11" font-weight="700" letter-spacing="3" text-anchor="middle" fill="' + MUTED + '">— C A L L E —</text>');
    o.push('<g stroke="' + GOLD + '" fill="' + GOLD + '" font-size="11.5" font-weight="600"><line x1="' + f(x0) + '" y1="' + f(y0 + D + 18) + '" x2="' + f(x0 + W) + '" y2="' + f(y0 + D + 18) + '"/><text x="' + f(x0 + W / 2) + '" y="' + f(y0 + D + 14) + '" text-anchor="middle" stroke="none">' + n2(RW) + ' m</text></g>');
    o.push('<g stroke="' + GOLD + '" fill="' + GOLD + '" font-size="11.5" font-weight="600"><line x1="' + f(x0 - 18) + '" y1="' + f(y0) + '" x2="' + f(x0 - 18) + '" y2="' + f(y0 + D) + '"/><text x="' + f(x0 - 24) + '" y="' + f(y0 + D / 2) + '" text-anchor="middle" stroke="none" transform="rotate(-90 ' + f(x0 - 24) + ' ' + f(y0 + D / 2) + ')">' + n2(RD) + ' m</text></g>');
    // cuadro del sistema
    var rows = [];
    if (en.kwp) rows.push(['Potencia', n2(en.kwp) + ' kWp'], ['Módulos', en.panels + ' × ' + PR.FV.panelW + ' W'], ['Caben en azotea', en.roofMax + ' módulos'], ['Inversor', en.inversorKw + ' kW'], ['Generación', Math.round(en.gen).toLocaleString('es-MX') + ' kWh/mes'], ['Consumo est.', Math.round(en.mensual).toLocaleString('es-MX') + ' kWh/mes'], ['Horas sol pico', n1(en.hsp) + ' h']);
    if (en.pergolaSolar) rows.push(['Techan la pérgola', en.pergolaSolar + ' módulos (sombra + energía)']);
    if (azF && azF.cuartos.some(function (c) { return c.electrico; })) rows.push(['Equipo', 'En ' + azF.cuartos.filter(function (c) { return c.electrico; })[0].n.toLowerCase()]);
    if (en.kwp && real) rows.push(['Azotea (plano)', n2(RW) + ' × ' + n2(RD) + ' m']);
    if (en.kwp && rz) rows.push(['Área útil marcada', rz.area ? n1(rz.area) + ' m²' : 'Toda la azotea']);
    if (en.kwp && cpb) rows.push(['Carport (inicio → fin)', n1(en.carport.h0) + ' → ' + n1(en.carport.h1) + ' m'], ['Bloque carport', n2(cpb.x1 - cpb.x0) + ' × ' + n2(cpb.y1 - cpb.y0) + ' m · ' + n1(Math.abs(en.carport.ang) * 180 / Math.PI) + '°']);
    else if (en.kwp && en.roofTop) rows.push(['Sobre estructura elevada', (en.layoutRoof || []).filter(function (q) { return q.top; }).length + ' módulos']);
    if (en.kwp && en.capConTodo > en.roofMax && !en.fits) rows.push(['Sobre todos los obst.', Math.min(en.capConTodo, en.panelsWanted) + ' módulos']);
    if (en.kwp && !en.fits) rows.push(['Faltan en total', (en.panelsWanted - en.panels) + ' módulos']);
    if (en.kwp && en.rack === 'compacto') rows.push(['Estructura', 'Compacta baja inclinación']);
    if (en.kwp && en.exact) rows.push(['Criterio', en.panelsWanted + ' módulos solicitados']);
    if (en.kwh) rows.push(['Baterías LFP', en.kwh + ' kWh'], ['Inv. híbrido', en.hibridoKw + ' kW'], ['Autonomía', n1(en.autonomia) + ' días']);
    rows.push(['Esquema', PR.BATERIA[en.opts.battery] === PR.BATERIA.aislado ? 'Aislado (sin CFE)' : en.kwh ? 'Interconectado + respaldo' : en.kwp ? 'Interconectado a CFE' : '—']);
    if (en.chargers) rows.push(['Cargadores EV', en.chargers + ' × ' + en.chargerKw + ' kW']);
    var bx = VW - 330, by = 70;
    o.push('<g font-size="11"><rect x="' + bx + '" y="' + by + '" width="300" height="' + (34 + rows.length * 22) + '" fill="#FBFCFD" stroke="' + SILVER + '"/><text x="' + (bx + 12) + '" y="' + (by + 20) + '" font-size="9.5" letter-spacing="1.2" font-weight="700" fill="' + MUTED + '">SISTEMA FOTOVOLTAICO Y MOVILIDAD</text>');
    rows.forEach(function (rw, k) { o.push('<text x="' + (bx + 12) + '" y="' + (by + 44 + k * 22) + '" fill="' + MUTED + '">' + esc(rw[0]) + '</text><text x="' + (bx + 288) + '" y="' + (by + 44 + k * 22) + '" text-anchor="end" font-weight="700" fill="' + INK + '">' + esc(rw[1]) + '</text>'); });
    o.push('</g>');
    // diagrama simple
    var dy = by + 60 + rows.length * 22, items = [];
    if (en.kwp) items.push('Arreglo FV'); items.push(en.kwh ? 'Inversor híbrido' : 'Inversor'); if (en.kwh) items.push('Baterías'); items.push('Tablero'); if (en.opts.battery !== 'aislado') items.push('Medidor CFE');
    o.push('<g font-size="10" font-weight="700" text-anchor="middle">');
    var stp = Math.min(44, (VH - TB - 110 - dy) / Math.max(1, items.length));
    if (stp < 32) { items = []; o.push('<text x="' + (bx + 150) + '" y="' + (dy + 10) + '" text-anchor="middle" font-size="10" fill="' + TECH + '">Esquema completo en la lámina FV-02 (unifilar)</text>'); }
    items.forEach(function (t, k) { var yy = dy + k * stp; o.push('<rect x="' + (bx + 70) + '" y="' + yy + '" width="160" height="28" rx="6" fill="#fff" stroke="' + TECH + '"/><text x="' + (bx + 150) + '" y="' + (yy + 18) + '" fill="' + TECH + '">' + esc(t) + '</text>'); if (k) o.push('<line x1="' + (bx + 150) + '" y1="' + (yy - stp + 28) + '" x2="' + (bx + 150) + '" y2="' + yy + '" stroke="' + TECH + '" stroke-width="1.5"/>'); });
    o.push('</g>');
    o.push(north(VW - 60, VH - TB - 60), scaleBar(s));
    return o.join('');
  }
  // Lámina FV-02: diagrama unifilar del sistema fotovoltaico (arreglo → protecciones CD → inversor → protecciones CA → tablero → medidor CFE)
  function fvUnifilar(ctx) {
    var r = ctx.r, en = r.energy, d = en.fv, o = [], L = TECH;
    var T = function (x, y, t, a) { a = a || {}; return '<text x="' + f(x) + '" y="' + f(y) + '" font-size="' + (a.fs || 9.5) + '"' + (a.b ? ' font-weight="700"' : '') + ' text-anchor="' + (a.anchor || 'middle') + '" fill="' + (a.c || INK) + '">' + esc(t) + '</text>'; };
    var line = function (x1, y1, x2, y2, w, dash) { return '<line x1="' + f(x1) + '" y1="' + f(y1) + '" x2="' + f(x2) + '" y2="' + f(y2) + '" stroke="' + L + '" stroke-width="' + (w || 1.4) + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>'; };
    var box = function (x, y, w, h, t1, t2, fill) { return '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) + '" rx="5" fill="' + (fill || '#fff') + '" stroke="' + L + '" stroke-width="1.4"/>' + T(x + w / 2, y + (t2 ? h / 2 - 2 : h / 2 + 4), t1, { b: 1, fs: 10 }) + (t2 ? T(x + w / 2, y + h / 2 + 11, t2, { fs: 8.5, c: MUTED }) : ''); };
    // símbolos: interruptor (termomagnético), fusible, DPS, tierra
    var brk = function (x, y, t) { return '<path d="M' + f(x) + ' ' + f(y - 10) + 'v4 M' + f(x) + ' ' + f(y + 10) + 'v-4 M' + f(x) + ' ' + f(y + 6) + 'l7 -11" stroke="' + L + '" stroke-width="1.4" fill="none"/><circle cx="' + f(x) + '" cy="' + f(y - 6) + '" r="1.6" fill="' + L + '"/>' + T(x + 10, y + 3, t, { anchor: 'start', fs: 8.5 }); };
    var fus = function (x, y, t) { return '<rect x="' + f(x - 3.5) + '" y="' + f(y - 8) + '" width="7" height="16" fill="#fff" stroke="' + L + '" stroke-width="1.2"/>' + line(x, y - 8, x, y + 8, 0.8) + (t ? T(x + 8, y + 3, t, { anchor: 'start', fs: 8 }) : ''); };
    var dps = function (x, y, t) { return line(x, y, x + 22, y) + '<rect x="' + f(x + 22) + '" y="' + f(y - 6) + '" width="12" height="12" fill="#fff" stroke="' + L + '"/><path d="M' + f(x + 25) + ' ' + f(y - 3) + 'l3 3 -3 3" stroke="' + L + '" fill="none"/>' + gnd(x + 28, y + 6) + T(x + 40, y + 3, t || 'DPS', { anchor: 'start', fs: 8 }); };
    var gnd = function (x, y) { return line(x, y, x, y + 8) + line(x - 6, y + 8, x + 6, y + 8) + line(x - 4, y + 11, x + 4, y + 11) + line(x - 2, y + 14, x + 2, y + 14); };
    // Columnas del diagrama
    var nI = d.invs.length, colW = Math.min(250, (VW - 380) / Math.max(1, nI)), x0 = 60, top = 64, busY = 520;
    o.push(T(x0, 46, 'ARREGLO FOTOVOLTAICO · ' + en.panels + ' MÓDULOS DE ' + PR.FV.panelW + ' W · ' + n2(en.kwp) + ' kWp', { anchor: 'start', b: 1, fs: 11, c: MUTED }));
    d.invs.forEach(function (v, i) {
      var cx = x0 + colW * i + colW / 2, ns = v.strings.length, show = Math.min(ns, 4), sw = Math.min(46, (colW - 30) / show);
      // strings (módulos en serie)
      for (var k = 0; k < show; k++) {
        var sx = cx - (show - 1) * sw / 2 + k * sw, lbl = k === 3 && ns > 4 ? '+' + (ns - 3) : 'S' + (k + 1);
        o.push('<rect x="' + f(sx - 11) + '" y="' + top + '" width="22" height="40" fill="#1F3A66" stroke="#9FB4D6"/>' + line(sx - 11, top + 13, sx + 11, top + 13, 0.5) + line(sx - 11, top + 27, sx + 11, top + 27, 0.5));
        o.push(T(sx, top + 54, lbl, { fs: 8.5, b: 1 }));
        o.push(line(sx, top + 58, sx, top + 74), fus(sx, top + 82), line(sx, top + 90, sx, top + 104), line(sx, top + 104, cx, top + 118));
      }
      o.push(T(cx, top - 6, ns + ' string(s): ' + v.strings.join(' / ') + ' módulos', { fs: 8.5, c: MUTED }));
      o.push(T(cx - (show - 1) * sw / 2 - 16, top + 86, 'Fus. ' + d.fusible + ' A', { anchor: 'end', fs: 8, c: MUTED }));
      // caja combinadora y desconectador CD
      o.push(line(cx, top + 118, cx, top + 128), box(cx - 70, top + 128, 140, 34, 'Caja combinadora CD', d.vmax + ' V CD · ' + v.mppt + ' MPPT'));
      o.push(dps(cx + 70, top + 145, 'DPS CD T2'));
      o.push(line(cx, top + 162, cx, top + 176), brk(cx, top + 186, 'Desconectador CD ' + d.vmax + ' V'), line(cx, top + 196, cx, top + 210));
      o.push(T(cx - 8, top + 172, d.cableCD, { anchor: 'end', fs: 7.5, c: MUTED }));
      // inversor
      var hyb = d.bat && i === 0;
      o.push(box(cx - 70, top + 210, 140, 46, (hyb ? 'Inversor híbrido ' : 'Inversor ') + v.kw + ' kW', (d.tri ? 'trifásico' : 'monofásico') + ' · CD/CA', '#F4F6FA'));
      o.push('<path d="M' + f(cx - 62) + ' ' + f(top + 250) + 'l14 -10" stroke="' + L + '" fill="none"/>');
      if (hyb) {
        var bx = cx - 70 - 116;
        if (bx < 20) bx = cx + 76;
        o.push(line(bx < cx ? bx + 96 : bx, top + 233, bx < cx ? cx - 70 : cx + 70, top + 233), box(bx, top + 214, 96, 38, 'Baterías LFP', d.bat.kwh + ' kWh · ' + d.bat.v + ' V'));
        o.push(fus(bx < cx ? bx + 106 : bx - 10, top + 233, ''), T(bx + 48, top + 266, 'Prot. CD ' + d.bat.brk + ' A + BMS', { fs: 8, c: MUTED }));
      }
      // protecciones CA del inversor
      o.push(line(cx, top + 256, cx, top + 286), brk(cx, top + 296, (d.tri ? '3P-' : '2P-') + d.brkInv + ' A'), line(cx, top + 306, cx, top + 330));
      o.push(dps(cx, top + 318, 'DPS CA T2'));
      o.push(T(cx - 8, top + 278, d.awgInv + ' AWG THW-LS', { anchor: 'end', fs: 7.5, c: MUTED }));
      o.push(line(cx, top + 330, cx, busY));
    });
    // tablero general / barra
    var bx0 = x0 + 10, bx1 = Math.max(x0 + colW * nI - 10, VW - 360);
    o.push('<rect x="' + f(bx0 - 14) + '" y="' + f(busY - 22) + '" width="' + f(bx1 - bx0 + 28) + '" height="70" fill="none" stroke="' + MUTED + '" stroke-dasharray="6 4"/>' + T(bx0 - 8, busY - 28, 'TABLERO GENERAL · ' + d.fases, { anchor: 'start', b: 1, fs: 9.5, c: MUTED }));
    o.push(line(bx0, busY, bx1, busY, 4));
    // cargadores EV
    if (d.ev) {
      var ex = bx1 - 90;
      o.push(line(ex, busY, ex, busY + 18), brk(ex, busY + 28, d.ev.n + ' × 2P-' + d.ev.brk + ' A'), line(ex, busY + 38, ex, busY + 62), box(ex - 60, busY + 62, 120, 34, d.ev.n + ' cargador(es) EV', d.ev.kw + ' kW · ' + d.ev.awg + ' AWG'));
    }
    // cargas del inmueble
    var cxL = bx0 + 60;
    o.push(line(cxL, busY, cxL, busY + 18), brk(cxL, busY + 28, 'Circuitos derivados'), line(cxL, busY + 38, cxL, busY + 62), box(cxL - 60, busY + 62, 120, 34, 'Cargas del inmueble', 'ver lámina IE-U'));
    // interruptor general y medidor
    var mx = (bx0 + bx1) / 2;
    o.push(line(mx, busY, mx, busY + 18), brk(mx, busY + 28, 'General ' + (d.tri ? '3P-' : '2P-') + d.brkTot + ' A'), line(mx, busY + 38, mx, busY + 62));
    if (d.aislado) o.push(box(mx - 70, busY + 62, 140, 34, 'Sistema aislado', 'sin conexión a CFE'));
    else o.push('<circle cx="' + f(mx) + '" cy="' + f(busY + 82) + '" r="20" fill="#fff" stroke="' + L + '" stroke-width="1.6"/>' + T(mx, busY + 86, 'kWh', { b: 1, fs: 10 }) + T(mx + 26, busY + 80, 'Medidor bidireccional', { anchor: 'start', fs: 8.5, b: 1 }) + T(mx + 26, busY + 92, 'CFE · contrato de interconexión', { anchor: 'start', fs: 8, c: MUTED }) + line(mx, busY + 102, mx, busY + 118) + T(mx, busY + 130, 'Acometida CFE', { fs: 9, b: 1 }));
    o.push(gnd(bx0 - 4, busY + 48), T(bx0 + 6, busY + 66, 'SPT', { anchor: 'start', fs: 8, c: MUTED }));
    // cuadro de datos y notas
    var rows = [['Módulos', en.panels + ' × ' + PR.FV.panelW + ' W'], ['Potencia CD', n2(en.kwp) + ' kWp'], ['Inversores', d.nInv + ' × ' + d.invKw + ' kW'], ['Strings', d.invs.reduce(function (a, v) { return a + v.strings.length; }, 0) + ' (máx. ' + d.maxLen + ' mód.)'], ['Voc string (−10 °C)', Math.round(d.vocStr) + ' V'], ['Vmp string', Math.round(d.vmpStr) + ' V'], ['Isc string', n1(d.iscStr) + ' A'], ['I salida CA', n1(d.iac) + ' A / inv.'], ['Conductor CA', d.awgInv + ' AWG'], ['Interruptor gral.', d.brkTot + ' A']];
    var qx = VW - 300, qy = 60;
    o.push('<g font-size="10"><rect x="' + qx + '" y="' + qy + '" width="270" height="' + (30 + rows.length * 20) + '" fill="#FBFCFD" stroke="' + SILVER + '"/>' + T(qx + 12, qy + 18, 'DATOS DEL SISTEMA', { anchor: 'start', b: 1, fs: 9, c: MUTED }));
    rows.forEach(function (rw, k) { o.push(T(qx + 12, qy + 40 + k * 20, rw[0], { anchor: 'start', c: MUTED }) + T(qx + 258, qy + 40 + k * 20, rw[1], { anchor: 'end', b: 1 })); });
    o.push('</g>');
    var notes = ['Prediseño conforme a NOM-001-SEDE-2012 art. 690 y 705.', 'Módulo ref.: Voc 49.6 V · Isc 14.0 A.', 'Fusibles de string 1.56 × Isc; protección CA 1.25 × I nominal.', 'Puesta a tierra de marcos, estructura y equipos (SPT).', 'Lo valida un instalador certificado con la ficha técnica de los equipos.'];
    if (d.short) notes.unshift('Algún string queda por debajo de ' + d.minLen + ' módulos: ajustar con el instalador.');
    var nTop = (en.layoutRoof || []).filter(function (q) { return q.top; }).length;
    if (nTop) { notes.unshift(nTop + (en.carport ? ' módulos van juntos sobre un carport de acero (' + n1(en.carport.h0) + ' a ' + n1(en.carport.h1) + ' m): aterrizar la estructura al SPT y cablear por charola.' : ' módulos van sobre estructura elevada de acero: aterrizar la estructura al SPT y cablear por charola.')); }
    var ny = qy + 50 + rows.length * 20;
    o.push(T(qx, ny, 'NOTAS', { anchor: 'start', b: 1, fs: 9, c: MUTED }));
    notes.forEach(function (t, k) { o.push(T(qx, ny + 16 + k * 14, (k + 1) + '. ' + t, { anchor: 'start', fs: 8 })); });
    return o.join('');
  }
  // Elementos del jardín en planta. X(m) desde el lindero izquierdo; Y(m) desde el muro posterior de la casa hacia el fondo.
  function gardenSvg(yard, X, Y, s) {
    var o = ['<g font-size="9" text-anchor="middle">'];
    yard.items.forEach(function (g) {
      var x = +X(g.x), y = +Y(g.y + g.d), w = g.w * s, h = g.d * s, cx = x + w / 2, cy = y + h / 2, bad = g.out, st = bad ? SEWER : TECH;
      var body = '';
      if (g.k === 'alberca' || g.k === 'chapoteadero' || g.k === 'espejo') body = '<rect x="' + f(x - (g.k === 'espejo' ? 0 : 0.5 * s)) + '" y="' + f(y - (g.k === 'espejo' ? 0 : 0.5 * s)) + '" width="' + f(w + (g.k === 'espejo' ? 0 : s)) + '" height="' + f(h + (g.k === 'espejo' ? 0 : s)) + '" fill="#E9E4DA" stroke="#B9B2A4"/><rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) + '" rx="' + (g.k === 'espejo' ? f(h / 2) : 2) + '" fill="#BFE0F0" stroke="' + st + '" stroke-width="1.4"/><path d="M' + f(x + w * 0.15) + ' ' + f(cy) + 'q' + f(w * 0.1) + ' -4 ' + f(w * 0.2) + ' 0t' + f(w * 0.2) + ' 0t' + f(w * 0.2) + ' 0" fill="none" stroke="#5E9CC0"/>';
      else if (g.k === 'jacuzziExt') body = '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) + '" rx="4" fill="#E9E4DA" stroke="' + st + '"/><circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="' + f(Math.min(w, h) * 0.38) + '" fill="#BFE0F0" stroke="#5E9CC0"/>';
      else if (g.k === 'palapa') body = '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) + '" fill="#EFE2C2" stroke="' + st + '"/><path d="M' + f(x) + ' ' + f(y) + 'L' + f(x + w) + ' ' + f(y + h) + 'M' + f(x + w) + ' ' + f(y) + 'L' + f(x) + ' ' + f(y + h) + '" stroke="#B89A5A"/>';
      else if (g.k === 'fuente' || g.k === 'fogatero') body = '<circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="' + f(Math.min(w, h) / 2) + '" fill="' + (g.k === 'fuente' ? '#BFE0F0' : '#EADBD0') + '" stroke="' + st + '"/><circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="' + f(Math.min(w, h) / 5) + '" fill="#fff" stroke="' + (g.k === 'fuente' ? '#5E9CC0' : '#C0492F') + '"/>';
      else if (g.k === 'pergola') { body = '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) + '" fill="#F6F1E7" stroke="' + st + '"/>'; for (var k = 1; k < 8; k++) body += '<line x1="' + f(x + w * k / 8) + '" y1="' + f(y) + '" x2="' + f(x + w * k / 8) + '" y2="' + f(y + h) + '" stroke="#B89A5A" stroke-width=".7"/>'; }
      else if (g.k === 'huerto') { body = '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) + '" fill="#E3EFD9" stroke="' + st + '"/>'; for (var k2 = 1; k2 < 4; k2++) body += '<line x1="' + f(x) + '" y1="' + f(y + h * k2 / 4) + '" x2="' + f(x + w) + '" y2="' + f(y + h * k2 / 4) + '" stroke="#7FA685"/>'; }
      else body = '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) + '" rx="2" fill="' + (g.k === 'asador' ? '#EDE7E1' : '#F3F0E6') + '" stroke="' + st + '"/>';
      if (bad) body = '<g stroke-dasharray="4 3" opacity=".75">' + body + '</g>';
      o.push(body);
      if (w > 26) o.push('<text x="' + f(cx) + '" y="' + f(cy + 3) + '" font-weight="700" fill="' + (bad ? SEWER : INK) + '">' + esc(clip(g.n, w / 5.4)) + '</text>');
      if (w > 40 && h > 22) o.push('<text x="' + f(cx) + '" y="' + f(cy + 13) + '" fill="' + MUTED + '" font-size="8">' + n1(g.w) + ' × ' + n1(g.d) + ' m</text>');
    });
    o.push('</g>');
    return o.join('');
  }

  /* ---------- Fachada ---------- */
  function facadeSheet(ctx) {
    var p = ctx.p, r = ctx.r;
    var svg = F.build({ floors: p.floors, bays: p.bays, style: p.style, mode: 'line', phi: false, lat: r.city.lat, month: p.month, hour: p.hour, palette: p.palette, width: 1000, height: 600, id: 'sh' + Math.random().toString(36).slice(2, 6), frontM: p.front });
    svg = svg.replace('<svg ', '<svg x="60" y="40" width="980" height="' + (VH - TB - 110) + '" preserveAspectRatio="xMidYMid meet" ');
    var o = [svg];
    o.push('<g font-size="11" fill="' + MUTED + '"><text x="60" y="' + (VH - TB - 50) + '" font-weight="700" fill="' + INK + '">FACHADA PRINCIPAL</text><text x="60" y="' + (VH - TB - 34) + '">Estilo ' + esc(ctx.styleName) + ' · ' + p.bays + ' crujías · frente ' + n2(p.front) + ' m · altura aprox. ' + n2(heights(p).total) + ' m · material ' + esc(p.palette) + '</text></g>');
    return o.join('');
  }
  function heights(p) {
    var hs = [], i;
    var TA = PR.TIPOS[p.type] && PR.TIPOS[p.type].alturas;
    for (i = 0; i < p.floors; i++) hs.push(TA ? TA[i === 0 ? 0 : 1] : p.type === 'bodega' ? (i === 0 ? 9 : 3.5) : p.type === 'comercial' ? 4.5 : p.type === 'iglesia' ? (i === 0 ? 12 : 4.5) : p.type === 'hotel' ? (i === 0 ? 4.5 : 3.2) : i === 0 ? 3.2 : 3.0);
    // Planta baja de estacionamiento: 3.00 m piso a piso (2.20 m libres bajo vigas como mínimo); el gimnasio conserva su doble altura arriba
    if (PR.pbEstac(p)) { hs[0] = 3.0; if (p.type === 'gimnasio' && TA && hs.length > 1) hs[1] = TA[0]; }
    // Alturas reales de la ficha técnica (piso a piso): planta baja y entrepisos
    var fi = p.ficha || {};
    for (i = 0; i < hs.length; i++) { if (i === 0 && fi.alturaPB > 0) hs[i] = Math.max(2.4, Math.min(30, +fi.alturaPB)); else if (i > 0 && fi.entrepiso > 0) hs[i] = Math.max(2.4, Math.min(12, +fi.entrepiso)); }
    return { hs: hs, total: hs.reduce(function (a, b) { return a + b; }, 0) + 1.0 };
  }

  function fdSheet(d, geo) {
    var G = window.RinovaGeo, ok = geo && G && G.valid(geo), side = ok ? 230 : 0;
    var svg = d.render().replace('<svg ', '<svg x="30" y="20" width="' + (VW - 60 - side) + '" height="' + (VH - TB - 40) + '" preserveAspectRatio="xMidYMid meet" ');
    if (!ok) return svg;
    // Ubicación, orientación y gráfica solar de la fachada (geoubicación del proyecto)
    var x0 = VW - 30 - side + 10, o = ['<g font-family="Inter, Arial, sans-serif">'];
    o.push('<rect x="' + x0 + '" y="30" width="' + (side - 20) + '" height="' + (VH - TB - 60) + '" rx="8" fill="#F7F8FA" stroke="' + SILVER + '"/>');
    o.push('<text x="' + (x0 + 14) + '" y="54" font-size="11" font-weight="700" fill="' + INK + '">UBICACIÓN Y ASOLEAMIENTO</text>');
    var lugar = String(geo.lugar || '').split(',').slice(0, 3).join(',');
    o.push('<text x="' + (x0 + 14) + '" y="72" font-size="9.5" fill="' + MUTED + '">' + esc(clip(lugar, 40)) + '</text>');
    o.push('<text x="' + (x0 + 14) + '" y="86" font-size="9.5" fill="' + MUTED + '">' + esc(G.fmt(geo)) + '</text>');
    var sp = G.sunpath(geo.lat, geo.rumbo != null ? geo.rumbo : null, { size: side - 40, id: 'shsp' }).replace('<svg ', '<svg x="' + (x0 + 10) + '" y="96" ');
    o.push(sp);
    var y = 96 + side - 30;
    if (geo.rumbo != null) {
      var a = G.asoleamiento(geo.lat, geo.rumbo);
      o.push('<text x="' + (x0 + 14) + '" y="' + y + '" font-size="10" font-weight="700" fill="' + INK + '">Fachada hacia el ' + G.dirName(geo.rumbo).toLowerCase() + ' (' + Math.round(geo.rumbo) + '°)</text>');
      a.dias.forEach(function (dd, i) { o.push('<text x="' + (x0 + 14) + '" y="' + (y + 16 + i * 14) + '" font-size="9.5" fill="' + INK + '"><tspan fill="' + dd.c + '">■</tspan> ' + dd.n.split(' ')[0] + ': ' + n2(dd.horas) + ' h de sol' + (dd.horas ? ' (' + G.hhmm(dd.desde) + '–' + G.hhmm(dd.hasta) + ')' : '') + '</text>'); });
      y += 62;
    }
    if (geo.clima) { o.push('<text x="' + (x0 + 14) + '" y="' + y + '" font-size="9.5" fill="' + INK + '">' + esc(geo.clima.tipo) + ' · ' + n2(geo.clima.media) + ' °C · ' + geo.clima.lluvia + ' mm/año</text>'); y += 14; }
    if (geo.huella) { o.push('<text x="' + (x0 + 14) + '" y="' + y + '" font-size="9.5" fill="' + INK + '">Huella en mapa: ' + n2(geo.huella.frente) + ' × ' + n2(geo.huella.fondo) + ' m</text>'); y += 14; }
    o.push('<text x="' + (x0 + 14) + '" y="' + (VH - TB - 42) + '" font-size="8.5" fill="' + MUTED + '">Hora solar. Mapas © OpenStreetMap.</text>');
    o.push('</g>');
    return svg + o.join('');
  }
  function fxSheet(fx) {
    var svg = fx.render().replace('<svg ', '<svg x="40" y="30" width="' + (VW - 80) + '" height="' + (VH - TB - 60) + '" preserveAspectRatio="xMidYMid meet" ');
    return svg + '<text x="60" y="' + (VH - TB - 14) + '" font-size="11" fill="' + MUTED + '"><tspan font-weight="700" fill="' + INK + '">FACHADA MEJORADA</tspan>  ·  Render de anteproyecto, estilo ' + esc(fx.name.toLowerCase()) + '</text>';
  }
  /* ---------- Corte ---------- */
  function sectionSheet(ctx) {
    var p = ctx.p, r = ctx.r, o = [], H = heights(p), lv = ctx.levels;
    var areaW = VW - 260, areaH = VH - TB - 150, azS = ctx.az && ctx.az.az, extra = azS ? 2.6 : 0, s = Math.min(areaW / r.D, areaH / (H.total + 2.2 + extra));
    var x0 = 140 + (areaW - r.D * s) / 2, g = 60 + areaH - 1.4 * s; // nivel de terreno
    function Y(m) { return f(g - m * s); } function X(m) { return f(x0 + m * s); }
    o.push('<rect x="40" y="' + f(g) + '" width="' + (VW - 80) + '" height="' + f(1.6 * s) + '" fill="#EFE9DC"/>');
    o.push('<line x1="40" y1="' + f(g) + '" x2="' + (VW - 80) + '" y2="' + f(g) + '" stroke="' + INK + '" stroke-width="2"/>');
    var acc = 0, slab = Math.max(3, 0.15 * s), cs = Math.max(5, r.col.s[0] / 100 * s);
    // cimentación
    for (var j = 0; j <= r.rows; j++) { var cx = x0 + r.D / r.rows * j * s; o.push('<rect x="' + f(cx - 0.6 * s) + '" y="' + f(g + 0.9 * s) + '" width="' + f(1.2 * s) + '" height="' + f(0.35 * s) + '" fill="' + SILVER + '" stroke="' + INK + '"/><rect x="' + f(cx - cs / 2) + '" y="' + f(g) + '" width="' + f(cs) + '" height="' + f(0.9 * s) + '" fill="' + SILVER + '" stroke="' + INK + '"/>'); }
    H.hs.forEach(function (h, i) {
      var y1 = acc, y2 = acc + h;
      // columnas
      for (var j2 = 0; j2 <= r.rows; j2++) { var cx2 = x0 + r.D / r.rows * j2 * s; o.push('<rect x="' + f(cx2 - cs / 2) + '" y="' + Y(y2) + '" width="' + f(cs) + '" height="' + f(h * s - slab) + '" fill="#DDE2EA" stroke="' + INK + '" stroke-width="1"/>'); }
      // losa
      o.push('<rect x="' + f(x0 - 0.4 * s) + '" y="' + f(Y(y2) - slab) + '" width="' + f(r.D * s + 0.8 * s) + '" height="' + f(slab) + '" fill="' + INK + '"/>');
      // espacios cortados
      var cells = (lv[i] ? lv[i].cells : []).filter(function (c) { return c.x <= r.W / 2 && c.x + c.w >= r.W / 2; });
      cells.forEach(function (c) { o.push('<text x="' + X(c.y + c.h / 2) + '" y="' + f(Y(y1 + h / 2) + 4) + '" text-anchor="middle" font-size="10.5" font-weight="600" fill="' + INK + '">' + esc(clip(c.n, c.h * s / 6.5)) + '</text>'); });
      // nivel
      o.push('<g font-size="10.5" font-weight="700" fill="' + TECH + '"><path d="M' + f(x0 + r.D * s + 30) + ' ' + Y(y1) + 'l-6 -8h12z" fill="none" stroke="' + TECH + '"/><line x1="' + f(x0 + r.D * s + 24) + '" y1="' + Y(y1) + '" x2="' + f(x0 + r.D * s + 90) + '" y2="' + Y(y1) + '" stroke="' + TECH + '" stroke-width=".8"/><text x="' + f(x0 + r.D * s + 40) + '" y="' + f(Y(y1) - 4) + '">N' + (y1 >= 0 ? '+' : '') + n2(y1) + '</text></g>');
      // cotas de altura
      o.push('<g stroke="' + GOLD + '" fill="' + GOLD + '" font-size="10"><line x1="' + f(x0 - 30) + '" y1="' + Y(y1) + '" x2="' + f(x0 - 30) + '" y2="' + Y(y2) + '"/><line x1="' + f(x0 - 35) + '" y1="' + Y(y2) + '" x2="' + f(x0 - 25) + '" y2="' + Y(y2) + '"/><text x="' + f(x0 - 38) + '" y="' + f(Y(y1 + h / 2) + 3) + '" text-anchor="end" stroke="none">' + n2(h) + '</text></g>');
      acc = y2;
    });
    // Azotea dibujada: pérgola solar, cubo de escalera (con la escalera que llega a ella) y cuarto eléctrico
    if (azS) {
      azS.cuartos.slice().sort(function (a, b) { return Math.abs(b.x + b.w / 2 - r.W / 2) - Math.abs(a.x + a.w / 2 - r.W / 2); }).forEach(function (c) {
        var corta = c.x <= r.W / 2 && c.x + c.w >= r.W / 2;
        o.push('<rect x="' + X(c.y) + '" y="' + Y(acc + c.hz) + '" width="' + f(c.h * s) + '" height="' + f(c.hz * s) + '" fill="' + (corta ? (c.electrico ? '#FFF6DC' : '#fff') : '#EEF1F5') + '" stroke="' + INK + '" stroke-width="' + (corta ? 3 : 1) + '"/><rect x="' + X(c.y - 0.15) + '" y="' + Y(acc + c.hz) + '" width="' + f((c.h + 0.3) * s) + '" height="' + f(slab) + '" fill="' + (corta ? INK : MUTED) + '"/><text x="' + X(c.y + c.h / 2) + '" y="' + f(+Y(acc + c.hz) - (corta ? 6 : 19)) + '" text-anchor="middle" font-size="10" font-weight="700" fill="' + INK + '">' + esc(c.n) + (corta ? '' : ' (atrás)') + '</text>');
      });
      var stA = azS.cuartos.filter(function (c) { return c.escalera; })[0];
      if (stA) { var ya = 0; H.hs.forEach(function (h, i) { var a = stA.y + 0.3, b = stA.y + stA.h - 1, m = ya + h / 2; o.push('<path d="M' + X(a) + ' ' + Y(ya) + 'L' + X(b) + ' ' + Y(m) + 'L' + X(a) + ' ' + Y(ya + h) + '" stroke="' + MUTED + '" stroke-width="2" stroke-dasharray="6 3" opacity=".5" fill="none"/>'); ya += h; }); }
      azS.pergolas.forEach(function (q) {
        var L = (r.energy && r.energy.layout || []).filter(function (m) { return m.top && m.alt != null && m.y + m.h / 2 > q.y && m.y + m.h / 2 < q.y + q.h; }), filas = {}, n = L.length;
        [q.y + 0.15, q.y + q.h - 0.15].forEach(function (y) { o.push('<rect x="' + X(y - 0.07) + '" y="' + Y(acc + q.hz) + '" width="' + f(0.14 * s) + '" height="' + f(q.hz * s) + '" fill="' + TECH + '"/>'); });
        o.push('<rect x="' + X(q.y) + '" y="' + Y(acc + q.hz + 0.08) + '" width="' + f(q.h * s) + '" height="' + f(0.16 * s) + '" fill="' + TECH + '"/>');
        L.forEach(function (m) { filas[Math.round(m.y * 20)] = m; });
        Object.keys(filas).forEach(function (k) { var m = filas[k], d = Math.tan(m.cp || 0) * m.h / 2; o.push('<path d="M' + X(m.y) + ' ' + Y(acc + m.alt + d) + 'L' + X(m.y + m.h) + ' ' + Y(acc + m.alt - d) + '" stroke="#1F3A66" stroke-width="' + f(Math.max(4, 0.08 * s)) + '"/>'); });
        o.push('<text x="' + X(q.y + q.h / 2) + '" y="' + f(+Y(acc + q.hz + 0.6) - 4) + '" text-anchor="middle" font-size="10" font-weight="700" fill="#6B4C10">' + (n ? 'Pérgola solar · ' + n + ' módulos' : 'Pérgola') + ' · N+' + n2(acc + q.hz) + '</text>');
      });
    }
    // pretil, escalera
    o.push('<rect x="' + f(x0 - 0.4 * s) + '" y="' + Y(acc + 1) + '" width="' + f(0.2 * s) + '" height="' + f(1 * s) + '" fill="' + INK + '"/><rect x="' + f(x0 + r.D * s + 0.2 * s) + '" y="' + Y(acc + 1) + '" width="' + f(0.2 * s) + '" height="' + f(1 * s) + '" fill="' + INK + '"/>');
    if (p.floors > 1) { var stx = x0 + 0.6 * s, ac2 = 0; (azS && azS.cuartos.some(function (c) { return c.escalera; }) ? [] : H.hs.slice(0, -1)).forEach(function (h) { o.push('<path d="M' + f(stx) + ' ' + Y(ac2) + ' L' + f(stx + 3.6 * s) + ' ' + Y(ac2 + h) + '" stroke="' + MUTED + '" stroke-width="2" fill="none"/>'); ac2 += h; }); }
    o.push('<g font-size="10.5" font-weight="700" fill="' + TECH + '"><line x1="' + f(x0 + r.D * s + 24) + '" y1="' + Y(acc) + '" x2="' + f(x0 + r.D * s + 90) + '" y2="' + Y(acc) + '" stroke="' + TECH + '" stroke-width=".8"/><text x="' + f(x0 + r.D * s + 40) + '" y="' + f(Y(acc) - 4) + '">N+' + n2(acc) + ' azotea</text></g>');
    o.push('<text x="60" y="' + (VH - TB - 34) + '" font-size="11" fill="' + MUTED + '"><tspan font-weight="700" fill="' + INK + '">CORTE LONGITUDINAL A-A\'</tspan>  ·  losa maciza h = ' + Math.max(10, Math.round(slab / s * 100)) + ' cm · columnas ' + r.col.s[0] + '×' + r.col.s[1] + ' cm · altura total ' + n2(H.total) + ' m</text>');
    o.push(scaleBar(s));
    return o.join('');
  }

  /* ---------- Estructural ---------- */
  function structSheet(ctx) {
    var p = ctx.p, r = ctx.r, o = [];
    var areaW = VW - 400, areaH = VH - TB - 130, s = Math.min(areaW / r.W, areaH / r.D);
    var W = r.W * s, D = r.D * s, x0 = 100 + (areaW - W) / 2, y0 = 70 + (areaH - D) / 2, bx = r.W / p.bays, i, j;
    var losa = r.elements.filter(function (e) { return /Losa de cimentación/.test(e.name); })[0], zap = r.elements.filter(function (e) { return /Zapata/.test(e.name); })[0];
    o.push('<g stroke="' + SILVER + '" stroke-width=".8" stroke-dasharray="10 4 2 4" data-cad-layer="A-EJES">');
    for (i = 0; i <= p.bays; i++) o.push('<line x1="' + f(x0 + bx * i * s) + '" y1="' + f(y0 - 34) + '" x2="' + f(x0 + bx * i * s) + '" y2="' + f(y0 + D + 14) + '"/>');
    for (j = 0; j <= r.rows; j++) o.push('<line x1="' + f(x0 - 34) + '" y1="' + f(y0 + D / r.rows * j) + '" x2="' + f(x0 + W + 14) + '" y2="' + f(y0 + D / r.rows * j) + '"/>');
    o.push('</g>');
    if (losa) o.push('<rect x="' + f(x0 - 0.5 * s) + '" y="' + f(y0 - 0.5 * s) + '" width="' + f(W + s) + '" height="' + f(D + s) + '" fill="#F3F5F7" stroke="' + TECH + '" stroke-dasharray="6 3"/>');
    o.push('<g stroke="' + TECH + '" stroke-width="4" opacity=".75">');
    for (j = 0; j <= r.rows; j++) o.push('<line x1="' + f(x0) + '" y1="' + f(y0 + D / r.rows * j) + '" x2="' + f(x0 + W) + '" y2="' + f(y0 + D / r.rows * j) + '"/>');
    for (i = 0; i <= p.bays; i++) o.push('<line x1="' + f(x0 + bx * i * s) + '" y1="' + f(y0) + '" x2="' + f(x0 + bx * i * s) + '" y2="' + f(y0 + D) + '"/>');
    o.push('</g>');
    var zs = zap ? parseFloat(String(zap.sec).replace(',', '.')) || 1.5 : 0, cs = Math.max(7, r.col.s[0] / 100 * s);
    for (i = 0; i <= p.bays; i++) for (j = 0; j <= r.rows; j++) {
      var cx = x0 + bx * i * s, cy = y0 + D / r.rows * j;
      if (zs) o.push('<rect x="' + f(cx - zs * s / 2) + '" y="' + f(cy - zs * s / 2) + '" width="' + f(zs * s) + '" height="' + f(zs * s) + '" fill="none" stroke="' + MUTED + '" stroke-dasharray="4 3"/>');
      o.push('<rect x="' + f(cx - cs / 2) + '" y="' + f(cy - cs / 2) + '" width="' + f(cs) + '" height="' + f(cs) + '" fill="' + INK + '"/>');
    }
    o.push('<g font-size="10" font-weight="700" fill="' + TECH + '"><text x="' + f(x0 + bx * s / 2) + '" y="' + f(y0 - 6) + '" text-anchor="middle">V-1</text><text x="' + f(x0 + 8) + '" y="' + f(y0 + D / r.rows / 2) + '">C-1</text></g>');
    var nx = VW - 280, ny = 90, rows = r.elements.map(function (e) { return [e.name, e.sec, Math.round(e.u * 100) + ' %']; });
    o.push('<g font-size="10.5"><rect x="' + nx + '" y="' + ny + '" width="255" height="' + (60 + rows.length * 34 + 90) + '" fill="#FBFCFD" stroke="' + SILVER + '"/><text x="' + (nx + 12) + '" y="' + (ny + 22) + '" font-size="9.5" letter-spacing="1.2" font-weight="700" fill="' + MUTED + '">CUADRO DE ELEMENTOS</text>');
    rows.forEach(function (rw, k) { var yy = ny + 46 + k * 34; o.push('<text x="' + (nx + 12) + '" y="' + yy + '" font-weight="700" fill="' + INK + '">' + esc(clip(rw[0], 30)) + '</text><text x="' + (nx + 12) + '" y="' + (yy + 14) + '" fill="' + MUTED + '">' + esc(rw[1]) + '</text><text x="' + (nx + 243) + '" y="' + (yy + 7) + '" text-anchor="end" font-weight="700" fill="' + INK + '">' + rw[2] + '</text>'); });
    var ny2 = ny + 46 + rows.length * 34 + 6;
    ['Concreto f\'c = 250 kg/cm² · acero fy = 4,200 kg/cm²', 'Zona sísmica: ' + r.city.zone, 'Capacidad de suelo supuesta: ' + r.city.q + ' kPa', 'Validar con mecánica de suelos y memoria', 'de cálculo firmada por DRO / CSE.'].forEach(function (t, k) { o.push('<text x="' + (nx + 12) + '" y="' + (ny2 + k * 15) + '" fill="' + MUTED + '" font-size="9.5">' + esc(t) + '</text>'); });
    o.push('</g>');
    o.push('<text x="60" y="' + (VH - TB - 34) + '" font-size="11" fill="' + MUTED + '"><tspan font-weight="700" fill="' + INK + '">PLANTA ESTRUCTURAL Y DE CIMENTACIÓN</tspan>  ·  ' + (losa ? 'losa de cimentación' : 'zapatas aisladas ' + esc(zap ? zap.sec : '')) + ' · columnas ' + r.col.s[0] + '×' + r.col.s[1] + ' cm · vigas ' + r.beam.s[0] + '×' + r.beam.s[1] + ' cm</text>');
    o.push(scaleBar(s), north(VW - 60, 52));
    return o.join('');
  }

  /* ---------- Croquis ---------- */
  function sketchSheet(ctx) {
    var c = ctx.croquis, o = [];
    o.push('<rect x="40" y="40" width="' + (VW - 80) + '" height="' + (VH - TB - 110) + '" fill="#F3F5F7"/>');
    o.push('<image href="' + c.img + '" x="50" y="50" width="' + (VW - 100) + '" height="' + (VH - TB - 130) + '" preserveAspectRatio="xMidYMid meet"/>');
    o.push('<text x="60" y="' + (VH - TB - 34) + '" font-size="11" fill="' + MUTED + '"><tspan font-weight="700" fill="' + INK + '">CROQUIS DE REFERENCIA</tspan>  ·  ' + esc(c.name) + (c.by ? ' · lectura: ' + esc(c.by) : '') + '</text>');
    return o.join('');
  }

  function photoSheet(c) {
    var o = [];
    o.push('<rect x="40" y="40" width="' + (VW - 80) + '" height="' + (VH - TB - 110) + '" fill="#F3F5F7"/>');
    o.push('<image href="' + c.img + '" x="50" y="50" width="' + (VW - 100) + '" height="' + (VH - TB - 130) + '" preserveAspectRatio="xMidYMid meet"/>');
    o.push('<text x="60" y="' + (VH - TB - 34) + '" font-size="11" fill="' + MUTED + '"><tspan font-weight="700" fill="' + INK + '">FACHADA EXISTENTE</tspan>  ·  ' + esc(c.name) + (c.by ? ' · lectura: ' + esc(c.by) : '') + '</text>');
    return o.join('');
  }

  /* ---------- API ---------- */
  function build(p, r, opts) {
    opts = opts || {};
    var levels = layoutLevels(p, r);
    var date = new Date().toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
    var ctx = { p: p, r: r, levels: levels, az: azoteaLevel(p, r), croquis: opts.croquis, styleName: opts.styleName || p.style };
    var meta = function (code, name, sub) { return { code: code, name: name, sub: sub, project: p.name, loc: r.city.name, date: date }; };
    var lvName = function (i) { return i === 0 ? 'Planta baja' : 'Nivel ' + i; };
    var sheets = [];
    if (opts.croquis) sheets.push({ code: 'A-00', name: 'Croquis de referencia', kind: 'img', render: function () { return frame(sketchSheet(ctx), meta('A-00', 'Croquis de referencia', 'Base para el anteproyecto')); } });
    sheets.push({ code: 'A-01', name: 'Planta de conjunto', kind: 'site', render: function () { return frame(siteSheet(ctx), meta('A-01', 'Planta de conjunto', 'Terreno ' + n1(PR.terreno && !hasSketch(p) && PR.terreno(p) ? PR.terreno(p).area : p.front * p.depth) + ' m²')); } });
    levels.forEach(function (lv, i) {
      sheets.push({ code: 'A-' + String(2 + i).padStart(2, '0'), name: 'Arquitectónica · ' + lvName(i), kind: 'plan', level: i, render: function (layers) { var c = 'A-' + String(2 + i).padStart(2, '0'); return frame(planSheet(ctx, i, layers || { arq: true, cot: true }), meta(c, 'Planta arquitectónica · ' + lvName(i), PR.tipoNombre(p) + ' · ' + n1(r.footprint) + ' m² por planta')); } });
    });
    var nA = 2 + levels.length;
    if (ctx.az) { var cAz = 'A-' + String(nA).padStart(2, '0'), pgS = r.energy && r.energy.pergolaSolar; nA++;
      sheets.push({ code: cAz, name: 'Planta de azotea', kind: 'azotea', render: function () { return frame(planSheet(ctx, 'az', { arq: true, cot: true }), meta(cAz, 'Planta de azotea', ctx.az.az.cuartos.map(function (c) { return c.n; }).concat(pgS ? ['pérgola solar'] : ctx.az.az.pergolas.length ? ['pérgola'] : []).join(' · ') || 'Azotea')); } }); }
    sheets.push({ code: 'A-' + String(nA).padStart(2, '0'), name: 'Fachada principal', kind: 'elev', render: function () { return frame(facadeSheet(ctx), meta('A-' + String(nA).padStart(2, '0'), 'Fachada principal', 'Alzado sur / a calle')); } });
    if (opts.fachadaDetalle) sheets.push({ code: 'A-FD', name: 'Fachada principal detallada', kind: 'elev', render: function () { return frame(fdSheet(opts.fachadaDetalle, opts.geo), meta('A-FD', 'Fachada principal detallada', 'Desarrollada desde foto · ' + opts.fachadaDetalle.name)); } });
    if (opts.fachadaFoto) sheets.push({ code: 'R-00', name: 'Fachada existente', kind: 'img', render: function () { return frame(photoSheet(opts.fachadaFoto), meta('R-00', 'Fachada existente', 'Base para la mejora de fachada')); } });
    if (opts.fachada) sheets.push({ code: 'R-01', name: 'Fachada mejorada', kind: 'render', render: function () { return frame(fxSheet(opts.fachada), meta('R-01', 'Fachada mejorada · render', 'Estilo ' + opts.fachada.name.toLowerCase())); } });
    sheets.push({ code: 'A-' + String(nA + 1).padStart(2, '0'), name: 'Corte longitudinal', kind: 'sect', render: function () { return frame(sectionSheet(ctx), meta('A-' + String(nA + 1).padStart(2, '0'), 'Corte longitudinal A-A\'', 'Niveles y alturas')); } });
    sheets.push({ code: 'E-01', name: 'Estructural y cimentación', kind: 'struct', render: function () { return frame(structSheet(ctx), meta('E-01', 'Estructural y cimentación', 'Prediseño · ' + r.city.zone)); } });
    levels.forEach(function (lv, i) {
      var c1 = 'IE-' + String(1 + i).padStart(2, '0'), c2 = 'IH-' + String(1 + i).padStart(2, '0');
      sheets.push({ code: c1, name: 'Eléctrica · ' + lvName(i), kind: 'inst', level: i, render: function () { return frame(planSheet(ctx, i, { ele: true, cot: false }), meta(c1, 'Instalación eléctrica · ' + lvName(i), 'Alumbrado y contactos')); } });
      sheets.push({ code: c2, name: 'Hidrosanitaria · ' + lvName(i), kind: 'inst', level: i, render: function () { return frame(planSheet(ctx, i, { hid: true, cot: false }), meta(c2, 'Instalación hidrosanitaria · ' + lvName(i), 'Agua fría y drenaje')); } });
    });
    if (r.energy) sheets.push({ code: 'FV-01', name: 'Azotea · sistema solar', kind: 'fv', render: function () { return frame(energySheet(ctx), meta('FV-01', 'Azotea y sistema fotovoltaico', r.energy.kwp ? n2(r.energy.kwp) + ' kWp · ' + r.energy.panels + ' módulos' : 'Movilidad eléctrica y respaldo')); } });
    if (r.energy && r.energy.fv) sheets.push({ code: 'FV-02', name: 'Unifilar fotovoltaico', kind: 'uni', render: function () { return frame(fvUnifilar(ctx), meta('FV-02', 'Diagrama unifilar fotovoltaico', n2(r.energy.kwp) + ' kWp · ' + r.energy.fv.nInv + ' inversor(es) · ' + r.energy.fv.fases)); } });
    if (opts.unifilar) sheets.push({ code: 'IE-U', name: 'Diagrama unifilar', kind: 'uni', render: function () { return frame('<g transform="translate(60 40)">' + opts.unifilar().replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '') + '</g>', meta('IE-U', 'Diagrama unifilar', 'Tablero general')); } });
    var info = levels.map(function (lv) { return lv.cells.map(function (c) { return { n: c.n, k: c.k, m2: c.m2, unit: !!c.unit, id: c.id }; }); });
    return { sheets: sheets, levels: levels, azotea: ctx.az, info: info };
  }
  // Cajones que caben en superficie (remetimiento frontal) y dentro de planta baja
  function parkingCapacity(p, r) {
    var rear = p.depth * 0.03, setback = p.depth - r.D - rear, surf = setback >= 5 ? Math.floor((p.front - 1) / 2.5) : 0;
    return { surface: surf };
  }
  window.RinovaPlanos = { build: build, parkingCapacity: parkingCapacity, parkingPlan: parkingPlan, parkingLevel: parkingLevel, heights: heights, layoutLevels: layoutLevels, azoteaLevel: azoteaLevel, hasSketch: hasSketch, wallSegments: wallSegments, siteSheet: function (p, r) { return siteSheet({ p: p, r: r, az: azoteaLevel(p, r) }); }, frame: frame, VW: VW, VH: VH, TB: TB };
})();
