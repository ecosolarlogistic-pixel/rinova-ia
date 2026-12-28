/* RINOVAIA — Datos del proyecto: ubicación (estado → ciudad), tipo de inmueble, programa arquitectónico
   y análisis experto con reglas de arquitecto. Corre en el navegador y no depende de la red.
   Los valores sísmicos, de suelo y de costo son aproximaciones preliminares por región; en producción
   se sustituyen por el estudio de mecánica de suelos y el reglamento municipal del predio. */
(function () {
  'use strict';

  /* ---------- Ubicación ----------
     c: coeficiente sísmico aproximado · q: capacidad de suelo (kPa) · f: factor de costo regional · w: factor de viento.
     Cada ciudad: [nombre, latitud, {ajustes opcionales}] */
  var ESTADOS = {
    ags: { n: 'Aguascalientes', a: 'Ags.', c: 0.10, q: 180, f: 0.98, w: 0.8, cities: [['Aguascalientes', 21.88], ['Jesús María', 21.96], ['Calvillo', 21.85]] },
    bc: { n: 'Baja California', a: 'B.C.', c: 0.32, q: 150, f: 1.06, w: 1.0, cities: [['Tijuana', 32.52], ['Mexicali', 32.62], ['Ensenada', 31.87], ['Playas de Rosarito', 32.36], ['Tecate', 32.57]] },
    bcs: { n: 'Baja California Sur', a: 'B.C.S.', c: 0.16, q: 160, f: 1.12, w: 1.5, cities: [['La Paz', 24.14], ['San José del Cabo', 23.06], ['Cabo San Lucas', 22.89], ['Loreto', 26.01]] },
    camp: { n: 'Campeche', a: 'Camp.', c: 0.06, q: 180, f: 0.95, w: 1.3, cities: [['Campeche', 19.85], ['Ciudad del Carmen', 18.65], ['Champotón', 19.35]] },
    chis: { n: 'Chiapas', a: 'Chis.', c: 0.38, q: 150, f: 0.93, w: 0.9, cities: [['Tuxtla Gutiérrez', 16.75], ['Tapachula', 14.91, { c: 0.45 }], ['San Cristóbal de las Casas', 16.74], ['Comitán', 16.25]] },
    chih: { n: 'Chihuahua', a: 'Chih.', c: 0.08, q: 200, f: 1.0, w: 1.0, cities: [['Chihuahua', 28.63], ['Ciudad Juárez', 31.69], ['Delicias', 28.19], ['Hidalgo del Parral', 26.93]] },
    cdmx: { n: 'Ciudad de México', a: 'CDMX', c: 0.32, q: 120, f: 1.08, w: 0.9, cities: [
      ['Cuauhtémoc', 19.43, { c: 0.40, q: 60, soil: 'lago' }], ['Benito Juárez', 19.37, { c: 0.40, q: 60, soil: 'lago' }],
      ['Miguel Hidalgo', 19.43, { c: 0.32, q: 120, soil: 'transición' }], ['Coyoacán', 19.35, { c: 0.36, q: 90, soil: 'transición' }],
      ['Álvaro Obregón', 19.36, { c: 0.24, q: 200, soil: 'lomas' }], ['Cuajimalpa', 19.36, { c: 0.24, q: 220, soil: 'lomas', f: 1.12 }],
      ['Tlalpan', 19.29, { c: 0.24, q: 200, soil: 'lomas' }], ['Iztapalapa', 19.36, { c: 0.40, q: 50, soil: 'lago', f: 1.0 }],
      ['Gustavo A. Madero', 19.48, { c: 0.40, q: 60, soil: 'lago', f: 1.0 }], ['Azcapotzalco', 19.48, { c: 0.36, q: 80, soil: 'transición' }],
      ['Xochimilco', 19.26, { c: 0.40, q: 45, soil: 'lago', f: 1.0 }]] },
    coah: { n: 'Coahuila', a: 'Coah.', c: 0.08, q: 200, f: 1.0, w: 1.0, cities: [['Saltillo', 25.42], ['Torreón', 25.54], ['Monclova', 26.91], ['Piedras Negras', 28.70]] },
    col: { n: 'Colima', a: 'Col.', c: 0.45, q: 150, f: 0.96, w: 1.3, cities: [['Colima', 19.24], ['Manzanillo', 19.05], ['Villa de Álvarez', 19.27], ['Tecomán', 18.91]] },
    dgo: { n: 'Durango', a: 'Dgo.', c: 0.08, q: 200, f: 0.95, w: 0.9, cities: [['Durango', 24.02], ['Gómez Palacio', 25.57], ['Lerdo', 25.54]] },
    gto: { n: 'Guanajuato', a: 'Gto.', c: 0.16, q: 170, f: 1.0, w: 0.8, cities: [['León', 21.12], ['Guanajuato', 21.02], ['Irapuato', 20.67], ['Celaya', 20.52], ['San Miguel de Allende', 20.91, { f: 1.08 }]] },
    gro: { n: 'Guerrero', a: 'Gro.', c: 0.45, q: 140, f: 0.98, w: 1.3, cities: [['Acapulco', 16.85, { f: 1.05 }], ['Chilpancingo', 17.55], ['Zihuatanejo', 17.64, { f: 1.05 }], ['Taxco', 18.56, { c: 0.32 }], ['Iguala', 18.34, { c: 0.32 }]] },
    hgo: { n: 'Hidalgo', a: 'Hgo.', c: 0.16, q: 170, f: 0.96, w: 0.8, cities: [['Pachuca', 20.10], ['Mineral de la Reforma', 20.07], ['Tulancingo', 20.08], ['Tula de Allende', 20.05]] },
    jal: { n: 'Jalisco', a: 'Jal.', c: 0.32, q: 160, f: 1.0, w: 0.8, cities: [['Guadalajara', 20.67], ['Zapopan', 20.72, { f: 1.04 }], ['San Pedro Tlaquepaque', 20.64], ['Tonalá', 20.62], ['Tlajomulco de Zúñiga', 20.47], ['Puerto Vallarta', 20.65, { f: 1.08, w: 1.3 }], ['Lagos de Moreno', 21.36, { c: 0.16 }]] },
    mex: { n: 'Estado de México', a: 'Edo. Méx.', c: 0.24, q: 160, f: 1.02, w: 0.8, cities: [['Toluca', 19.29], ['Metepec', 19.25], ['Naucalpan', 19.48], ['Huixquilucan', 19.36, { f: 1.10 }], ['Tlalnepantla', 19.54], ['Atizapán de Zaragoza', 19.56], ['Ecatepec', 19.60, { c: 0.36, q: 70, soil: 'lago' }], ['Nezahualcóyotl', 19.40, { c: 0.40, q: 50, soil: 'lago' }]] },
    mich: { n: 'Michoacán', a: 'Mich.', c: 0.28, q: 160, f: 0.95, w: 0.8, cities: [['Morelia', 19.70], ['Uruapan', 19.42], ['Zamora', 19.98], ['Lázaro Cárdenas', 17.96, { c: 0.45, w: 1.2 }]] },
    mor: { n: 'Morelos', a: 'Mor.', c: 0.30, q: 170, f: 0.99, w: 0.8, cities: [['Cuernavaca', 18.92], ['Jiutepec', 18.88], ['Cuautla', 18.81], ['Temixco', 18.85]] },
    nay: { n: 'Nayarit', a: 'Nay.', c: 0.30, q: 150, f: 0.97, w: 1.1, cities: [['Tepic', 21.50], ['Bahía de Banderas', 20.70, { f: 1.08, w: 1.3 }], ['Compostela', 21.24]] },
    nl: { n: 'Nuevo León', a: 'N.L.', c: 0.16, q: 200, f: 1.04, w: 1.0, cities: [['Monterrey', 25.69], ['San Pedro Garza García', 25.66, { f: 1.12 }], ['San Nicolás de los Garza', 25.75], ['Guadalupe', 25.68], ['Apodaca', 25.78], ['Santa Catarina', 25.67], ['García', 25.81]] },
    oax: { n: 'Oaxaca', a: 'Oax.', c: 0.45, q: 150, f: 0.94, w: 1.1, cities: [['Oaxaca de Juárez', 17.06], ['Salina Cruz', 16.17], ['Santa María Huatulco', 15.77, { f: 1.04 }], ['Puerto Escondido', 15.86, { f: 1.04 }], ['Juchitán', 16.43]] },
    pue: { n: 'Puebla', a: 'Pue.', c: 0.36, q: 140, f: 0.96, w: 0.8, cities: [['Puebla', 19.04], ['San Andrés Cholula', 19.05, { f: 1.02 }], ['Tehuacán', 18.46], ['Atlixco', 18.91]] },
    qro: { n: 'Querétaro', a: 'Qro.', c: 0.18, q: 180, f: 1.0, w: 0.8, cities: [['Querétaro', 20.59], ['Corregidora', 20.54], ['El Marqués', 20.62], ['San Juan del Río', 20.39]] },
    qroo: { n: 'Quintana Roo', a: 'Q. Roo', c: 0.08, q: 120, f: 1.12, w: 1.6, cities: [['Cancún', 21.16], ['Playa del Carmen', 20.63], ['Tulum', 20.21], ['Cozumel', 20.51], ['Chetumal', 18.50, { f: 1.0 }]] },
    slp: { n: 'San Luis Potosí', a: 'S.L.P.', c: 0.10, q: 190, f: 0.96, w: 0.9, cities: [['San Luis Potosí', 22.15], ['Soledad de Graciano Sánchez', 22.18], ['Ciudad Valles', 21.99], ['Matehuala', 23.65]] },
    sin: { n: 'Sinaloa', a: 'Sin.', c: 0.20, q: 150, f: 0.98, w: 1.2, cities: [['Culiacán', 24.80], ['Mazatlán', 23.25, { f: 1.05, w: 1.4 }], ['Los Mochis', 25.79]] },
    son: { n: 'Sonora', a: 'Son.', c: 0.16, q: 190, f: 1.0, w: 1.0, cities: [['Hermosillo', 29.07], ['Ciudad Obregón', 27.49], ['Nogales', 31.31], ['Guaymas', 27.92], ['Puerto Peñasco', 31.32]] },
    tab: { n: 'Tabasco', a: 'Tab.', c: 0.14, q: 80, f: 0.97, w: 1.1, cities: [['Villahermosa', 17.99], ['Cárdenas', 18.00], ['Comalcalco', 18.26], ['Paraíso', 18.40]] },
    tamps: { n: 'Tamaulipas', a: 'Tamps.', c: 0.08, q: 170, f: 0.98, w: 1.2, cities: [['Reynosa', 26.09], ['Matamoros', 25.87], ['Nuevo Laredo', 27.48], ['Tampico', 22.25, { w: 1.4, q: 120 }], ['Ciudad Victoria', 23.74]] },
    tlax: { n: 'Tlaxcala', a: 'Tlax.', c: 0.20, q: 160, f: 0.94, w: 0.8, cities: [['Tlaxcala', 19.32], ['Apizaco', 19.41], ['Huamantla', 19.31]] },
    ver: { n: 'Veracruz', a: 'Ver.', c: 0.24, q: 120, f: 0.98, w: 1.3, cities: [['Veracruz', 19.17], ['Boca del Río', 19.10, { f: 1.04 }], ['Xalapa', 19.54, { w: 0.9, q: 160 }], ['Coatzacoalcos', 18.14], ['Córdoba', 18.88, { w: 0.9 }], ['Poza Rica', 20.53]] },
    yuc: { n: 'Yucatán', a: 'Yuc.', c: 0.08, q: 220, f: 0.97, w: 1.2, cities: [['Mérida', 20.97], ['Progreso', 21.28, { w: 1.4 }], ['Valladolid', 20.69], ['Tizimín', 21.14]] },
    zac: { n: 'Zacatecas', a: 'Zac.', c: 0.10, q: 200, f: 0.94, w: 0.9, cities: [['Zacatecas', 22.77], ['Fresnillo', 23.17], ['Guadalupe', 22.75]] }
  };
  function slug(s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  Object.keys(ESTADOS).forEach(function (k) {
    ESTADOS[k].cities = ESTADOS[k].cities.map(function (c) { return { id: slug(c[0]), n: c[0], lat: c[1], o: c[2] || {} }; });
  });
  // Claves de la versión anterior (una sola lista de ciudades)
  var LEGACY = { cdmx: ['cdmx', 'cuauhtemoc'], gdl: ['jal', 'guadalajara'], mty: ['nl', 'monterrey'], pue: ['pue', 'puebla'], qro: ['qro', 'queretaro'], mid: ['yuc', 'merida'], cun: ['qroo', 'cancun'] };

  function zoneText(c, q, w, soil) {
    var z = c < 0.12 ? 'Muy baja' : c < 0.2 ? 'Baja' : c < 0.34 ? 'Media' : c < 0.42 ? 'Alta' : 'Muy alta';
    if (soil === 'lago' || q <= 80) z += ' · suelo blando';
    if (w >= 1.4) z += ' · huracanes';
    return z;
  }
  function loc(state, city) {
    var e = ESTADOS[state] || ESTADOS.cdmx;
    var ci = e.cities.filter(function (x) { return x.id === city; })[0] || e.cities[0];
    var c = ci.o.c != null ? ci.o.c : e.c, q = ci.o.q != null ? ci.o.q : e.q, w = ci.o.w != null ? ci.o.w : e.w;
    return { id: ci.id, state: state in ESTADOS ? state : 'cdmx', stateName: e.n, name: ci.n + ', ' + e.a, short: ci.n, lat: ci.lat,
      c: c, q: q, f: ci.o.f != null ? ci.o.f : e.f, wind: w, soil: ci.o.soil || (q <= 80 ? 'blando' : 'firme'), zone: zoneText(c, q, w, ci.o.soil) };
  }
  function normalizeLoc(p) {
    if (LEGACY[p.city] && !p.state) { p.state = LEGACY[p.city][0]; p.city = LEGACY[p.city][1]; }
    if (!ESTADOS[p.state]) p.state = 'cdmx';
    var e = ESTADOS[p.state];
    if (!e.cities.some(function (c) { return c.id === p.city; })) p.city = e.cities[0].id;
    return p;
  }

  /* ---------- Tipos de inmueble ---------- */
  var TIPOS = {
    casa: { n: 'Casa', use: 'res', unitsLabel: null },
    deptos: { n: 'Departamentos', use: 'res', unitsLabel: 'Departamentos por piso', unitsMax: 8 },
    comercial: { n: 'Centro comercial', use: 'com', unitsLabel: 'Locales por piso', unitsMax: 24 },
    bodega: { n: 'Bodega', use: 'ind', unitsLabel: 'Andenes de carga', unitsMax: 12 },
    iglesia: { n: 'Iglesia', use: 'com', unitsLabel: 'Capillas laterales', unitsMax: 12 },
    hotel: { n: 'Hotel', use: 'com', unitsLabel: 'Habitaciones por piso', unitsMax: 40 },
    // Tipos con programa propio. costF: factor de costo por m² · alturas: [PB, demás niveles] en m · m2Cajon: m² construidos
    // por cajón exigido · kwhM2: consumo eléctrico mensual por m² · estilo: estilo de fachada sugerido · lead: nombre en la presentación
    oficinas: { n: 'Oficinas', use: 'com', unitsLabel: 'Oficinas por piso', unitsMax: 16, unitsMin: 1, costF: 1.08, alturas: [4.2, 3.6], m2Cajon: 30, kwhM2: 4.5, estilo: 'contemporaneo', lead: 'Edificio de oficinas',
      nota: function (p) { return Math.max(1, p.units) * Math.max(1, p.floors - (p.floors > 1 ? 1 : 0)) + ' oficinas con núcleo de escalera y elevador, sala de juntas y cocineta por piso; prever cuarto de datos (site) y piso técnico o plafón registrable para cableado.'; } },
    escuela: { n: 'Escuela', use: 'com', unitsLabel: 'Aulas por piso', unitsMax: 16, unitsMin: 2, floorsMax: 4, costF: 1.04, alturas: [3.8, 3.6], m2Cajon: 60, kwhM2: 1.8, estilo: 'contemporaneo', lead: 'Escuela',
      nota: function (p) { return Math.max(1, p.units) * p.floors + ' aulas de ~56 m² (1.4 m² por alumno), dirección, biblioteca y sanitarios por nivel; la normativa educativa pide escaleras de 1.80 m mínimo, patio cívico y salidas de emergencia.'; } },
    clinica: { n: 'Clínica / hospital', use: 'com', unitsLabel: 'Consultorios por piso', unitsMax: 30, unitsMin: 2, costF: 1.35, alturas: [4.5, 4.0], m2Cajon: 40, kwhM2: 6.5, estilo: 'contemporaneo', lead: 'Clínica',
      nota: function (p) { return Math.max(1, p.units) * p.floors + ' consultorios de ~16 m², urgencias, laboratorio, imagenología y farmacia; aplica la NOM-016-SSA3 (infraestructura de hospitales): elevador camillero, pasillos de 2.40 m, planta de emergencia y manejo de RPBI.'; } },
    restaurante: { n: 'Restaurante', use: 'com', unitsLabel: 'Mesas', unitsMax: 80, unitsMin: 6, floorsMax: 3, costF: 1.12, alturas: [4.0, 3.4], m2Cajon: 10, kwhM2: 9, estilo: 'contemporaneo', lead: 'Restaurante',
      nota: function (p) { return Math.max(1, p.units) + ' mesas (~' + Math.max(1, p.units) * 4 + ' comensales) con cocina de ~35 % del comedor, cámara fría, lavado de loza y sanitarios separados; prever trampa de grasas, campana con extracción y gas estacionario o natural.'; } },
    gimnasio: { n: 'Gimnasio', use: 'com', unitsLabel: 'Salones de clases', unitsMax: 8, unitsMin: 1, floorsMax: 3, costF: 1.06, alturas: [5.0, 4.0], m2Cajon: 25, kwhM2: 5, estilo: 'contemporaneo', lead: 'Gimnasio',
      nota: function (p) { return 'Área de pesas, cardio, ' + Math.max(1, p.units) + ' salón(es) de clases y vestidores con regaderas; la losa del área de pesas se calcula para 500 kg/m² y conviene piso de hule de 15 mm y aislamiento acústico.'; } },
    mixto: { n: 'Usos mixtos', use: 'com', unitsLabel: 'Departamentos por piso', unitsMax: 8, unitsMin: 1, floorsMin: 2, res: true, porUnidad: true, costF: 1.02, alturas: [4.5, 2.9], estilo: 'contemporaneo', lead: 'Edificio de usos mixtos',
      nota: function (p) { return 'Comercio en planta baja y ' + Math.max(1, p.units) * Math.max(1, p.floors - 1) + ' departamentos arriba, con accesos separados para vivienda y comercio; el uso de suelo debe permitir habitacional mixto (HM).'; } }
  };
  /* Tipos propios que agrega el usuario («Otro / agregar tipo»): cada uno se planea como uno de los tipos base
     (programa, estructura, instalaciones y costos) y en pantalla y láminas se muestra con su propio nombre.
     El proyecto guarda p.type = tipo base y p.tipoPropio = { id, n }. La lista vive en el navegador. */
  var TKEY = 'rinova.tiposPropios';
  function tiposPropios() {
    var L = [];
    try { L = JSON.parse(localStorage.getItem(TKEY) || '[]'); } catch (e) { }
    return (Array.isArray(L) ? L : []).filter(function (t) { return t && t.id && t.n && TIPOS[t.base]; });
  }
  function slugTipo(n) { return 'x-' + String(n).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30); }
  function agregarTipo(n, base) {
    n = String(n || '').trim().replace(/\s+/g, ' ').slice(0, 40); if (!n || !TIPOS[base]) return null;
    var L = tiposPropios(), id = slugTipo(n), t = L.filter(function (x) { return x.id === id; })[0];
    if (t) { t.n = n; t.base = base; } else { t = { id: id, n: n, base: base }; L.push(t); }
    try { localStorage.setItem(TKEY, JSON.stringify(L)); } catch (e) { }
    return t;
  }
  function quitarTipo(id) { try { localStorage.setItem(TKEY, JSON.stringify(tiposPropios().filter(function (x) { return x.id !== id; }))); } catch (e) { } }
  // Nombre del tipo de inmueble para mostrar (el propio si el usuario lo agregó)
  function tipoNombre(p) { return p && p.tipoPropio && p.tipoPropio.n ? String(p.tipoPropio.n) : (TIPOS[p && p.type] || TIPOS.casa).n; }
  // Opciones de «Se planea como» para un tipo propio: todos los tipos base
  function tipoBaseOptions() { return Object.keys(TIPOS).map(function (k) { return '<option value="' + k + '">' + TIPOS[k].n + '</option>'; }).join(''); }
  // Opciones del select de tipo: base + iglesia/hotel + propios (+ «Otro / agregar tipo…» si se pide)
  function tipoOptions(withAdd) {
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var h = Object.keys(TIPOS).map(function (k) { return '<option value="' + k + '">' + esc(TIPOS[k].n) + '</option>'; }).join('');
    var L = tiposPropios();
    if (L.length) h += '<optgroup label="Tus tipos">' + L.map(function (t) { return '<option value="' + esc(t.id) + '">' + esc(t.n) + '</option>'; }).join('') + '</optgroup>';
    if (withAdd) h += '<option value="__nuevo">Otro / agregar tipo…</option>';
    return h;
  }
  var DISTRIBUCION = {
    abierto: 'Concepto abierto (sala, comedor y cocina integrados)',
    tradicional: 'Tradicional (espacios separados)',
    'rec-pb': 'Con recámara en planta baja',
    'planta-libre': 'Planta libre (muros mínimos)'
  };
  var PISOS = {
    porcelanato: { n: 'Porcelanato', k: 0 }, marmol: { n: 'Mármol', k: 5 }, madera: { n: 'Madera de ingeniería', k: 3 },
    concreto: { n: 'Concreto pulido', k: -3 }, vinil: { n: 'Vinil / SPC', k: -2 }, epoxico: { n: 'Epóxico industrial', k: -1 }
  };

  /* ---------- Programa arquitectónico ----------
     Devuelve por nivel: { front: [espacios hacia la calle], back: [espacios al fondo] }.
     Cada espacio: { n: nombre, a: área objetivo m², k: clase (soc, rec, bano, serv, coch, circ, com, alm, ofi, depto) } */
  function R(n, a, k, extra) { var o = { n: n, a: a, k: k }; if (extra) for (var x in extra) o[x] = extra[x]; return o; }

  function deptoRooms(beds, baths, half, layout, p) {
    var rooms = [];
    if (layout === 'tradicional') { rooms.push(R('Sala', 16, 'soc', { id: 'd-sala' }), R('Comedor', 10, 'soc', { id: 'd-comedor' }), R('Cocina', 8, 'serv', { id: 'd-cocina' })); }
    else rooms.push(R('Estancia · comedor · cocina', 30 + beds * 2, 'soc', { id: 'd-estancia' }));
    for (var i = 0; i < beds; i++) rooms.push(R(i === 0 ? 'Rec. principal' : 'Recámara ' + (i + 1), i === 0 ? 14 : 10.5, 'rec', { id: 'd-rec-' + (i + 1) }));
    for (i = 0; i < baths; i++) rooms.push(R(i === 0 && beds > 1 ? 'Baño principal' : 'Baño', 5, 'bano', { id: 'd-bano-' + (i + 1) }));
    for (i = 0; i < half; i++) rooms.push(R('Medio baño', 2.6, 'bano', { id: 'd-medio-' + (i + 1) }));
    rooms.push(R('Lavado', 3.5, 'serv', { id: 'd-lavado' }));
    if (p) rooms.forEach(function (r) { applyRoom(r, p); });
    return rooms;
  }
  function deptoArea(p) { return deptoRooms(p.beds, p.baths, p.halfBaths, p.layout, p).reduce(function (s, r) { return s + r.a; }, 0) * 1.12; }

  /* ---------- Configuración por espacio (p.rooms), espacios agregados (p.extra) y jardín (p.garden) ----------
     p.rooms[id] = { a: m², n: nombre / etiqueta, x: [equipamiento] }  ·  p.extra = [{ id, n, a, k, lvl }]  ·  p.garden = [{ k, w, d }] */
  var EQUIPO = {
    tina: { n: 'Tina', a: 2.2, k: ['rec', 'bano'], cost: 28000 },
    jacuzzi: { n: 'Jacuzzi', a: 4, k: ['rec', 'bano'], cost: 78000, kw: 3, wet: true },
    regadera: { n: 'Regadera doble', a: 1, k: ['bano'], cost: 14000 },
    lavabo2: { n: 'Doble lavabo', a: 1, k: ['bano'], cost: 12000 },
    vestidor: { n: 'Clóset vestidor', a: 4, k: ['rec'], cost: 32000 },
    escritorio: { n: 'Escritorio', a: 2, k: ['rec', 'soc'], cost: 9000 },
    estar: { n: 'Sala de estar', a: 5, k: ['rec'], cost: 18000 },
    chimenea: { n: 'Chimenea', a: 1, k: ['rec', 'soc'], cost: 45000 },
    bar: { n: 'Bar', a: 3, k: ['soc'], cost: 35000 },
    cava: { n: 'Cava', a: 2, k: ['soc'], cost: 40000 },
    isla: { n: 'Isla', a: 3, k: ['cocina'], cost: 38000 },
    desayunador: { n: 'Desayunador', a: 3, k: ['cocina'], cost: 16000 }
  };
  EQUIPO.tina.wet = true;
  var JARDIN = {
    alberca: { n: 'Alberca', w: 8, d: 4, perM2: 9500, kw: 1.5, edit: true },
    chapoteadero: { n: 'Chapoteadero', w: 3, d: 2.5, perM2: 7500, kw: 0.5, edit: true },
    jacuzziExt: { n: 'Jacuzzi exterior', w: 2.4, d: 2.4, cost: 95000, kw: 3 },
    palapa: { n: 'Palapa', w: 4, d: 4, perM2: 4500, edit: true },
    asador: { n: 'Asador', w: 3, d: 1.2, cost: 45000, edit: true },
    fuente: { n: 'Fuente', w: 2, d: 2, cost: 35000, kw: 0.4 },
    espejo: { n: 'Espejo de agua', w: 5, d: 1.5, perM2: 6000, kw: 0.4, edit: true },
    fogatero: { n: 'Fogatero', w: 2.4, d: 2.4, cost: 18000 },
    pergola: { n: 'Pérgola', w: 4, d: 3, perM2: 3800, edit: true },
    juegos: { n: 'Área de juegos', w: 4, d: 4, cost: 40000, edit: true },
    huerto: { n: 'Huerto', w: 3, d: 2, perM2: 1500, edit: true }
  };
  var ESPACIOS = { // espacios que se pueden agregar
    estudio: { n: 'Estudio', a: 10, k: 'soc' }, tv: { n: 'Cuarto de TV', a: 14, k: 'soc' }, gimnasio: { n: 'Gimnasio', a: 16, k: 'soc' },
    juegos: { n: 'Cuarto de juegos', a: 14, k: 'soc' }, cine: { n: 'Sala de cine', a: 20, k: 'soc' }, biblioteca: { n: 'Biblioteca', a: 12, k: 'soc' },
    visitas: { n: 'Recámara de visitas', a: 12, k: 'rec' }, servicio: { n: 'Cuarto de servicio', a: 9, k: 'rec' },
    bano: { n: 'Baño adicional', a: 4.5, k: 'bano' }, lavanderia: { n: 'Lavandería', a: 6, k: 'serv' }, bodega: { n: 'Bodega', a: 5, k: 'serv' },
    terraza: { n: 'Terraza', a: 14, k: 'ext' }
  };
  var ETIQUETAS = {
    rec: ['Recámara principal', 'Recámara de hijo', 'Recámara de hija', 'Recámara de hijos', 'Recámara de bebé', 'Recámara de visitas', 'Recámara de servicio', 'Estudio', 'Cuarto de TV', 'Cuarto de juegos', 'Gimnasio'],
    bano: ['Baño principal', 'Baño de hijos', 'Baño de visitas', 'Baño compartido', 'Medio baño'],
    soc: ['Sala', 'Comedor', 'Sala · comedor', 'Estancia familiar', 'Estudio', 'Cuarto de TV', 'Cuarto de juegos', 'Gimnasio', 'Biblioteca', 'Sala de cine', 'Terraza techada']
  };
  // Uso que se deduce del nombre (para el mobiliario de planos y recorrido)
  function useOf(n, k) {
    n = String(n || '').toLowerCase();
    if (/principal/.test(n)) return 'principal';
    if (/estudio|oficina|biblioteca/.test(n)) return 'estudio';
    if (/gimnasio|gym/.test(n)) return 'gimnasio';
    if (/juegos/.test(n)) return 'juegos';
    if (/\btv\b|televisi|cine/.test(n)) return 'tv';
    if (/beb[eé]/.test(n)) return 'bebe';
    if (/hij[oa]s?|niñ/.test(n)) return 'hijos';
    if (/visita/.test(n)) return 'visitas';
    if (/servicio/.test(n) && k === 'rec') return 'servicio';
    return '';
  }
  function kindOfRoom(r) { return r.k === 'serv' && /Cocina/.test(r.n) ? 'cocina' : r.k; }
  function applyRoom(r, p) {
    var o = r.id && p.rooms && p.rooms[r.id];
    r.base = r.a;
    if (o) {
      if (o.a > 0) r.a = Math.max(1, Math.min(120, +o.a));
      if (o.n) r.n = String(o.n).slice(0, 40);
      if (o.x && o.x.length) r.fx = o.x.filter(function (x) { return EQUIPO[x]; });
    }
    r.use = useOf(r.n, r.k);
    return r;
  }
  function gardenItems(p) {
    if (p.type !== 'casa' || !Array.isArray(p.garden)) return [];
    return p.garden.filter(function (g) { return g && JARDIN[g.k]; }).map(function (g, i) {
      var J = JARDIN[g.k];
      return { i: i, k: g.k, n: J.n, w: Math.max(0.8, Math.min(30, +g.w || J.w)), d: Math.max(0.8, Math.min(30, +g.d || J.d)) };
    });
  }
  // Acomoda los elementos del jardín en filas dentro del patio posterior (ancho del terreno con 0.6 m de margen)
  function packGarden(items, yardW) {
    var GAP = 0.8, rows = [], row = null, y = 1.2, out = [];
    items.forEach(function (it) {
      var w = it.w, d = it.d;
      if (w > yardW && d <= yardW) { var t = w; w = d; d = t; }
      if (!row || row.x + w > yardW + 1e-6) { if (row) y += row.d + GAP; row = { y: y, x: 0, d: 0, items: [] }; rows.push(row); }
      var o = Object.assign({}, it, { w: w, d: d, x: row.x, y: row.y });
      row.items.push(o); row.x += w + GAP; row.d = Math.max(row.d, d); out.push(o);
    });
    rows.forEach(function (r) { var used = r.x - GAP, off = Math.max(0, (yardW - used) / 2); r.items.forEach(function (o) { o.x += off; o.y += (r.d - o.d) / 2; }); });
    var need = rows.length ? rows[rows.length - 1].y + rows[rows.length - 1].d + 0.8 : 0;
    return { items: out, need: need };
  }
  // Patio posterior: dónde queda la casa en el terreno y dónde va cada elemento del jardín.
  // x se mide desde el lindero izquierdo; y desde el muro posterior de la casa hacia el fondo del terreno.
  /* Medidas del terreno capturadas en la ficha cuando no hay planos (p.ficha.terreno): forma, linderos,
     superficie de escrituras, orientación y restricciones. Devuelve el área real y el rectángulo útil para desplantar. */
  function terreno(p) {
    var t = p && p.ficha && p.ficha.terreno; if (!t || !(p.front > 0 && p.depth > 0)) return null;
    var irr = t.forma === 'irreg', fr = p.front, izq = p.depth, der = irr && t.der > 0 ? t.der : izq, back = irr && t.back > 0 ? t.back : fr;
    var rf = t.rf > 0 ? t.rf : 0, rb = t.rb > 0 ? t.rb : 0, rl = t.rl > 0 ? t.rl : 0;
    return { irr: irr, fr: fr, izq: izq, der: der, back: back, area: irr ? (fr + back) / 2 * (izq + der) / 2 : fr * izq,
      W: Math.max(4, Math.min(fr, back) - 2 * rl), D: Math.max(5, Math.min(izq, der) - rf - rb), rf: rf, rb: rb, rl: rl, sup: t.sup > 0 ? t.sup : null, rumbo: t.rumbo != null && isFinite(t.rumbo) ? +t.rumbo : null };
  }
  function siteYard(p, r) {
    var items = gardenItems(p), free = Math.max(0, p.depth - r.D);
    if (!items.length) return null;
    var yardW = Math.max(2, p.front - 1.2), pk = packGarden(items, yardW);
    var front = Math.max(Math.min(3, free * 0.35), free - pk.need - 0.4), rear = free - front;
    pk.items.forEach(function (o) { o.x += 0.6; o.out = o.y + o.d > rear - 0.3 + 1e-6; });
    return { items: pk.items, need: pk.need, front: front, rear: rear, fits: pk.need <= rear + 1e-6 };
  }
  function gardenNeed(p) { var it = gardenItems(p); return it.length ? packGarden(it, Math.max(2, p.front - 1.2)).need : 0; }
  // Costo y carga eléctrica de equipamiento y amenidades
  function amenities(p, f) {
    var list = [], kw = [];
    gardenItems(p).forEach(function (g) {
      var J = JARDIN[g.k], c = J.perM2 ? J.perM2 * g.w * g.d : J.cost;
      list.push({ n: J.n, v: c * f }); if (J.kw) kw.push({ use: (g.k === 'alberca' || g.k === 'chapoteadero' ? 'Bomba y filtro · ' : 'Bomba · ') + J.n, br: J.kw >= 3 ? '2P-30A' : '2P-20A', kw: J.kw });
    });
    program(p).forEach(function (lv) { lv.front.concat(lv.back).forEach(function (r) { (r.fx || []).forEach(function (x) { var Q = EQUIPO[x]; list.push({ n: Q.n + ' · ' + r.n, v: Q.cost * f }); if (Q.kw) kw.push({ use: Q.n + ' · ' + r.n, br: '2P-30A', kw: Q.kw }); }); }); });
    if (p.type === 'deptos') deptoRooms(p.beds, p.baths, p.halfBaths, p.layout, p).forEach(function (r) { (r.fx || []).forEach(function (x) { list.push({ n: EQUIPO[x].n + ' · ' + r.n + ' (por depto)', v: EQUIPO[x].cost * f * Math.max(1, p.units) * Math.max(1, p.floors - 1) }); }); });
    return { list: list, total: list.reduce(function (s, x) { return s + x.v; }, 0), circ: kw };
  }

  /* Planta baja de estacionamiento (edificios de departamentos u oficinas y gimnasios): la ficha pregunta si la
     primera planta es de estacionamiento; si sí, ese nivel se genera con cajones, circulación vehicular, entrada
     vehicular y acceso peatonal (RinovaPlanos.parkingPlan) y el programa del edificio queda en los niveles de arriba.
     p.pbEstac = true · p.pbAccV / p.pbAccP = 'izq' | 'centro' | 'der' (entrada vehicular y peatonal sobre el frente). */
  var PB_ESTAC_TIPOS = ['deptos', 'oficinas', 'gimnasio'];
  function pbEstacTipo(t) { return PB_ESTAC_TIPOS.indexOf(t) > -1; }
  function pbEstac(p) { return !!(p && p.pbEstac && pbEstacTipo(p.type) && (p.floors | 0) >= 2); }
  var LADOS = { izq: 'Izquierda', centro: 'Centro', der: 'Derecha' };
  function program(p) {
    if (pbEstac(p)) {
      var pk = { front: [], back: [], note: 'Estacionamiento en planta baja', parking: true }, up;
      if (p.type === 'gimnasio') {
        // el gimnasio completo sube un nivel: recepción, pesas, cardio y vestidores quedan en el primer nivel
        up = program(Object.assign({}, p, { floors: Math.max(1, (p.floors | 0) - 1), pbEstac: false }));
        if (!up[0].front.concat(up[0].back).some(function (x) { return /^Escalera/.test(x.n); })) up[0].back.push(R('Escalera', 10, 'circ'));
        return [pk].concat(up);
      }
      up = program(Object.assign({}, p, { pbEstac: false }));
      up[0] = pk; // vestíbulo, escalera y servicios se dibujan dentro del estacionamiento
      return up;
    }
    var F = Math.max(1, p.floors), lv = [], i, t = p.type || 'casa';
    var beds = Math.max(0, p.beds | 0), baths = Math.max(0, p.baths | 0), half = Math.max(0, p.halfBaths | 0), park = Math.max(0, p.parking | 0);
    var units = Math.max(1, p.units | 0);
    for (i = 0; i < F; i++) lv.push({ front: [], back: [], note: '' });

    if (t === 'casa') {
      var stair = F > 1;
      var bedsPB = F === 1 ? beds : (p.layout === 'rec-pb' ? Math.min(1, beds) : 0);
      var bathsPB = F === 1 ? baths : (bedsPB ? 1 : 0);
      var halfPB = Math.min(half, 1), halfUp = half - halfPB;
      var pb = lv[0];
      if (park > 0) pb.front.push(R('Cochera', Math.min(park, 3) * 15, 'coch', { cars: Math.min(park, 3), id: 'cochera' }));
      if (p.layout === 'abierto' || p.layout === 'planta-libre') pb.front.push(R('Sala · comedor', 34, 'soc', { id: 'sala-comedor' }), R('Cocina abierta', 14, 'serv', { id: 'cocina' }));
      else pb.front.push(R('Sala', 22, 'soc', { id: 'sala' }), R('Comedor', 15, 'soc', { id: 'comedor' }));
      if (!(p.layout === 'abierto' || p.layout === 'planta-libre')) pb.back.push(R('Cocina', 13, 'serv', { id: 'cocina' }));
      if (stair) pb.back.push(R('Escalera', 9, 'circ', { id: 'escalera-0' }));
      for (i = 0; i < halfPB; i++) pb.back.push(R('Medio baño', 3, 'bano', { id: 'medio-' + (i + 1) }));
      for (i = 0; i < bedsPB; i++) pb.back.push(R(F === 1 && i === 0 ? 'Recámara principal' : 'Recámara ' + (i + 1), F === 1 && i === 0 ? 16 : 12, 'rec', { id: 'rec-' + (i + 1) }));
      for (i = 0; i < bathsPB; i++) pb.back.push(R(F === 1 && i === 0 ? 'Baño principal' : 'Baño ' + (i + 1), i === 0 && F === 1 ? 7 : 5, 'bano', { id: 'bano-' + (i + 1) }));
      pb.back.push(R('Patio de servicio', 7, 'serv', { id: 'patio' }));
      if (F === 1) { pb.back.push(R('Estudio', 9, 'soc', { id: 'estudio' })); }
      else {
        // Reparte recámaras, baños y medios baños restantes entre los niveles superiores
        var restB = beds - bedsPB, restBa = baths - bathsPB, upper = F - 1, bi = bedsPB, bai = bathsPB;
        for (var l = 1; l < F; l++) {
          var nb = Math.ceil(restB / (upper - l + 1)), nba = Math.ceil(restBa / (upper - l + 1)), lvl = lv[l];
          lvl.back.push(R('Escalera', 9, 'circ', { id: 'escalera-' + l }));
          for (i = 0; i < nb; i++) {
            bi++;
            var main = bi === 1 || (bi === bedsPB + 1 && l === 1 && bedsPB === 0);
            lvl[i % 2 ? 'back' : 'front'].push(R(main ? 'Recámara principal' : 'Recámara ' + bi, main ? 18 : 12.5, 'rec', { id: 'rec-' + bi }));
            if (main) lvl.front.push(R('Vestidor', 6, 'rec', { id: 'vestidor' }));
          }
          for (i = 0; i < nba; i++) { bai++; lvl.back.push(R(bai === 1 || (i === 0 && l === 1 && bathsPB === 0) ? 'Baño principal' : 'Baño ' + bai, i === 0 ? 7 : 5, 'bano', { id: 'bano-' + bai })); }
          if (l === 1 && halfUp > 0) for (i = 0; i < halfUp; i++) lvl.back.push(R('Medio baño', 3, 'bano', { id: 'medio-' + (halfPB + i + 1) }));
          if (l === 1 || nb === 0) lvl.front.push(R(l === F - 1 && F > 2 ? 'Terraza' : 'Estancia familiar', 16, 'soc', { id: 'estancia-' + l }));
          if (!nb && !nba) lvl.back.push(R('Cuarto de usos múltiples', 14, 'soc', { id: 'usos-' + l }));
          restB -= nb; restBa -= nba;
        }
      }
      // Espacios agregados por el usuario
      (Array.isArray(p.extra) ? p.extra : []).forEach(function (x, k) {
        if (!x || !ESPACIOS[x.t]) return;
        var E = ESPACIOS[x.t], L2 = lv[Math.max(0, Math.min(F - 1, x.lvl | 0))];
        L2[k % 2 ? 'front' : 'back'].push(R(E.n, E.a, E.k, { id: x.id, added: true }));
      });
      lv.forEach(function (L3) { L3.front.concat(L3.back).forEach(function (r) { applyRoom(r, p); }); });
    } else if (t === 'deptos') {
      var dA = deptoArea(p);
      var pbL = lv[0];
      if (park > 0) pbL.front.push(R('Estacionamiento', 1, 'coch', { cars: park, flex: true }));
      pbL.back.push(R('Escalera y elevador', 18, 'circ'), R('Vestíbulo', 14, 'circ'), R('Cuarto de máquinas', 8, 'serv'), R('Basura y medidores', 8, 'serv'));
      if (F === 1) { pbL.front = []; for (i = 0; i < units; i++) pbL.front.push(R('Depto ' + (101 + i), dA, 'depto', { unit: true })); }
      for (var u = 1; u < F; u++) {
        lv[u].back.push(R('Escalera y elevador', 18, 'circ'), R('Pasillo', 6 + units * 4, 'circ'));
        for (i = 0; i < units; i++) lv[u][i % 2 ? 'back' : 'front'].push(R('Depto ' + ((u + 1) * 100 + i + 1), dA, 'depto', { unit: true }));
      }
    } else if (t === 'comercial') {
      for (var c = 0; c < F; c++) {
        var L2 = lv[c];
        if (c === 0) L2.front.push(R('Ancla', 1, 'com', { flex: true, w: 2.2 }));
        for (i = 0; i < units; i++) L2[i % 2 ? 'back' : 'front'].push(R('Local ' + (c === 0 ? 'L-' : 'N' + c + '-') + (i + 1), 1, 'com', { flex: true, w: 1 }));
        L2.back.push(R('Pasillo comercial', 1, 'circ', { flex: true, w: 0.8 + units * 0.06 }));
        L2.back.push(R('Sanitarios', Math.max(1, baths) * 6 + half * 3, 'bano'), R('Escalera y elevador', 22, 'circ'));
        if (c === 0) L2.back.push(R('Cuarto de máquinas', 12, 'serv'), R('Andén de servicio', 18, 'serv'));
        if (c === 1 || (F === 1 && c === 0)) L2.back.push(R('Administración', 14, 'ofi'));
        if (c === F - 1 && F > 1) L2.front.push(R('Food court', 1, 'com', { flex: true, w: 1.8 }));
      }
    } else if (t === 'iglesia') {
      // Templo: atrio y nártex al frente, nave con capillas laterales, presbiterio al fondo; coro alto y campanario arriba
      var g0 = lv[0], caps = Math.max(0, Math.min(12, p.units | 0)), fp = Math.max(300, (p.front || 18) * (p.depth || 30) * 0.75), sc = function (a, k) { return Math.round(Math.max(a, fp * k)); };
      g0.front.push(R('Nártex / vestíbulo', sc(30, 0.035), 'circ'), R('Nave principal', 1, 'com', { flex: true, w: 12 }));
      for (i = 0; i < caps; i++) g0[i % 2 ? 'back' : 'front'].push(R('Capilla lateral ' + (i + 1), sc(12, 0.018), 'com', { id: 'capilla-' + (i + 1) }));
      g0.back.push(R('Presbiterio y altar', 1, 'com', { flex: true, w: 2 }), R('Sacristía', sc(18, 0.016), 'ofi'), R('Capilla del Santísimo', sc(24, 0.025), 'com'), R('Oficina parroquial', sc(14, 0.01), 'ofi'),
        R('Sanitarios', Math.max(1, baths) * 5 + half * 2.5, 'bano'), R('Bodega litúrgica', 8, 'serv'));
      if (F > 1) g0.back.push(R('Escalera al coro', 9, 'circ'));
      for (var q = 1; q < F; q++) {
        if (q === 1) lv[q].front.push(R('Coro alto', 1, 'com', { flex: true, w: 1.5 }));
        lv[q].back.push(R('Escalera', 9, 'circ'));
        if (q === F - 1 && F > 2) lv[q].front.push(R('Campanario', 16, 'serv'));
        else if (q > 1) lv[q].front.push(R('Cuarto de campanas', 12, 'serv'));
        if (q === 1) lv[q].back.push(R('Sala de catequesis', 30, 'soc'));
      }
    } else if (t === 'hotel') {
      // Hotel: lobby, restaurante y servicios en planta baja; habitaciones con baño en las plantas altas
      var h0 = lv[0], hab = Math.max(1, Math.min(40, p.units | 0));
      h0.front.push(R('Lobby y recepción', 1, 'soc', { flex: true, w: 1.6 }), R('Restaurante', 1, 'com', { flex: true, w: 1.4 }));
      h0.back.push(R('Escalera y elevadores', 26, 'circ'), R('Cocina', 30, 'serv'), R('Administración', 18, 'ofi'), R('Sanitarios públicos', Math.max(1, baths) * 5 + half * 2.5, 'bano'),
        R('Lavandería y blancos', 18, 'serv'), R('Cuarto de máquinas', 14, 'serv'));
      if (park > 0) h0.front.push(R('Estacionamiento', 1, 'coch', { cars: park, flex: true }));
      if (F === 1) for (i = 0; i < hab; i++) h0[i % 2 ? 'back' : 'front'].push(R('Habitación ' + (101 + i), 28, 'rec', { unit: true, id: 'hab-' + (101 + i) }));
      for (var hv = 1; hv < F; hv++) {
        lv[hv].back.push(R('Escalera y elevadores', 26, 'circ'), R('Pasillo', 1, 'circ', { flex: true, w: 0.6 + hab * 0.04 }), R('Cuarto de blancos', 6, 'serv'));
        for (i = 0; i < hab; i++) lv[hv][i % 2 ? 'back' : 'front'].push(R('Habitación ' + ((hv + 1) * 100 + i + 1), 28, 'rec', { unit: true, id: 'hab-' + ((hv + 1) * 100 + i + 1) }));
      }
    } else if (t === 'oficinas') {
      // Oficinas: vestíbulo y servicios en planta baja; oficinas, sala de juntas y cocineta por piso
      var o0 = lv[0], nO = Math.max(1, Math.min(16, p.units | 0)), oF = function (k, L4) { for (i = 0; i < nO; i++) L4[i % 2 ? 'back' : 'front'].push(R('Oficina ' + ((k + 1) * 100 + i + 1), 1, 'ofi', { flex: true, w: 1, unit: true })); };
      o0.front.push(R('Vestíbulo y recepción', 1, 'circ', { flex: true, w: 1.2 }));
      o0.back.push(R('Escalera y elevador', 22, 'circ'), R('Sanitarios', Math.max(1, baths) * 5 + half * 2.5, 'bano'), R('Cuarto de máquinas', 12, 'serv'), R('Cuarto de datos (site)', 8, 'serv'));
      if (park > 0) o0.front.push(R('Estacionamiento', 1, 'coch', { cars: park, flex: true }));
      if (F === 1) { oF(0, o0); o0.back.push(R('Sala de juntas', 24, 'soc'), R('Cocineta', 8, 'serv')); }
      for (var ov = 1; ov < F; ov++) {
        lv[ov].back.push(R('Escalera y elevador', 22, 'circ'), R('Pasillo', 8 + nO * 5, 'circ'), R('Sala de juntas', 24, 'soc'), R('Cocineta', 8, 'serv'), R('Sanitarios', Math.max(1, baths) * 5, 'bano'));
        oF(ov, lv[ov]);
      }
    } else if (t === 'escuela') {
      // Escuela: dirección, biblioteca y servicios en planta baja; aulas en todos los niveles
      var e0 = lv[0], nA = Math.max(1, Math.min(16, p.units | 0)), aula = function (k, L4) { for (i = 0; i < nA; i++) L4[i % 2 ? 'back' : 'front'].push(R('Aula ' + ((k + 1) * 100 + i + 1), 56, 'soc', { unit: true, id: 'aula-' + ((k + 1) * 100 + i + 1) })); };
      e0.front.push(R('Vestíbulo', 20, 'circ'), R('Dirección y administración', 30, 'ofi'), R('Sala de maestros', 24, 'ofi'));
      e0.back.push(R('Biblioteca', 60, 'soc'), R('Cooperativa', 16, 'serv'), R('Sanitarios alumnos', Math.max(2, baths) * 6 + half * 3, 'bano'), R('Bodega e intendencia', 12, 'serv'), R('Pasillo', 12 + nA * 9, 'circ'));
      if (F > 1) e0.back.push(R('Escalera', 14, 'circ'));
      aula(0, e0);
      for (var ev = 1; ev < F; ev++) {
        lv[ev].back.push(R('Escalera', 14, 'circ'), R('Pasillo', 12 + nA * 9, 'circ'), R('Sanitarios', Math.max(2, baths) * 6, 'bano'));
        if (ev === F - 1) lv[ev].front.push(R('Laboratorio y cómputo', 60, 'soc'));
        aula(ev, lv[ev]);
      }
    } else if (t === 'clinica') {
      // Clínica: recepción, urgencias, laboratorio, imagenología y farmacia en planta baja; consultorios y quirófano arriba
      var c0 = lv[0], nC = Math.max(1, Math.min(30, p.units | 0)), cons = function (k, L4, n) { for (i = 0; i < n; i++) L4[i % 2 ? 'back' : 'front'].push(R('Consultorio ' + ((k + 1) * 100 + i + 1), 16, 'ofi', { unit: true, id: 'cons-' + ((k + 1) * 100 + i + 1) })); };
      c0.front.push(R('Recepción y sala de espera', 1, 'soc', { flex: true, w: 1.4 }), R('Urgencias', 40, 'com'), R('Farmacia', 20, 'com'));
      c0.back.push(R('Escalera y elevador camillero', 28, 'circ'), R('Laboratorio clínico', 24, 'serv'), R('Imagenología', 30, 'serv'), R('Sanitarios', Math.max(1, baths) * 5 + half * 2.5, 'bano'),
        R('Cuarto de máquinas y planta de emergencia', 16, 'serv'), R('RPBI y residuos', 6, 'serv'), R('Pasillo', 14 + nC * 5, 'circ'));
      if (park > 0) c0.front.push(R('Estacionamiento', 1, 'coch', { cars: park, flex: true }));
      cons(0, c0, F === 1 ? nC : Math.ceil(nC / 2));
      for (var cv = 1; cv < F; cv++) {
        lv[cv].front.push(R('Sala de espera', 1, 'soc', { flex: true, w: 1 }));
        lv[cv].back.push(R('Escalera y elevador camillero', 28, 'circ'), R('Pasillo', 14 + nC * 5, 'circ'), R('Central de enfermeras', 12, 'ofi'), R('Sanitarios', Math.max(1, baths) * 5, 'bano'));
        if (cv === 1) lv[cv].front.push(R('Quirófano', 36, 'com'), R('Recuperación', 30, 'rec'), R('CEyE (esterilización)', 16, 'serv'));
        cons(cv, lv[cv], nC);
      }
    } else if (t === 'restaurante') {
      // Restaurante: comedor al frente; cocina, almacén y servicios atrás; terraza o comedor alto arriba
      var r0 = lv[0], mesas = Math.max(1, Math.min(80, p.units | 0)), com0 = F > 1 ? Math.ceil(mesas * 0.6) : mesas;
      r0.front.push(R('Recepción y espera', 12, 'soc'), R('Comedor', Math.max(30, com0 * 3.2), 'com', { flex: true, w: 2 }), R('Barra / bar', 20, 'com'));
      r0.back.push(R('Cocina caliente', Math.max(20, Math.round(mesas * 3.2 * 0.25)), 'serv'), R('Preparación y cocina fría', Math.max(12, Math.round(mesas * 0.6)), 'serv'), R('Cámara fría y almacén', Math.max(10, Math.round(mesas * 0.4)), 'serv'),
        R('Lavado de loza', 8, 'serv'), R('Sanitarios clientes', Math.max(1, baths) * 5 + half * 2.5, 'bano'), R('Vestidores de personal', 8, 'bano'), R('Oficina', 8, 'ofi'), R('Patio de servicio', 10, 'serv'));
      if (F > 1) r0.back.push(R('Escalera', 10, 'circ'));
      for (var rv = 1; rv < F; rv++) {
        lv[rv].front.push(R(rv === F - 1 ? 'Terraza comedor' : 'Comedor alto', Math.max(30, (mesas - com0) * 3.2), 'com', { flex: true, w: 2 }));
        lv[rv].back.push(R('Escalera', 10, 'circ'), R('Sanitarios', Math.max(1, baths) * 5, 'bano'), R('Estación de meseros', 6, 'serv'));
      }
    } else if (t === 'gimnasio') {
      // Gimnasio: pesas y cardio en doble altura, vestidores con regaderas y salones de clases
      var g1 = lv[0], nS = Math.max(1, Math.min(8, p.units | 0)), sal = function (L4, a, b) { for (i = a; i < b; i++) L4[i % 2 ? 'back' : 'front'].push(R('Salón de clases ' + (i + 1), 60, 'soc', { id: 'salon-' + (i + 1) })); };
      g1.front.push(R('Recepción y tienda', 16, 'soc'), R('Área de pesas', 1, 'com', { flex: true, w: 2 }), R('Cardio', 1, 'com', { flex: true, w: 1.4 }));
      g1.back.push(R('Vestidores y regaderas mujeres', Math.max(1, baths) * 4 + 14, 'bano'), R('Vestidores y regaderas hombres', Math.max(1, baths) * 4 + 14, 'bano'), R('Oficina y nutrición', 12, 'ofi'), R('Bodega de equipo', 10, 'serv'), R('Cuarto de máquinas', 12, 'serv'));
      if (F > 1) g1.back.push(R('Escalera', 10, 'circ'));
      sal(g1, 0, F === 1 ? nS : Math.ceil(nS / F));
      for (var gv = 1; gv < F; gv++) {
        lv[gv].front.push(R('Área funcional', 1, 'com', { flex: true, w: 1.6 }));
        lv[gv].back.push(R('Escalera', 10, 'circ'), R('Sanitarios', 8, 'bano'));
        sal(lv[gv], Math.ceil(nS / F) * gv, Math.min(nS, Math.ceil(nS / F) * (gv + 1)));
      }
    } else if (t === 'mixto') {
      // Usos mixtos: locales comerciales en planta baja y departamentos en los niveles superiores
      var mA = deptoArea(p), m0 = lv[0], nL0 = Math.max(2, Math.min(6, units));
      m0.back.push(R('Vestíbulo residencial', 14, 'circ'), R('Escalera y elevador', 18, 'circ'), R('Basura y medidores', 8, 'serv'), R('Sanitarios comercio', 6, 'bano'));
      for (i = 0; i < nL0; i++) m0.front.push(R('Local comercial ' + (i + 1), 1, 'com', { flex: true, w: 1 }));
      if (park > 0) m0.back.push(R('Estacionamiento', 1, 'coch', { cars: park, flex: true }));
      for (var mv = 1; mv < F; mv++) {
        lv[mv].back.push(R('Escalera y elevador', 18, 'circ'), R('Pasillo', 6 + units * 4, 'circ'));
        for (i = 0; i < units; i++) lv[mv][i % 2 ? 'back' : 'front'].push(R('Depto ' + ((mv + 1) * 100 + i + 1), mA, 'depto', { unit: true }));
      }
    } else { // bodega
      var b0 = lv[0];
      b0.front.push(R('Nave de almacenamiento', 1, 'alm', { flex: true, w: 4 }));
      b0.back.push(R('Andenes de carga', Math.max(1, units) * 14, 'serv', { docks: Math.max(1, units) }), R('Oficinas', 24, 'ofi'), R('Sanitarios y vestidores', Math.max(1, baths) * 5 + half * 2.5, 'bano'), R('Caseta de control', 6, 'ofi'));
      if (F > 1) b0.back.push(R('Escalera', 9, 'circ'));
      for (var m = 1; m < F; m++) {
        lv[m].front.push(R('Mezzanine de almacenamiento', 1, 'alm', { flex: true, w: 3 }));
        lv[m].back.push(R('Escalera', 9, 'circ'), R('Oficinas', 30, 'ofi'), R('Sanitarios', 10, 'bano'));
      }
    }
    return lv;
  }

  /* ---------- Mínimos de referencia (práctica común en reglamentos de construcción de México) ---------- */
  var MIN = { rec: 7.0, 'Recámara principal': 9.0, soc: 7.3, Cocina: 3.3, 'Cocina abierta': 6, bano: 2.5, 'Medio baño': 1.4, Cochera: 13.75 };
  function minFor(r) { return MIN[r.n] || (r.k === 'rec' && r.n !== 'Vestidor' ? MIN.rec : r.k === 'bano' && r.n.indexOf('Medio') === 0 ? MIN['Medio baño'] : r.k === 'bano' ? MIN.bano : r.k === 'soc' ? MIN.soc : 0); }

  function parkingRequired(p, area) {
    var t = p.type;
    if (t === 'casa') return area > 250 ? 3 : area > 120 ? 2 : 1;
    if (t === 'deptos') { var u = Math.max(1, p.units) * Math.max(1, p.floors - 1); var big = deptoArea(p) > 120; return Math.ceil(u * (big ? 2 : 1) + u * 0.1); }
    if (t === 'comercial') return Math.ceil(area / 40);
    if (t === 'iglesia') return Math.ceil(area / 60);
    if (t === 'hotel') return Math.ceil(Math.max(1, p.units) * Math.max(1, p.floors - 1) * 0.5 + area / 400);
    if (t === 'mixto') { var uM = Math.max(1, p.units) * Math.max(1, p.floors - 1); return Math.ceil(uM * 1.1 + area / Math.max(1, p.floors) / 40); }
    if (TIPOS[t] && TIPOS[t].m2Cajon) return Math.max(2, Math.ceil(area / TIPOS[t].m2Cajon));
    return Math.max(2, Math.ceil(area / 150));
  }

  /* ---------- Análisis experto (reglas) ----------
     Recibe el proyecto, los resultados de cálculo y la geometría de planos. Devuelve secciones con
     hallazgos (ok/warn/bad), tablas y recomendaciones, con una calificación por área. */
  function analyze(p, r, sheetsInfo, ctx) {
    var nf0 = ctx.nf0, nf1 = ctx.nf1, money = ctx.money, L = r.city, T = TIPOS[p.type] || TIPOS.casa;
    var TR0 = terreno(p), lotA = TR0 ? TR0.area : p.front * p.depth, cos = r.footprint / lotA, cus = r.area / lotA;
    var out = { score: 0, sections: [], summary: '', recs: [] };
    var scores = [];
    function sec(title, items, extra) { out.sections.push(Object.assign({ title: title, items: items }, extra || {})); }
    function it(st, txt) { return { st: st, t: txt }; }

    // 1. Programa arquitectónico
    var prog = program(p), rows = [], probs = 0;
    (sheetsInfo || []).forEach(function (lvl, li) {
      lvl.forEach(function (c) {
        if (c.unit || c.k === 'circ' || c.k === 'coch' || c.k === 'alm' || c.k === 'com') return;
        var mn = minFor(c); if (!mn) return;
        var st = c.m2 >= mn ? 'ok' : c.m2 >= mn * 0.85 ? 'warn' : 'bad'; if (st !== 'ok') probs++;
        rows.push([(li === 0 ? 'PB' : 'N' + li) + ' · ' + c.n, nf1.format(c.m2) + ' m²', nf1.format(mn) + ' m²', st]);
      });
    });
    var pItems = [];
    if (p.type === 'casa' || p.type === 'deptos') {
      var ratio = p.beds ? (p.baths + p.halfBaths * 0.5) / p.beds : 1;
      pItems.push(ratio >= 0.66 ? it('ok', 'Relación baños / recámaras de ' + nf1.format(ratio) + ': adecuada para el mercado residencial ' + (p.finish === 'pre' ? 'premium' : 'medio') + '.')
        : it('warn', 'Hay ' + p.beds + ' recámaras y ' + p.baths + ' baños completos. Para este segmento conviene al menos ' + Math.ceil(p.beds * 0.66) + ' baños completos.'));
      if (p.type === 'casa' && p.beds >= 3 && p.halfBaths === 0) pItems.push(it('warn', 'Sin medio baño de visitas: los invitados usarían baños privados. Se recomienda uno en planta baja.'));
      if (p.type === 'casa' && p.floors >= 3 && p.layout !== 'rec-pb') pItems.push(it('warn', 'Con ' + p.floors + ' niveles conviene prever una recámara en planta baja para adultos mayores o visitas (accesibilidad).'));
      if (p.layout === 'abierto') pItems.push(it('ok', 'El concepto abierto mejora la ventilación cruzada y la percepción de amplitud; considerar campana de extracción potente en la cocina.'));
      if (p.layout === 'planta-libre') pItems.push(it('ok', 'La planta libre exige estructura con claros amplios: los muros divisorios deben ser ligeros (tablaroca o muros móviles).'));
    }
    if (p.type === 'deptos') {
      var dA = deptoArea(p);
      pItems.push(it(dA >= 45 ? 'ok' : 'warn', 'Cada departamento tiene unos ' + nf0.format(dA) + ' m² útiles (' + p.beds + ' rec., ' + p.baths + ' baños). ' + (dA < 45 ? 'Por debajo de 45 m² muchos municipios exigen condiciones de vivienda mínima.' : '')));
      if (p.floors >= 5) pItems.push(it('ok', 'A partir de 5 niveles el elevador es obligatorio en la mayoría de los reglamentos; ya está incluido en el núcleo.'));
      else if (p.floors >= 4) pItems.push(it('warn', 'Con 4 niveles el elevador no siempre es obligatorio, pero eleva el valor de venta y la accesibilidad.'));
    }
    if (p.type === 'comercial') pItems.push(it('ok', p.units + ' locales por piso con pasillo comercial y ancla en planta baja; la tienda ancla debe ubicarse al fondo para generar recorrido frente a los locales.'));
    if (p.type === 'iglesia') pItems.push(it('ok', 'Templo con nave, presbiterio, sacristía y ' + Math.max(0, p.units | 0) + ' capillas laterales; prever salidas de emergencia según aforo (≈ 1 persona por m² de nave) y accesibilidad con rampa en el atrio.'));
    if (T.nota) pItems.push(it('ok', T.nota(p)));
    if (p.type === 'hotel') pItems.push(it('ok', Math.max(1, p.units) * Math.max(1, p.floors - 1) + ' habitaciones de ~28 m² con baño; con más de 3 niveles se requiere elevador y escalera de emergencia protegida.'));
    if (p.type === 'bodega') {
      pItems.push(it(p.units >= Math.ceil(r.footprint / 600) ? 'ok' : 'warn', p.units + ' andenes para ' + nf0.format(r.footprint) + ' m² de nave. La práctica es un andén por cada 500–700 m².'));
      pItems.push(it(p.floors <= 2 ? 'ok' : 'warn', p.floors <= 2 ? 'Altura libre recomendada: 9–12 m para rack selectivo.' : 'Las bodegas de más de dos niveles complican la logística; considerar mezzanines en lugar de pisos completos.'));
    }
    var yd = r.yard;
    if (yd) pItems.push(yd.fits ? it('ok', 'Jardín: ' + yd.items.map(function (g) { return g.n.toLowerCase(); }).join(', ') + ' caben en el patio posterior de ' + nf1.format(yd.rear) + ' m de fondo.')
      : it('warn', 'Los elementos del jardín necesitan unos ' + nf1.format(yd.need) + ' m de patio posterior y solo quedan ' + nf1.format(yd.rear) + ' m. Reduce la alberca, quita elementos o compacta la casa.'));
    var en = r.energy;
    if (en && en.kwp) pItems.push(it(en.fits ? 'ok' : 'warn', 'Sistema solar de ' + nf1.format(en.kwp) + ' kWp (' + en.panels + ' módulos) que genera ~' + nf0.format(en.gen) + ' kWh/mes, ' + nf0.format(Math.min(999, en.cobertura * 100)) + ' % del consumo estimado de ' + nf0.format(en.mensual) + ' kWh/mes.' + (en.fits ? '' : ' En la azotea caben ' + en.roofMax + ' módulos de los ' + en.panelsWanted + (en.exact ? ' solicitados' : ' necesarios') + (p.fx && p.fx.on && p.fx.opts && p.fx.opts.pergola ? '; quitar la pérgola de la fachada libera azotea para más paneles.' : '.')) + (en.retorno ? ' Retorno de la inversión en ~' + nf1.format(en.retorno) + ' años.' : '')));
    if (en && en.opts.battery === 'aislado') pItems.push(it(en.cobertura >= 1.15 ? 'ok' : 'warn', 'Sistema aislado: ' + en.kwh + ' kWh de baterías dan ~' + nf1.format(en.autonomia) + ' días de autonomía.' + (en.cobertura < 1.15 ? ' Para operar sin CFE conviene generar al menos 115 % del consumo.' : '')));
    if (probs) pItems.push(it(probs > 2 ? 'bad' : 'warn', probs + ' espacio(s) quedan por debajo del área mínima de referencia con el terreno y los niveles actuales.'));
    else if (rows.length) pItems.push(it('ok', 'Todos los espacios habitables cumplen las áreas mínimas de referencia.'));
    scores.push(100 - probs * 9 - pItems.filter(function (x) { return x.st === 'warn'; }).length * 6);
    sec('Programa arquitectónico', pItems, rows.length ? { table: { head: ['Espacio', 'Área', 'Mínimo', 'Estado'], rows: rows } } : null);

    // 2. Normativa urbana
    var reqP = parkingRequired(p, r.area), nItems = [];
    nItems.push(it(cos <= 0.75 ? 'ok' : cos <= 0.85 ? 'warn' : 'bad', 'COS (desplante / terreno) de ' + nf0.format(cos * 100) + ' %. El máximo usual en zonas habitacionales es 60–75 %; verificar con el uso de suelo del predio.'));
    nItems.push(it(cus <= 3 ? 'ok' : 'warn', 'CUS (construcción / terreno) de ' + nf1.format(cus) + ' veces el terreno, con ' + nf0.format(r.area) + ' m² en ' + p.floors + ' niveles.'));
    nItems.push(it(1 - cos >= 0.2 ? 'ok' : 'warn', 'Área libre de ' + nf0.format((1 - cos) * 100) + ' %. Se recomienda al menos 20 % para absorción de agua pluvial (o pozos de absorción).'));
    nItems.push(it(p.parking >= reqP ? 'ok' : 'bad', 'Estacionamiento: ' + p.parking + ' cajón(es) propuestos contra ' + reqP + ' requeridos como referencia para ' + T.n.toLowerCase() + ' de ' + nf0.format(r.area) + ' m².' + (p.parking < reqP ? ' Es la causa más común de rechazo de licencia.' : '')));
    if (r.pbPark) nItems.push(r.pbPark.ok ? it('ok', 'Planta baja de estacionamiento: ' + r.pbPark.cars + ' cajones de 2.50 × 5.00 m' + (r.pbPark.pcd ? ' (' + r.pbPark.pcd + ' para personas con discapacidad, 3.80 m)' : '') + ', ' + (r.pbPark.entrada && r.pbPark.entrada.uno ? 'pasillo de un sentido de ' + (r.pbPark.entrada.x1 - r.pbPark.entrada.x0).toFixed(1) + ' m' : 'pasillo de circulación de 6.00 m') + ', entrada vehicular a la ' + (LADOS[p.pbAccV || 'der'] || '').toLowerCase() + ' y acceso peatonal a la ' + (LADOS[p.pbAccP || 'izq'] || '').toLowerCase() + ' del frente.') : it('warn', r.pbPark.msg));
    else if (r.parkFit != null && r.parkFit < p.parking && p.type !== 'casa') nItems.push(it('warn', 'En el terreno caben unos ' + r.parkFit + ' cajones en superficie; los demás requieren sótano, semisótano o estacionamiento en planta baja.'));
    if (p.floors * 3.1 > 15 && p.type === 'casa') nItems.push(it('warn', 'La altura total (~' + nf0.format(p.floors * 3.1) + ' m) puede rebasar el máximo de muchas zonas habitacionales unifamiliares.'));
    scores.push(100 - nItems.filter(function (x) { return x.st === 'warn'; }).length * 8 - nItems.filter(function (x) { return x.st === 'bad'; }).length * 18);
    sec('Normativa urbana (preliminar)', nItems);

    // 3. Clima, asoleamiento y orientación
    var cItems = [], tropic = L.lat < 23.44;
    cItems.push(it('ok', L.name + ', latitud ' + nf1.format(L.lat) + '° N. ' + (tropic ? 'Al estar al sur del Trópico de Cáncer, en verano el sol del mediodía pasa ligeramente al norte: proteger también la fachada norte con aleros.' : 'El sol recorre siempre el sur: la fachada sur recibe la mayor radiación en invierno.')));
    cItems.push(it('ok', 'Orientación recomendada: áreas sociales al sur o sureste, recámaras al oriente (sol de mañana), servicios y escaleras al poniente como colchón térmico.'));
    // Con la geoubicación: asoleamiento real de la fachada principal y clima medido del último año
    var GEO = window.RinovaGeo, gg = p.geo;
    if (GEO && !(gg && gg.rumbo != null) && TR0 && TR0.rumbo != null) gg = Object.assign({}, gg || {}, { lat: gg && isFinite(gg.lat) ? gg.lat : L.lat, rumbo: TR0.rumbo });
    if (GEO && gg && gg.rumbo != null) {
      var ao = GEO.asoleamiento(gg.lat, gg.rumbo);
      cItems.push(it(ao.nivel === 'alto' ? 'warn' : 'ok', 'Fachada principal hacia el ' + GEO.dirName(gg.rumbo).toLowerCase() + ' (' + Math.round(gg.rumbo) + '°): ' + nf1.format(ao.dias[0].horas) + ' h de sol directo en junio, ' + nf1.format(ao.dias[1].horas) + ' h en equinoccios y ' + nf1.format(ao.dias[2].horas) + ' h en diciembre. ' + (ao.recs[0] || '')));
    } else if (gg) cItems.push(it('ok', 'Ubicación exacta guardada (' + GEO.fmt(gg) + '). Indica hacia dónde mira la fachada para calcular su asoleamiento.'));
    if (gg && gg.clima) { cItems.push(it('ok', 'Clima medido ' + gg.clima.anio + ': ' + gg.clima.tipo.toLowerCase() + ', media ' + nf1.format(gg.clima.media) + ' °C, máximas de ' + nf1.format(gg.clima.maxCalida) + ' °C, mínimas de ' + nf1.format(gg.clima.minFria) + ' °C y ' + gg.clima.lluvia + ' mm de lluvia' + (gg.clima.alt != null ? ', a ' + gg.clima.alt + ' msnm' : '') + '.')); (gg.clima.recs || []).slice(0, 2).forEach(function (t) { cItems.push(it('ok', t)); }); }
    if (L.wind >= 1.4) cItems.push(it('warn', 'Región con huracanes: cancelería con certificación de presión de viento, anclajes de cubierta y protecciones para ventanas.'));
    if (L.lat < 22 && (p.state === 'yuc' || p.state === 'qroo' || p.state === 'camp' || p.state === 'tab' || p.state === 'ver' || p.state === 'gro' || p.state === 'col')) cItems.push(it('ok', 'Clima cálido húmedo: priorizar ventilación cruzada, techos altos (≥ 3.0 m), aislamiento en losa de azotea y colores claros.'));
    if (p.state === 'son' || p.state === 'chih' || p.state === 'coah' || p.state === 'bc' || p.state === 'nl') cItems.push(it('ok', 'Clima extremoso seco: aislamiento térmico en muros y azotea, doble vidrio en fachadas oriente y poniente.'));
    scores.push(100 - cItems.filter(function (x) { return x.st === 'warn'; }).length * 6);
    sec('Clima, asoleamiento y orientación', cItems);

    // 4. Estructura
    var sItems = [], worst = r.worst;
    sItems.push(it(worst <= 0.7 ? 'ok' : worst <= 0.9 ? 'warn' : 'bad', 'Uso máximo de elementos: ' + Math.round(worst * 100) + ' % (' + r.elements.reduce(function (a, e) { return e.u > a.u ? e : a; }).name + ').'));
    sItems.push(it(L.c >= 0.34 ? 'warn' : 'ok', 'Zona sísmica ' + L.zone.toLowerCase() + ' (c ≈ ' + L.c.toFixed(2) + ').' + (L.c >= 0.34 ? ' Evitar plantas irregulares y voladizos grandes; confinar muros y detallar nudos viga-columna.' : '')));
    if (L.soil === 'lago' || L.q <= 80) sItems.push(it('warn', 'Suelo blando (' + L.q + ' kPa estimados): se recomienda estudio de mecánica de suelos y probablemente losa de cimentación o cajón.'));
    if (p.layout === 'planta-libre' || p.type === 'comercial' || p.type === 'bodega') sItems.push(it('ok', 'Por los claros amplios conviene evaluar estructura de acero o losa postensada contra concreto convencional.'));
    scores.push(worst <= 0.7 ? 92 : worst <= 0.9 ? 75 : 45);
    sec('Estructura', sItems);

    // 5. Costo y rentabilidad
    var kItems = [];
    kItems.push(it('ok', 'Costo paramétrico: ' + money(r.total) + ' (' + money(r.unit) + ' por m²) con acabados ' + r.fin.name.toLowerCase() + ' y pisos de ' + (PISOS[p.flooring] || PISOS.porcelanato).n.toLowerCase() + '.'));
    if (p.type === 'deptos') { var nU = Math.max(1, p.units) * Math.max(1, p.floors - 1); kItems.push(it('ok', nU + ' departamentos: costo directo aproximado de ' + money(r.total / nU) + ' por unidad, antes de terreno, licencias y comercialización.')); }
    if (p.type === 'comercial') { var nL = Math.max(1, p.units) * p.floors; kItems.push(it('ok', nL + ' locales más ancla. Área rentable estimada ' + nf0.format(r.area * 0.72) + ' m² (72 % de eficiencia).')); }
    if (p.type === 'bodega') kItems.push(it('ok', 'Costo por m² de nave ' + money(r.unit) + '. Rentas industriales típicas permiten recuperar la inversión en 7 a 10 años.'));
    if (p.finish === 'pre' && p.type === 'bodega') kItems.push(it('warn', 'Acabados premium en bodega elevan el costo sin aumentar la renta: considerar acabados económicos en nave y medios en oficinas.'));
    scores.push(90 - kItems.filter(function (x) { return x.st === 'warn'; }).length * 10);
    sec('Costo y rentabilidad', kItems);

    // Calificación y resumen
    out.score = Math.max(30, Math.min(98, Math.round(scores.reduce(function (a, b) { return a + b; }, 0) / scores.length)));
    out.scores = { programa: scores[0], normativa: scores[1], clima: scores[2], estructura: scores[3], costo: scores[4] };
    var bad = [], warn = [];
    out.sections.forEach(function (s) { s.items.forEach(function (x) { if (x.st === 'bad') bad.push(x.t); else if (x.st === 'warn') warn.push(x.t); }); });
    out.recs = bad.concat(warn).slice(0, 6);
    if (bad.length) out.score = Math.min(out.score, 74 - (bad.length - 1) * 6);
    out.summary = T.n + ' de ' + p.floors + (p.floors === 1 ? ' nivel' : ' niveles') + ' en ' + L.name + ' con ' + nf0.format(r.area) + ' m² construidos sobre un terreno de ' + nf0.format(lotA) + ' m². ' +
      (bad.length ? 'Hay ' + bad.length + ' punto(s) críticos que resolver antes de tramitar la licencia.' : warn.length ? 'El proyecto es viable; hay ' + warn.length + ' punto(s) a mejorar.' : 'El proyecto es viable y está bien resuelto en esta etapa.');
    return out;
  }

  /* ---------- Energía: paneles solares, baterías y cargadores para autos eléctricos ----------
     p.energy = { solar: bool, cover: 0.5–1.3 (fracción del consumo), battery: 'no'|'respaldo'|'aislado', chargers: n }
     Precios de referencia instalados (MXN, nov 2026, centro de México) alineados con la partida 14 del catálogo de obra. */
  var FV = { panelW: 550, panelL: 2.28, panelA: 1.13, pr: 0.78, kwp: 16500, hibrido: 6000, kwh: 9800, cargador: 26000, cargadorKw: 7.2, tramite: 8000, co2: 0.438,
    tarifa: { res: 3.2, com: 4.3, ind: 3.7 } };
  var BATERIA = { no: 'Sin baterías', respaldo: 'Respaldo (interconectado a CFE)', aislado: 'Sistema aislado (sin CFE)' };
  function hsp(lat) { return lat >= 28 ? 6.2 : lat >= 24 ? 5.9 : lat >= 20 ? 5.5 : 5.1; } // horas solares pico promedio
  // exact/n: número exacto de módulos que pide el usuario (en lugar del % de cobertura)
  // roof: plano de azotea subido o dibujado = { id, name, rot, frame:{x,y,w,h} (fracción de la imagen que es la azotea),
  //       zones:[{x,y,w,h,t:'ok'|'no'}] (fracciones 0–1 del frente y del fondo de la azotea; 'no' = obstáculo) }
  function clamp01(v) { v = +v; return isFinite(v) ? Math.max(0, Math.min(1, v)) : 0; }
  // estructura elevada (t:'top'): altura libre sobre la azotea en metros (2 a 8 m; 2.6 m si no se indicó)
  function hzOf(o, z) { if (o.t === 'top') { var h = +z.hz; o.hz = h >= 2 && h <= 8 ? Math.round(h * 10) / 10 : 2.6; } return o; }
  // Carport: todos los módulos juntos en un solo bloque sobre una estructura de acero inclinada.
  // h0 = altura donde comienza la base (lado del frente / calle), h1 = altura donde termina (lado del fondo); 2 a 8 m
  function cpH(v, d) { v = +v; return v >= 2 && v <= 8 ? Math.round(v * 10) / 10 : d; }
  // pts: área del carport con vértices libres (fracciones 0–1 del frente y del fondo de la azotea); sin pts se usa el área de paneles
  function cpOpts(c) {
    if (!c || typeof c !== 'object' || !c.on) return null;
    var o = { on: true, h0: cpH(c.h0, 2.5), h1: cpH(c.h1, 3.5) };
    if (Array.isArray(c.pts) && c.pts.length >= 3) o.pts = c.pts.slice(0, 16).map(function (q) { return { x: clamp01(q.x), y: clamp01(q.y) }; });
    return o;
  }
  function roofOpts(r) {
    if (!r || typeof r !== 'object') return null;
    var zones = (Array.isArray(r.zones) ? r.zones : []).map(function (z) {
      var t = z.t === 'no' || z.t === 'top' ? z.t : 'ok';
      // zona con vértices libres (4 puntos en fracciones de la azotea): su caja es el rectángulo que la encierra
      if (Array.isArray(z.pts) && z.pts.length >= 3) {
        var pts = z.pts.slice(0, 16).map(function (q) { return { x: clamp01(q.x), y: clamp01(q.y) }; });
        var xs = pts.map(function (q) { return q.x; }), ys = pts.map(function (q) { return q.y; }), x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys);
        return hzOf({ x: x0, y: y0, w: Math.max.apply(null, xs) - x0, h: Math.max.apply(null, ys) - y0, t: t, pts: pts }, z);
      }
      // recorte al contorno: una zona dibujada parcialmente fuera conserva solo la parte dentro de la azotea
      var zx = +z.x || 0, zy = +z.y || 0, x = clamp01(zx), y = clamp01(zy); return hzOf({ x: x, y: y, w: clamp01(zx + (+z.w || 0)) - x, h: clamp01(zy + (+z.h || 0)) - y, t: t }, z);
    }).filter(function (z) { return z.w > 0.005 && z.h > 0.005; }).slice(0, 40);
    var fr = r.frame && typeof r.frame === 'object' ? { x: clamp01(r.frame.x), y: clamp01(r.frame.y), w: clamp01(r.frame.w) || 1, h: clamp01(r.frame.h) || 1 } : { x: 0, y: 0, w: 1, h: 1 };
    var W = +r.W, D = +r.D, real = W >= 2 && W <= 400 && D >= 2 && D <= 400;
    var cp = cpOpts(r.carport);
    if (!r.id && !zones.length && !real && r.rack !== 'compacto' && !cp) return null;
    var o = { id: r.id ? String(r.id).slice(0, 40) : null, name: r.name ? String(r.name).slice(0, 80) : '', rot: (r.rot | 0) % 360, frame: fr, zones: zones, rack: r.rack === 'compacto' ? 'compacto' : 'normal' };
    if (cp) o.carport = cp;
    // contorno con 4 vértices libres sobre la foto (fondo-izq, fondo-der, frente-der, frente-izq; fracciones de la imagen)
    if (Array.isArray(r.quad) && r.quad.length === 4) o.quad = r.quad.map(function (q) { return { x: clamp01(q.x), y: clamp01(q.y) }; });
    if (real) { o.W = Math.round(W * 100) / 100; o.D = Math.round(D * 100) / 100; }
    return o;
  }
  function energyOpts(p) {
    var e = p.energy && typeof p.energy === 'object' ? p.energy : {}, o = { solar: !!e.solar, cover: Math.max(0.3, Math.min(1.5, +e.cover || 1)), battery: BATERIA[e.battery] ? e.battery : 'no', chargers: Math.max(0, Math.min(40, e.chargers | 0)) };
    o.exact = !!e.exact; o.n = Math.max(1, Math.min(2000, e.n | 0 || 10));
    var rf = roofOpts(e.roof); if (rf) o.roof = rf;
    return o;
  }
  // Consumo mensual estimado (kWh) del inmueble terminado
  function consumo(p, r, chargers) {
    var a = r.area || 0, m;
    if (p.type === 'casa') m = 140 + a * 1.6;
    else if (p.type === 'deptos') m = Math.max(1, p.units) * Math.max(1, p.floors - 1) * 210 + 350;
    else if (p.type === 'comercial') m = a * 5.5;
    else if (p.type === 'hotel') m = a * 4.2;
    else if (p.type === 'iglesia') m = a * 1.1;
    else if (p.type === 'mixto') m = Math.max(1, p.units) * Math.max(1, p.floors - 1) * 210 + a / Math.max(1, p.floors) * 5.5;
    else if (TIPOS[p.type] && TIPOS[p.type].kwhM2) m = a * TIPOS[p.type].kwhM2;
    else m = a * 2.2;
    if (r.city && r.city.lat < 23 && p.finish === 'pre') m *= 1.2; // clima cálido con aire acondicionado
    gardenItems(p).forEach(function (g) { if (g.k === 'alberca') m += 270; else if (g.k === 'chapoteadero') m += 90; else if (g.k === 'jacuzziExt') m += 150; else if (g.k === 'fuente' || g.k === 'espejo') m += 45; });
    return m + chargers * 230; // ~1,300 km/mes por auto eléctrico
  }
  // Acomodo de módulos en la azotea (coordenadas de planta: x a lo ancho del frente, y desde el muro posterior)
  // Acomodo en azotea: prueba módulos verticales y horizontales y se queda con el que más cabe
  // (la pérgola de la fachada mejorada ocupa el frente de la azotea).
  function inPoly(px, py, P) { var c = false; for (var i = 0, j = P.length - 1; i < P.length; j = i++) { if ((P[i].y > py) !== (P[j].y > py) && px < (P[j].x - P[i].x) * (py - P[i].y) / (P[j].y - P[i].y) + P[i].x) c = !c; } return c; }
  function segX(a, b, c, d) { var o = function (p, q, r) { return (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x); }; return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; }
  function rectPts(x, y, w, h) { return [{ x: x, y: y }, { x: x + w, y: y }, { x: x + w, y: y + h }, { x: x, y: y + h }]; }
  // módulo completo dentro de un polígono (también cóncavo): esquinas dentro y ningún lado cruza el contorno
  function rectInPoly(x, y, w, h, P) {
    var R = rectPts(x, y, w, h);
    if (!R.every(function (q) { return inPoly(q.x, q.y, P); })) return false;
    if (P.some(function (q) { return q.x > x + 1e-6 && q.x < x + w - 1e-6 && q.y > y + 1e-6 && q.y < y + h - 1e-6; })) return false;
    for (var i = 0; i < 4; i++) for (var j = 0; j < P.length; j++) if (segX(R[i], R[(i + 1) % 4], P[j], P[(j + 1) % P.length])) return false;
    return true;
  }
  function hit(x, y, pw, ph, b) {
    if (!(x + pw > b.x0 + 1e-6 && x < b.x1 - 1e-6 && y + ph > b.y0 + 1e-6 && y < b.y1 - 1e-6)) return false;
    if (!b.poly) return true;
    // obstáculo con vértices libres: choque real entre el módulo y el polígono
    var R = rectPts(x, y, pw, ph), P = b.poly;
    if (R.some(function (q) { return inPoly(q.x, q.y, P); })) return true;
    if (P.some(function (q) { return q.x > x && q.x < x + pw && q.y > y && q.y < y + ph; })) return true;
    for (var i = 0; i < 4; i++) for (var j = 0; j < P.length; j++) if (segX(R[i], R[(i + 1) % 4], P[j], P[(j + 1) % P.length])) return true;
    return false;
  }
  // z: zona útil {x0,y0,x1,y1} en metros, m: margen interior, blocks: áreas donde no va ningún módulo
  function pvGrid(z, n, pw, ph, pitch, blocks, m, gap) {
    var out = [], colW = pw + (gap == null ? 0.03 : gap);
    for (var y = z.y0 + m; y + ph <= z.y1 - m + 1e-6 && out.length < n; y += pitch) {
      for (var x = z.x0 + m; x + pw <= z.x1 - m + 1e-6 && out.length < n;) {
        var bl = null;
        for (var i = 0; i < blocks.length; i++) if (hit(x, y, pw, ph, blocks[i])) { bl = blocks[i]; break; }
        // un obstáculo: la fila sigue justo después de él (no se pierde la columna completa)
        if (bl) { x = bl.poly ? x + 0.1 : Math.max(x + 0.05, bl.x1 + (gap == null ? 0.03 : gap)); continue; }
        // zona útil con vértices libres: el módulo completo debe quedar dentro
        if (z.poly && !rectInPoly(x, y, pw, ph, z.poly)) { x += 0.1; continue; }
        out.push({ x: x, y: y, w: pw, h: ph }); x += colW;
      }
    }
    return out;
  }
  // Filas «normal»: pasillo entre filas para sombra y mantenimiento · «compacto»: estructura de baja inclinación (este-oeste)
  var RACK = { normal: { pv: 2.6, ph: 1.6, gap: 0.03 }, compacto: { pv: FV.panelL + 0.12, ph: FV.panelA + 0.1, gap: 0.02 } };
  function bestGrid(z, blocks, m, rack) {
    var k = RACK[rack] || RACK.normal;
    var a = pvGrid(z, 9999, FV.panelA, FV.panelL, k.pv, blocks, m, k.gap), b = pvGrid(z, 9999, FV.panelL, FV.panelA, k.ph, blocks, m, k.gap);
    return b.length > a.length ? b : a;
  }
  // Medidas de la azotea: las reales del plano de azotea (si se capturaron) o la huella del proyecto
  function roofDims(p, W, D) { var rf = roofOpts(p.energy && p.energy.roof); return rf && rf.W && rf.D ? { W: rf.W, D: rf.D, real: true } : { W: W, D: D, real: false }; }
  // Patios interiores abiertos al cielo: un «Patio» de la planta baja rodeado por la casa y repetido en todos los niveles de arriba.
  // En metros del edificio (x a lo ancho del frente, y desde el fondo). La losa de azotea, los paneles y el área construida los respetan.
  function patios(p, W, D) {
    var sk = p.sk; if (!sk || !sk.levels || !sk.levels.length || !(sk.W > 0) || !(sk.D > 0)) return [];
    var kx = W / sk.W, ky = D / sk.D, es = function (q) { return q.k === 'ext' && /patio/i.test(q.n || '') && !/servicio/i.test(q.n); }, LV = sk.levels.slice(0, Math.max(1, p.floors | 0));
    return (LV[0].rooms || []).filter(function (q) {
      if (!es(q) || q.x < 0.3 || q.y < 0.3 || q.x + q.w > sk.W - 0.3 || q.y + q.h > sk.D - 0.3) return false;
      var cx = q.x + q.w / 2, cy = q.y + q.h / 2;
      return LV.every(function (l) { return (l.rooms || []).some(function (z) { return es(z) && cx > z.x && cx < z.x + z.w && cy > z.y && cy < z.y + z.h; }); });
    }).map(function (q) { return { x: q.x * kx, y: q.y * ky, w: q.w * kx, h: q.h * ky, n: q.n }; });
  }
  /* ---------- Azotea dibujada en el boceto (p.sk.azotea) ----------
     Una sola lectura para láminas, render 3D, fachada y recorrido. En metros del edificio (x a lo ancho del frente, y desde el fondo):
     cuartos techados con sus puertas (escalera, cuarto eléctrico…), pérgolas, módulos, equipo y tinacos en el lugar donde se dibujaron.
     Un módulo dibujado sobre una pérgola es su cubierta: alt = altura del módulo sobre la losa. */
  var AZ_CUARTO = 2.6, AZ_PERGOLA = 2.7, PG_CP = 0.09; // alturas sobre la losa (m) e inclinación de los módulos que techan (rad, ~5°)
  function azoteaSk(p) {
    var sk = p.sk; if (!sk || !sk.levels || !(sk.W > 0) || !(sk.D > 0)) return null;
    // proyectos guardados antes de que la azotea viajara con los planos: se lee de su boceto, si sigue siendo el mismo dibujo
    if (sk.azotea === undefined && sk.by === 'Boceto CAD' && window.BocetoMotor) {
      sk.azotea = null;
      try { var M = window.BocetoMotor, R = p.boceto ? M.aDistribucion(M.sanear ? M.sanear(p.boceto) : p.boceto) : null; if (R && R.sk && Math.abs(R.sk.W - sk.W) < 0.05 && Math.abs(R.sk.D - sk.D) < 0.05) sk.azotea = R.sk.azotea || null; } catch (e) { }
    }
    return sk.azotea && Array.isArray(sk.azotea.rooms) ? sk.azotea : null;
  }
  /* Pérgola solar: una pérgola dibujada sin módulos encima se techa con los del proyecto, aunque en el boceto estén aparte o solo se haya
     pedido un número de paneles. Si no caben en la dibujada, crece (o se corre) hasta el lugar libre donde quepan, sin tapar patios, cuartos
     ni tinacos; sus muebles se van con ella. Lo que no quepa sigue en la losa. */
  var N_PV = new WeakMap(); // módulos del último cálculo de cada distribución (p.sk): láminas, 3D y recorrido usan el mismo número
  function techaPergola(p, W, D, n, A) {
    var g = A.pergolas.slice().sort(function (a, b) { return b.w * b.h - a.w * a.h; })[0], V = A.paneles, L = null, i;
    if (!g || !(n > 0) || V.some(function (q) { return q.top; })) return;
    var rf = roofOpts(p.energy && p.energy.roof); if (rf && rf.carport) return; // el carport configurado lleva su propia estructura
    var rd = roofDims(p, W, D), t0 = rd.real ? roofToBldg(rd, W, D) : { k: 1, ox: 0, oy: 0 }, e1 = Math.abs(t0.k - 1) < 0.02; // azotea medida distinta al edificio: módulos a la misma escala que su acomodo
    var G = { x: g.x, y: g.y, w: g.w, h: g.h }, rz = roofZones(p, W, D), es = function (q) { return { x0: q.x - 0.2, y0: q.y - 0.2, x1: q.x + q.w + 0.2, y1: q.y + q.h + 0.2 }; };
    var no = A.cuartos.concat(patios(p, W, D)).map(es).concat(A.tinacos.map(function (q) { return { x0: q.x, y0: q.y, x1: q.x + q.w, y1: q.y + q.h }; }), rz ? rz.no.map(function (b) { return { x0: t0.ox + b.x0 * t0.k, y0: t0.oy + b.y0 * t0.k, x1: t0.ox + b.x1 * t0.k, y1: t0.oy + b.y1 * t0.k }; }) : []), m = 0.25;
    function libre(x, y, w, h) { return x > m - 1e-6 && y > m - 1e-6 && x + w < W - m + 1e-6 && y + h < D - m + 1e-6 && !no.some(function (b) { return hit(x, y, w, h, b); }); }
    // 1) los módulos dibujados forman un bloque: la pérgola los cubre donde están (y quedan juntos, ver juntaTecho)
    if (V.length >= n && e1) {
      var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, m2 = 0, J = V.map(function (q) { return { x: q.x, y: q.y, w: q.w, h: q.h }; });
      var lim = function (a, l) { return J.reduce(function (t, q) { return [Math.min(t[0], q[a]), Math.max(t[1], q[a] + q[l])]; }, [Infinity, -Infinity]); }, lx = lim('x', 'w'), ly = lim('y', 'h');
      juntaTecho(J, { x: lx[0], y: ly[0], w: lx[1] - lx[0], h: ly[1] - ly[0] }); J.forEach(function (q) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x + q.w); y1 = Math.max(y1, q.y + q.h); m2 += q.w * q.h; });
      if (x0 > m && y0 > m && x1 < W - m && y1 < D - m && m2 > (x1 - x0) * (y1 - y0) * 0.7) {
        x0 = Math.max(m, x0 - 0.15); y0 = Math.max(m, y0 - 0.15); x1 = Math.min(W - m, x1 + 0.15); y1 = Math.min(D - m, y1 + 0.15);
        if (libre(x0, y0, x1 - x0, y1 - y0)) { G = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; L = J; }
      }
    }
    // 2) caben en la pérgola tal como se dibujó
    if (!L && e1) { var c = bestGrid({ x0: g.x, y0: g.y, x1: g.x + g.w, y1: g.y + g.h }, [], 0.05, 'compacto'); if (c.length >= n) L = c.slice(0, n); }
    // 3) crece: el bloque compacto que los lleve todos (o los más que quepan), lo más cerca posible de la dibujada
    if (!L) {
      var cx = g.x + g.w / 2, cy = g.y + g.h / 2, best = null;
      [[FV.panelA, FV.panelL, FV.panelL + 0.02], [FV.panelL, FV.panelA, FV.panelA + 0.02]].forEach(function (t) {
        var pw = (t[0] + 0.02) * t0.k, ph = t[2] * t0.k;
        for (var co = 1; co * pw + 0.3 <= W - 2 * m; co++) for (var fi = 1; fi * ph + 0.3 <= D - 2 * m && (fi - 1) * co < n; fi++) {
          var w = co * pw + 0.3, h = fi * ph + 0.3, k = Math.min(n, co * fi); if (best && k < best.k) continue;
          var forma = Math.max(0, Math.max(w, h) / Math.min(w, h) - 2.2) * 1.5 + (co * fi - k) * 0.3;
          if (best && k === best.k && forma >= best.v) continue;
          for (var x = m; x + w <= W - m + 0.01; x += 0.25) for (var y = m; y + h <= D - m + 0.01; y += 0.25) {
            var v = forma + Math.hypot(x + w / 2 - cx, y + h / 2 - cy) * 0.25;
            if ((!best || k > best.k || v < best.v - 1e-6) && libre(x, y, w, h)) best = { k: k, v: v, x: x, y: y, w: w, h: h, co: co, pw: pw, ph: ph, a: t[0] * t0.k, l: t[1] * t0.k };
          }
        }
      });
      if (!best) return;
      G = best; L = []; for (i = 0; i < best.k; i++) L.push({ x: best.x + 0.16 + (i % best.co) * best.pw, y: best.y + 0.15 + Math.floor(i / best.co) * best.ph, w: best.a, h: best.l });
    }
    var dx = G.x + G.w / 2 - g.x - g.w / 2, dy = G.y + G.h / 2 - g.y - g.h / 2, en = function (o, x, y) { return x > o.x && x < o.x + o.w && y > o.y && y < o.y + o.h; }, ox = g.x + g.w / 2, oy = g.y + g.h / 2;
    A.mob.forEach(function (q) {
      if (q.k === 'pergola') { if (Math.abs(q.x - ox) < 0.05 && Math.abs(q.y - oy) < 0.05) Object.assign(q, { x: G.x + G.w / 2, y: G.y + G.h / 2, w: G.w, d: G.h, a: 0 }); }
      else if (en(g, q.x, q.y) && !en(G, q.x, q.y)) { q.x += dx; q.y += dy; }
    });
    Object.assign(g, { x: G.x, y: G.y, w: G.w, h: G.h, a: 0 }); juntaTecho(L, g); A.paneles = L.map(function (q) { return techo(q, g); });
  }
  // El techo es continuo: los módulos de una pérgola se juntan (2 cm entre ellos) y quedan al centro, aunque se hayan dibujado con separación
  function juntaTecho(V, g) {
    if (V.length < 2) return V;
    [['x', 'w'], ['y', 'h']].forEach(function (e) {
      var a = e[0], l = e[1], S = V.slice().sort(function (p, q) { return p[a] - q[a]; }), fin = S[0][a] + S[0][l], c = 0;
      S.forEach(function (q) { q[a] -= c; if (q[a] > fin + 0.02) { c += q[a] - fin - 0.02; q[a] = fin + 0.02; } fin = Math.max(fin, q[a] + q[l]); });
      var d = g[a] + g[l] / 2 - (S[0][a] + fin) / 2; V.forEach(function (q) { q[a] += d; });
    });
    return V;
  }
  function techo(o, g) { g.solar = (g.solar || 0) + 1; o.top = true; o.hz = g.hz; o.cp = PG_CP; o.alt = g.hz + 0.26 + Math.tan(PG_CP) * (g.y + g.h / 2 - o.y - o.h / 2); return o; }
  // n: módulos del sistema (sin él, los del último cálculo)
  function azotea(p, W, D, n) {
    var A = azoteaSk(p); if (!A || (p.sk.levels.length !== Math.max(1, p.floors | 0))) return null;
    var kx = W / p.sk.W, ky = D / p.sk.D, ll = function (q) { return q || []; };
    // pieza girada: su caja en planta (el giro del boceto va en radianes)
    function caja(q) { var c = Math.abs(Math.cos(q.a || 0)), s = Math.abs(Math.sin(q.a || 0)), w = q.w * c + q.d * s, h = q.w * s + q.d * c, x = q.x * kx, y = q.y * ky; return { x: x - w / 2, y: y - h / 2, w: w, h: h, a: q.a || 0, k: q.k, fx: q.fx }; }
    var rooms = ll(A.rooms).map(function (q) { return { n: q.n, k: q.k || 'ext', x: q.x * kx, y: q.y * ky, w: q.w * kx, h: q.h * ky, g: q.g }; });
    var doors = ll(A.doors).map(function (d) { return { x: d.x * kx, y: d.y * ky, o: d.o === 'v' ? 'v' : 'h', w: (d.w || 0.9) * (d.o === 'v' ? ky : kx) }; });
    var cuartos = rooms.filter(function (q) { return q.k !== 'ext'; }).map(function (q) {
      var P = doors.map(function (d) {
        var h = d.o === 'h', a = h ? d.x - q.x : d.y - q.y, L = h ? q.w : q.h, c = h ? d.y : d.x, c0 = h ? q.y : q.x, c1 = c0 + (h ? q.h : q.w);
        if (a < -0.1 || a + d.w > L + 0.1) return null;
        return Math.abs(c - c0) < 0.15 ? { lado: h ? 'N' : 'O', a: a, w: d.w } : Math.abs(c - c1) < 0.15 ? { lado: h ? 'S' : 'E', a: a, w: d.w } : null;
      }).filter(Boolean);
      return { n: q.n, k: q.k, x: q.x, y: q.y, w: q.w, h: q.h, hz: AZ_CUARTO, puertas: P, electrico: q.k === 'serv' && !/lavad/i.test(q.n), escalera: /escalera/i.test(q.n) };
    });
    var pergolas = ll(A.mob).filter(function (q) { return q.k === 'pergola'; }).map(function (q) { return Object.assign(caja(q), { hz: AZ_PERGOLA }); });
    var eq = ll(A.eq).map(caja), paneles = eq.filter(function (q) { return q.k === 'panel'; }).map(function (q) {
      var cx = q.x + q.w / 2, cy = q.y + q.h / 2, g = pergolas.filter(function (o) { return cx > o.x && cx < o.x + o.w && cy > o.y && cy < o.y + o.h; })[0], o = { x: q.x, y: q.y, w: q.w, h: q.h };
      if (g) o.g = g; else o.alt = 0.5;
      return o;
    });
    pergolas.forEach(function (g) { var V = paneles.filter(function (o) { return o.g === g; }); juntaTecho(V, g); V.forEach(function (o) { delete o.g; techo(o, g); }); });
    var R = { rooms: rooms, doors: doors, wins: ll(A.wins).map(function (d) { return { x: d.x * kx, y: d.y * ky, o: d.o === 'v' ? 'v' : 'h', w: d.w * (d.o === 'v' ? ky : kx) }; }), cuartos: cuartos, pergolas: pergolas, paneles: paneles,
      equipo: eq.filter(function (q) { return q.k !== 'panel' && q.k !== 'tinaco'; }), tinacos: eq.filter(function (q) { return q.k === 'tinaco'; }), mob: ll(A.mob).map(function (q) { return Object.assign({}, q, { x: q.x * kx, y: q.y * ky }); }) };
    techaPergola(p, W, D, n == null ? N_PV.get(p.sk) || 0 : n, R); return R;
  }
  // Pérgola de la fachada mejorada (azotea plana). Si la azotea dibujada ya trae pérgola, o sus cuartos ocupan ese lugar, manda la dibujada.
  function pergolaFx(p, W, D) {
    var FX = window.RinovaFachada, fx = p.fx; if (!fx || !fx.on || !fx.opts || !fx.opts.pergola || !FX || !FX.pergolaX) return null;
    var q = FX.pergolaX(p, W); if (!q) return null;
    var h = pergolaFondo(p, W, D, q.x0, q.x1), o = { x: q.x0, y: D - 0.4 - h, w: q.x1 - q.x0, h: h, hz: q.h }, A = azotea(p, W, D);
    if (A && (A.pergolas.length || A.cuartos.concat(A.paneles).some(function (c) { return c.x < o.x + o.w && c.x + c.w > o.x && c.y < o.y + o.h && c.y + c.h > o.y; }))) return null;
    return o;
  }
  // Fondo libre para la pérgola de la azotea: del frente hacia atrás, sin invadir el patio
  function pergolaFondo(p, W, D, x0, x1) {
    return patios(p, W, D).reduce(function (m, q) { return q.x < x1 && q.x + q.w > x0 ? Math.min(m, Math.max(2, D - 0.6 - q.y - q.h)) : m; }, D * 0.55);
  }
  function polyArea(z) { if (!z.poly) return (z.x1 - z.x0) * (z.y1 - z.y0); var a = 0, P = z.poly; for (var i = 0, j = P.length - 1; i < P.length; j = i++) a += (P[j].x + P[i].x) * (P[j].y - P[i].y); return Math.abs(a / 2); }
  // Zonas útiles y obstáculos de la azotea en metros (coordenadas de la azotea); null = toda la azotea
  function roofZones(p, W, D) {
    var rf = roofOpts(p.energy && p.energy.roof); if (!rf || !rf.zones.length) return null;
    var d = roofDims(p, W, D), m = function (z) { var o = { x0: z.x * d.W, y0: z.y * d.D, x1: (z.x + z.w) * d.W, y1: (z.y + z.h) * d.D, hz: z.hz }; if (z.pts) o.poly = z.pts.map(function (q) { return { x: q.x * d.W, y: q.y * d.D }; }); return o; };
    // 'top': obstáculo con paneles encima (pérgola, techumbre): no deja pasar el arreglo de la losa, pero lleva su propio arreglo
    var ok = rf.zones.filter(function (z) { return z.t === 'ok'; }).map(m), no = rf.zones.filter(function (z) { return z.t === 'no'; }).map(m), top = rf.zones.filter(function (z) { return z.t === 'top'; }).map(m);
    return { ok: ok, no: no, top: top, area: ok.reduce(function (s, z) { return s + polyArea(z); }, 0), topArea: top.reduce(function (s, z) { return s + (z.x1 - z.x0) * (z.y1 - z.y0); }, 0) };
  }
  // Carport: todos los módulos juntos sobre una sola estructura elevada. Se acomodan dentro del área del carport
  // (vértices libres, o el área de paneles / la azotea) sin encimarse con los obstáculos, en un grupo compacto
  // alrededor del centro del área. Cada módulo lleva su altura sobre la losa (hz) y la inclinación del carport (cp, rad).
  function carportArea(p, W, D) {
    var rf = roofOpts(p.energy && p.energy.roof), cp = rf && rf.carport; if (!cp) return null;
    var d = roofDims(p, W, D);
    if (cp.pts) return cp.pts.map(function (q) { return { x: q.x * d.W, y: q.y * d.D }; });
    var rz = roofZones(p, W, D), r = { x0: 0.3, y0: 0.3, x1: d.W - 0.3, y1: d.D - 0.3 };
    if (rz && rz.ok.length) r = { x0: Math.max(0, Math.min.apply(null, rz.ok.map(function (z) { return z.x0; }))), y0: Math.max(0, Math.min.apply(null, rz.ok.map(function (z) { return z.y0; }))), x1: Math.min(d.W, Math.max.apply(null, rz.ok.map(function (z) { return z.x1; }))), y1: Math.min(d.D, Math.max.apply(null, rz.ok.map(function (z) { return z.y1; }))) };
    return rectPts(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
  }
  function carportBlock(p, W, D, n) {
    var rf = roofOpts(p.energy && p.energy.roof), cp = rf && rf.carport; if (!cp) return null;
    var P = carportArea(p, W, D), rz = roofZones(p, W, D), blocks = rz ? rz.no.concat(rz.top) : [];
    var xs = P.map(function (q) { return q.x; }), ys = P.map(function (q) { return q.y; }), area = { x0: Math.min.apply(null, xs), y0: Math.min.apply(null, ys), x1: Math.max.apply(null, xs), y1: Math.max.apply(null, ys), poly: P };
    // módulos juntos (2 cm entre ellos), en la orientación donde caben más, sin tocar obstáculos
    // cuadrícula alineada (las columnas no se recorren al pasar un obstáculo: el hueco queda donde está el obstáculo)
    var grid = function (pw, ph) {
      var o = [], g = 0.02, mm = 0.05;
      for (var y = area.y0 + mm; y + ph <= area.y1 - mm + 1e-6; y += ph + g) for (var x = area.x0 + mm; x + pw <= area.x1 - mm + 1e-6; x += pw + g) {
        if (!rectInPoly(x, y, pw, ph, P)) continue;
        if (blocks.some(function (bk) { return hit(x, y, pw, ph, bk); })) continue;
        o.push({ x: x, y: y, w: pw, h: ph });
      }
      return o;
    };
    var a = grid(FV.panelA, FV.panelL), b = grid(FV.panelL, FV.panelA), all = b.length > a.length ? b : a;
    var cap = all.length, m = Math.min(n, cap);
    if (!m) return { list: [], cap: cap, box: null, pts: P, h0: cp.h0, h1: cp.h1, ang: 0, cols: 0, rows: 0 };
    // si sobran lugares: el grupo más compacto alrededor del centro del área
    var cx = (area.x0 + area.x1) / 2, cy = (area.y0 + area.y1) / 2, sel = all;
    if (m < cap) sel = all.map(function (q, i) { return { q: q, i: i, d: Math.hypot(q.x + q.w / 2 - cx, q.y + q.h / 2 - cy) }; }).sort(function (u, v) { return u.d - v.d || u.i - v.i; }).slice(0, m).sort(function (u, v) { return u.i - v.i; }).map(function (u) { return u.q; });
    var bx = { x0: Math.min.apply(null, sel.map(function (q) { return q.x; })), y0: Math.min.apply(null, sel.map(function (q) { return q.y; })), x1: Math.max.apply(null, sel.map(function (q) { return q.x + q.w; })), y1: Math.max.apply(null, sel.map(function (q) { return q.y + q.h; })) };
    var bh = Math.max(0.5, bx.y1 - bx.y0), ang = Math.atan2(cp.h1 - cp.h0, bh), out = sel.map(function (q) { var c = q.y + q.h / 2; return { x: q.x, y: q.y, w: q.w, h: q.h, top: true, hz: Math.round((cp.h0 + (cp.h1 - cp.h0) * (bx.y1 - c) / bh) * 100) / 100, cp: ang }; });
    var rows = {}, cols = {}; out.forEach(function (q) { rows[Math.round(q.y * 10)] = 1; cols[Math.round(q.x * 10)] = 1; });
    return { list: out, cap: cap, box: bx, pts: P, h0: cp.h0, h1: cp.h1, ang: ang, cols: Object.keys(cols).length, rows: Object.keys(rows).length };
  }
  // Acomodo en coordenadas de la azotea (medidas reales si las hay)
  function pvLayoutRoof(p, W, D, n) {
    var cb = carportBlock(p, W, D, n); if (cb) return cb.list;
    var d = roofDims(p, W, D), rf = roofOpts(p.energy && p.energy.roof), rack = rf ? rf.rack : 'normal';
    var pg = d.real ? null : pergolaFx(p, W, D), A = azotea(p, W, D, n), rz = roofZones(p, W, D), pre = [];
    if (A && d.real) { // en coordenadas de la azotea medida; solo si hay pérgola solar que respetar
      var tr = roofToBldg(d, W, D), aR = function (q) { return Object.assign({}, q, { x: (q.x - tr.ox) / tr.k, y: (q.y - tr.oy) / tr.k, w: q.w / tr.k, h: q.h / tr.k }); };
      A = A.paneles.some(function (q) { return q.top; }) ? { paneles: A.paneles.filter(function (q) { return q.top; }).map(aR), cuartos: A.cuartos.map(aR), pergolas: A.pergolas.map(aR), tinacos: A.tinacos.map(aR) } : null;
    }
    var av = pg ? { x0: pg.x - 0.2, x1: pg.x + pg.w + 0.2, y0: pg.y - 0.2, y1: D } : null;
    // La pérgola trabaja doble: los módulos son su techo (dan sombra a la terraza) y generan. Se llena primero; el resto va en la losa.
    if (!rz) {
      if (A) pre = A.paneles.map(function (q) { return Object.assign({}, q); });
      if (pg) pre = pre.concat(juntaTecho(bestGrid({ x0: pg.x, y0: pg.y, x1: pg.x + pg.w, y1: pg.y + pg.h }, [], 0.05, 'compacto'), pg).map(function (q) { q.top = true; q.cp = PG_CP; q.hz = pg.hz + 0.25 + Math.tan(PG_CP) * (pg.y + pg.h / 2 - q.y - q.h / 2); return q; }));
    } else if (A) pre = A.paneles.filter(function (q) { return q.top; }).map(function (q) { return Object.assign({}, q); }); // con zonas marcadas: primero la pérgola; el resto, en sus zonas
    if (pre.length >= n) return pre.slice(0, n);
    // lo dibujado en la azotea (cuartos, pérgolas, tinacos, módulos) no se encima con el arreglo de la losa
    var azB = A ? A.cuartos.concat(A.pergolas, A.tinacos, pre).map(function (q) { return { x0: q.x - 0.1, y0: q.y - 0.1, x1: q.x + q.w + 0.1, y1: q.y + q.h + 0.1 }; }) : [];
    var pt = d.real ? [] : patios(p, W, D).map(function (q) { return { x0: q.x - 0.2, y0: q.y - 0.2, x1: q.x + q.w + 0.2, y1: q.y + q.h + 0.2 }; });
    var blocks = (rz ? rz.no.concat(rz.top) : []).concat(av ? [av] : [], pt, azB), out = [];
    if (rz && rz.ok.length) rz.ok.forEach(function (z) {
      // los módulos de una zona no se enciman con los de las zonas anteriores
      var placed = out.map(function (q) { return { x0: q.x, y0: q.y, x1: q.x + q.w, y1: q.y + q.h }; });
      out = out.concat(bestGrid(z, blocks.concat(placed), 0.15, rack));
    });
    else out = bestGrid({ x0: 0, y0: 0, x1: d.W, y1: d.D }, blocks, 0.8, rack);
    // después, los arreglos sobre pérgolas o techumbres (marcados con «paneles encima»)
    if (rz) rz.top.forEach(function (z) { bestGrid(z, [], 0.1, 'compacto').forEach(function (q) { q.top = true; q.hz = z.hz || 2.6; out.push(q); }); });
    return pre.concat(out).slice(0, n);
  }
  // Acomodo en coordenadas del edificio del proyecto (3D, recorrido, plantas): si la azotea real mide distinto, se escala a la huella
  // Escala uniforme (sin deformar los módulos) y centrada: si la azotea real no mide igual que el edificio, el acomodo
  // se ve como una copia proporcional en lugar de filas aplastadas. Con «Ajustar el proyecto» la escala es 1.
  function roofToBldg(d, W, D) { var k = Math.min(W / d.W, D / d.D); return { k: k, ox: (W - d.W * k) / 2, oy: (D - d.D * k) / 2 }; }
  function pvLayout(p, W, D, n) {
    var d = roofDims(p, W, D), L = pvLayoutRoof(p, W, D, n);
    if (!d.real) return L;
    var t = roofToBldg(d, W, D);
    return L.map(function (q) { return { x: t.ox + q.x * t.k, y: t.oy + q.y * t.k, w: q.w * t.k, h: q.h * t.k, top: q.top, hz: q.hz, cp: q.cp, alt: q.alt }; });
  }
  function roofCapacity(p, W, D) { return pvLayoutRoof(p, W, D, 9999).length; }
  function energy(p, r) {
    var e = energyOpts(p); if (!e.solar && !e.chargers && e.battery === 'no') { if (p.sk) N_PV.set(p.sk, 0); return null; }
    var f = r.city ? r.city.f : 1, lat = r.city ? r.city.lat : 20, H = hsp(lat), use = TIPOS[p.type] ? TIPOS[p.type].use : 'res';
    var chargers = Math.min(e.chargers, Math.max(0, p.parking | 0)), mes = consumo(p, r, chargers), off = e.battery === 'aislado';
    var o = { opts: e, hsp: H, mensual: mes, chargers: chargers, chargerKw: FV.cargadorKw, items: [], circ: [], total: 0 };
    if (p.sk) N_PV.set(p.sk, 0);
    var cap = roofCapacity(p, r.W, r.D);
    if (e.solar || off) {
      var need = mes * (off ? Math.max(1.25, e.cover) : e.cover) / (H * 30 * FV.pr), byCover = Math.max(2, Math.ceil(need * 1000 / FV.panelW)), want = e.exact ? e.n : byCover;
      o.exact = e.exact; o.panelsCover = byCover; o.panelsFull = Math.max(2, Math.ceil(mes / (H * 30 * FV.pr) * 1000 / FV.panelW));
      var rz = roofZones(p, r.W, r.D), rd = roofDims(p, r.W, r.D); o.roofArea = rz ? rz.area : null; o.roofPlan = !!e.roof;
      o.roofTop = rz ? rz.top.length : 0;
      var cpOn = !!(e.roof && e.roof.carport);
      if (rz && !cpOn && (rz.top.length || rz.no.length)) {
        // ¿cuántos caben sin y con paneles encima de los obstáculos? (para avisar cuántos faltan en cada caso)
        var asT = function (t) { var q = Object.assign({}, p, { energy: Object.assign({}, p.energy, { roof: Object.assign({}, e.roof, { zones: e.roof.zones.map(function (z) { return z.t === 'ok' ? z : Object.assign({}, z, { t: t(z) }); }) }) }) }); return pvLayoutRoof(q, r.W, r.D, 9999).length; };
        o.capSinTop = asT(function () { return 'no'; }); o.capConTodo = asT(function () { return 'top'; });
      }
      o.roofW = rd.W; o.roofD = rd.D; o.roofReal = rd.real; o.rack = e.roof ? e.roof.rack : 'normal';
      o.panelsWanted = want; o.roofMax = cap; o.panels = Math.min(want, cap); o.fits = want <= cap; if (p.sk) N_PV.set(p.sk, o.panels);
      o.kwp = o.panels * FV.panelW / 1000; o.gen = o.kwp * H * 30 * FV.pr; o.cobertura = o.gen / mes;
      o.layoutRoof = pvLayoutRoof(p, r.W, r.D, o.panels);
      // obstáculos y pérgolas para el 3D, en coordenadas del edificio (caja que los encierra)
      var tb = rd.real ? roofToBldg(rd, r.W, r.D) : { k: 1, ox: 0, oy: 0 };
      if (rz) { var ob = function (top) { return function (z) { return { x: tb.ox + z.x0 * tb.k, y: tb.oy + z.y0 * tb.k, w: (z.x1 - z.x0) * tb.k, h: (z.y1 - z.y0) * tb.k, top: top, hz: top ? z.hz || 2.6 : 0 }; }; }; o.obst = rz.no.map(ob(false)).concat(rz.top.map(ob(!cpOn))); }
      // Carport: estructura de acero inclinada bajo el bloque de módulos (en el 3D, el render y el recorrido)
      if (cpOn) {
        var cb = carportBlock(p, r.W, r.D, o.panels);
        if (cb && cb.box) {
          var bx = cb.box; o.carport = { h0: cb.h0, h1: cb.h1, ang: cb.ang, cols: cb.cols, rows: cb.rows, box: bx, pts: cb.pts, w: bx.x1 - bx.x0, d: bx.y1 - bx.y0 };
          (o.obst = o.obst || []).push({ x: tb.ox + bx.x0 * tb.k, y: tb.oy + bx.y0 * tb.k, w: (bx.x1 - bx.x0) * tb.k, h: (bx.y1 - bx.y0) * tb.k, top: true, cp: true, hz: cb.h0, hz1: cb.h1 });
        } else o.carport = { h0: e.roof.carport.h0, h1: e.roof.carport.h1, box: null, pts: cb ? cb.pts : null };
      }
      o.roofFit = !rd.real || (Math.abs(r.W - rd.W) < 0.3 && Math.abs(r.D - rd.D) < 0.3);
      o.layout = pvLayout(p, r.W, r.D, o.panels);
      // módulos que además techan una pérgola (sombra + energía)
      o.pergolaSolar = o.carport ? 0 : o.layout.filter(function (q) { return rz ? q.alt != null : q.top; }).length;
      o.inversorKw = Math.max(3, Math.ceil(o.kwp * (off ? 1 : 0.9)));
      o.items.push({ n: 'Sistema fotovoltaico ' + nf(o.kwp) + ' kWp (' + o.panels + ' módulos de ' + FV.panelW + ' W)', v: o.kwp * FV.kwp * f });
      if (!off) o.items.push({ n: 'Interconexión con CFE y medidor bidireccional', v: FV.tramite * f });
      o.circ.push({ use: 'Inversor FV ' + o.inversorKw + ' kW', br: o.inversorKw > 7 ? '2P-50A' : '2P-40A', kw: 0 });
    }
    if (e.battery !== 'no') {
      var daily = mes / 30;
      o.kwh = off ? Math.ceil(daily * 1.5 / 0.9 / 5) * 5 : Math.max(5, Math.min(30, Math.ceil(daily * 0.35 / 5) * 5));
      o.autonomia = o.kwh * 0.9 / daily; // días con el consumo promedio
      o.hibridoKw = Math.max(5, Math.ceil(off ? (o.kwp || 5) * 1.1 : 5));
      o.items.push({ n: 'Baterías de litio LFP ' + o.kwh + ' kWh', v: o.kwh * FV.kwh * f });
      o.items.push({ n: 'Inversor híbrido ' + o.hibridoKw + ' kW' + (off ? ' para sistema aislado' : ' con respaldo'), v: o.hibridoKw * FV.hibrido * f });
    }
    if (chargers) {
      o.items.push({ n: chargers + ' cargador(es) para auto eléctrico nivel 2 de ' + FV.cargadorKw + ' kW', v: chargers * FV.cargador * f });
      for (var i = 0; i < chargers; i++) o.circ.push({ use: 'Cargador de auto eléctrico ' + (i + 1), br: '2P-40A', kw: FV.cargadorKw * (i ? 0.5 : 1) });
    }
    o.total = o.items.reduce(function (s, x) { return s + x.v; }, 0);
    var tar = FV.tarifa[use] || FV.tarifa.res;
    o.ahorroMes = (o.gen ? Math.min(o.gen, mes) : 0) * tar + (off ? 250 : 0); // aislado: sin cargo fijo ni contrato
    var fvCost = o.items.filter(function (x) { return (off ? /fotovoltaico|Baterías|híbrido/ : /fotovoltaico|Interconexión/).test(x.n); }).reduce(function (s, x) { return s + x.v; }, 0);
    o.retorno = o.ahorroMes > 0 ? fvCost / (o.ahorroMes * 12) : null;
    o.co2 = (o.gen || 0) * 12 * FV.co2 / 1000; // t/año
    o.tarifa = tar;
    o.fv = fvDesign(o);
    return o;
  }
  /* ---------- Ingeniería del diagrama unifilar fotovoltaico (prediseño, NOM-001-SEDE-2012 art. 690) ----------
     Módulo de referencia 550 W: Voc 49.6 V, Vmp 41.9 V, Isc 14.0 A, Imp 13.1 A, coef. Voc −0.27 %/°C (−10 °C mínima). */
  var MOD = { voc: 49.6, vmp: 41.9, isc: 14.0, imp: 13.1, kv: -0.0027, tmin: -10 };
  var BREAKERS = [15, 20, 30, 40, 50, 60, 70, 80, 90, 100, 125, 150, 175, 200, 225, 250, 300, 350, 400, 500, 600, 800];
  var AWG = [['14', 20], ['12', 25], ['10', 35], ['8', 50], ['6', 65], ['4', 85], ['3', 100], ['2', 115], ['1', 130], ['1/0', 150], ['2/0', 175], ['3/0', 200], ['4/0', 230], ['250 kcmil', 255], ['300 kcmil', 285], ['350 kcmil', 310], ['500 kcmil', 380]];
  function breakerFor(a) { for (var i = 0; i < BREAKERS.length; i++) if (BREAKERS[i] >= a) return BREAKERS[i]; return Math.ceil(a / 100) * 100; }
  function awgFor(a) { for (var i = 0; i < AWG.length; i++) if (AWG[i][1] >= a) return AWG[i][0]; return AWG[AWG.length - 1][0] + ' (2 por fase)'; }
  function fvDesign(o) {
    if (!o || !o.panels) return null;
    var n = o.panels, kwac = o.inversorKw, tri = kwac > 10;
    // Inversores: residencial monofásico hasta 10 kW (600 V CD); comercial trifásico hasta 50 kW por equipo (1000 V CD)
    var unit = !tri ? kwac : kwac <= 50 ? kwac : 50, nInv = Math.max(1, Math.ceil(kwac / unit)), invKw = Math.ceil(kwac / nInv);
    var vmax = tri ? 1000 : 600, vocCold = MOD.voc * (1 + MOD.kv * (MOD.tmin - 25)), maxLen = Math.floor(vmax / vocCold), minLen = tri ? 8 : 5;
    var mppt = tri ? (invKw > 30 ? 4 : invKw > 15 ? 3 : 2) : (invKw > 5 ? 2 : 1);
    var invs = [], left = n;
    for (var i = 0; i < nInv; i++) {
      var mods = Math.round(left / (nInv - i)); left -= mods;
      var ns = Math.max(1, Math.ceil(mods / maxLen)), strings = [], m2 = mods;
      for (var k = 0; k < ns; k++) { var len = Math.round(m2 / (ns - k)); m2 -= len; strings.push(len); }
      invs.push({ kw: invKw, mods: mods, strings: strings, mppt: Math.min(mppt, ns) });
    }
    var vac = tri ? 220 : 220, iac = invKw * 1000 / (tri ? Math.sqrt(3) * vac : vac), brk = breakerFor(iac * 1.25);
    var iTot = kwac * 1000 / (tri ? Math.sqrt(3) * vac : vac), brkTot = breakerFor(iTot * 1.25);
    var longest = Math.max.apply(null, invs.map(function (v) { return Math.max.apply(null, v.strings); }));
    return {
      tri: tri, fases: tri ? '3F-4H 220/127 V' : '1F-3H 220/127 V', invs: invs, nInv: nInv, invKw: invKw, vmax: vmax,
      maxLen: maxLen, minLen: minLen, short: invs.some(function (v) { return v.strings.some(function (l) { return l < minLen; }); }),
      vocStr: longest * vocCold, vmpStr: longest * MOD.vmp, iscStr: MOD.isc, fusible: 25, cableCD: '10 AWG FV (PV Wire) 90 °C',
      iac: iac, brkInv: brk, awgInv: awgFor(iac * 1.25), iTot: iTot, brkTot: brkTot, awgTot: awgFor(iTot * 1.25),
      bat: o.kwh ? { kwh: o.kwh, kw: o.hibridoKw, brk: breakerFor(o.hibridoKw * 1000 / 48 * 1.25), v: 48 } : null,
      ev: o.chargers ? { n: o.chargers, kw: o.chargerKw, brk: 40, awg: '8' } : null,
      aislado: o.opts.battery === 'aislado', mod: MOD
    };
  }
  function nf(v) { return (Math.round(v * 100) / 100).toLocaleString('es-MX', { maximumFractionDigits: 2 }); }

  window.RinovaProyecto = {
    ESTADOS: ESTADOS, TIPOS: TIPOS, tiposPropios: tiposPropios, agregarTipo: agregarTipo, quitarTipo: quitarTipo, tipoNombre: tipoNombre, tipoOptions: tipoOptions, tipoBaseOptions: tipoBaseOptions, DISTRIBUCION: DISTRIBUCION, PISOS: PISOS,
    loc: loc, normalizeLoc: normalizeLoc, program: program, EQUIPO: EQUIPO, JARDIN: JARDIN, ESPACIOS: ESPACIOS, ETIQUETAS: ETIQUETAS,
    FV: FV, BATERIA: BATERIA, energy: energy, energyOpts: energyOpts, pvLayout: pvLayout, pvLayoutRoof: pvLayoutRoof, patios: patios, azotea: azotea, pergolaFx: pergolaFx, pergolaFondo: pergolaFondo, carportBlock: carportBlock, carportArea: carportArea, roofDims: roofDims, roofZones: roofZones, roofOpts: roofOpts, fvDesign: fvDesign,
    useOf: useOf, kindOfRoom: kindOfRoom, deptoRooms: deptoRooms, gardenItems: gardenItems, siteYard: siteYard, terreno: terreno, gardenNeed: gardenNeed, amenities: amenities, analyze: analyze, parkingRequired: parkingRequired, pbEstac: pbEstac, pbEstacTipo: pbEstacTipo, LADOS: LADOS, deptoArea: deptoArea, minFor: minFor
  };
})();
