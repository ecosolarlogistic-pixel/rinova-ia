/* RINOVAIA — Render 3D del proyecto con giro 360°.
   Construye un modelo volumétrico (three.js, autoalojado en assets/js/vendor) a partir de la misma
   especificación de fachada que dibuja el alzado (RinovaFachada.spec): terreno, volúmenes por nivel,
   vanos, cancelería, celosías, balcones, volado, pérgola, cubierta, jardineras y luz según la hora.
   Controles propios: arrastrar para girar, rueda o pellizco para acercar, giro automático y grabación
   de una vuelta completa en video (MediaRecorder). Se carga solo cuando se abre la vista 3D. */
(function (global) {
  'use strict';
  var THREE_SRC = 'assets/js/vendor/three.min.js?v=0.160.1';
  var loading = null;
  function load() {
    if (global.THREE) return Promise.resolve(global.THREE);
    if (loading) return loading;
    loading = new Promise(function (res, rej) {
      var sc = document.createElement('script');
      sc.src = THREE_SRC; sc.async = true;
      sc.onload = function () { global.THREE ? res(global.THREE) : rej(new Error('three.js no cargó')); };
      sc.onerror = function () { loading = null; rej(new Error('No se pudo cargar el motor 3D. Revisa tu conexión.')); };
      document.head.appendChild(sc);
    });
    return loading;
  }
  function webgl() {
    try { var c = document.createElement('canvas'); return !!(global.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
  }

  /* ---------- Texturas procedurales (1 mosaico = TILE metros) ---------- */
  var TILE = 2.4;
  function canvasTex(T, draw, px) {
    var c = document.createElement('canvas'); c.width = c.height = px || 256;
    var g = c.getContext('2d'); draw(g, c.width);
    var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  function matTexture(T, M) {
    return canvasTex(T, function (g, n) {
      var k = n / TILE; // px por metro
      g.fillStyle = M.c; g.fillRect(0, 0, n, n);
      var t = M.tex, x, y, i;
      g.strokeStyle = M.c2; g.fillStyle = M.c2;
      if (t === 'tablero') { g.lineWidth = 1.5; for (y = 0; y <= n; y += 0.6 * k) { g.beginPath(); g.moveTo(0, y); g.lineTo(n, y); g.stroke(); } for (x = 0; x <= n; x += 1.2 * k) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, n); g.stroke(); }
        for (y = 0; y < n; y += 0.6 * k) for (x = 0; x < n; x += 1.2 * k) [[.15, .2], [.85, .2], [.15, .8], [.85, .8]].forEach(function (q) { g.beginPath(); g.arc(x + q[0] * 1.2 * k, y + q[1] * 0.6 * k, 1.6, 0, 7); g.fill(); }); }
      else if (t === 'ladrillo') { var bh = 0.15 * k, bw = 0.3 * k; for (i = 0, y = 0; y < n; y += bh, i++) for (x = -(i % 2) * bw / 2; x < n; x += bw) { g.fillStyle = (Math.floor(x + y) % 3) ? M.c : M.c2; g.fillRect(x + 1, y + 1, bw - 2, bh - 2); } g.fillStyle = '#D3C4B6'; g.globalAlpha = .55; for (y = 0; y < n; y += bh) g.fillRect(0, y, n, 1.2); g.globalAlpha = 1; }
      else if (t === 'piedra') { g.fillStyle = M.c2; g.fillRect(0, 0, n, n); var rs = 17; for (y = 0; y < n; y += 0.4 * k) for (x = -((y / k * 10) % 3) * 8; x < n; x += (0.45 + ((rs = (rs * 73) % 101) / 101) * 0.5) * k) { g.fillStyle = (rs % 3) ? M.c : '#9B8D78'; g.fillRect(x + 2, y + 2, (0.4 + (rs % 7) / 14) * k - 4, 0.4 * k - 4); } }
      else if (t === 'sillar') { g.lineWidth = 1.4; for (i = 0, y = 0; y <= n; y += 0.4 * k, i++) { g.beginPath(); g.moveTo(0, y); g.lineTo(n, y); g.stroke(); for (x = (i % 2) * 0.4 * k; x < n; x += 0.8 * k) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 0.4 * k); g.stroke(); } } }
      else if (t === 'madera') { for (x = 0, i = 0; x < n; x += 0.15 * k, i++) { g.fillStyle = i % 2 ? M.c2 : M.c; g.globalAlpha = .65 + (i % 3) * .12; g.fillRect(x, 0, 0.15 * k - 1.5, n); } g.globalAlpha = 1; }
      else if (t === 'panel') { g.lineWidth = 2; for (y = 0; y <= n; y += 1.2 * k) { g.beginPath(); g.moveTo(0, y); g.lineTo(n, y); g.stroke(); } for (x = 0; x <= n; x += 1.2 * k) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, n); g.stroke(); } }
      else { g.globalAlpha = .06; for (i = 0; i < 400; i++) { g.fillStyle = i % 2 ? '#000' : '#fff'; g.fillRect((i * 97) % n, (i * 57) % n, 2, 2); } g.globalAlpha = 1; }
    });
  }
  // Ajusta las UV de una caja para que la textura conserve su escala en metros en todas las caras.
  function boxUV(geo, w, h, d) {
    var uv = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (var f = 0; f < 6; f++) for (var v = 0; v < 4; v++) { var i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / TILE, uv.getY(i) * dims[f][1] / TILE); }
    uv.needsUpdate = true; return geo;
  }
  function skyTexture(T, hora) {
    var c = document.createElement('canvas'); c.width = 16; c.height = 256;
    var g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    var st = hora === 'noche' ? [['#05070D', 0], ['#0E1626', .38], ['#232B42', .5], ['#0B0F17', .56], ['#06080C', 1]]
      : hora === 'tarde' ? [['#1E2C4E', 0], ['#5E5F82', .3], ['#E2A37A', .46], ['#F6CF9C', .5], ['#776A62', .56], ['#3B3A3E', 1]]
        : [['#5E95CF', 0], ['#A9C9E8', .34], ['#E6EFF7', .5], ['#AEB2AE', .56], ['#6F746F', 1]];
    st.forEach(function (s) { gr.addColorStop(s[1], s[0]); });
    g.fillStyle = gr; g.fillRect(0, 0, 16, 256);
    var t = new T.CanvasTexture(c); t.mapping = T.EquirectangularReflectionMapping; t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  /* ---------- Escena ---------- */
  function create(canvas, opts) {
    var T = global.THREE;
    opts = opts || {};
    var renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    var mobile = Math.min(screen.width, screen.height) < 700;
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, mobile ? 1.75 : 2));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    var scene = new T.Scene();
    var camera = new T.PerspectiveCamera(38, 16 / 10, 0.3, 900);
    var pmrem = new T.PMREMGenerator(renderer);
    var root = new T.Group(); scene.add(root);
    var sun = new T.DirectionalLight(0xffffff, 2.4); sun.castShadow = true;
    sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
    scene.add(sun, sun.target);
    var hemi = new T.HemisphereLight(0xdfe8f2, 0x6b6656, 0.9); scene.add(hemi);
    var state = { rumbo: null, spec: null, hora: 'tarde', spin: true, az: 0.62, el: 0.26, rad: 30, tAz: 0.62, tEl: 0.26, tRad: 30, target: new T.Vector3(0, 4, 0), rec: false, dirty: true, lat: 19.4, month: 6, visible: true };
    var envRT = null, disposables = [];
    // Recorrido a pie (opts.walk): primera persona alrededor del modelo de la foto, con puntos de interés y recorrido guiado
    var walk = opts.walk ? { x: 0, z: 30, yaw: 0, pitch: 0.08, eye: 1.62, keys: {}, stick: { x: 0, y: 0 }, path: null, tour: null, info: null, placed: false, lookT: null, pitchT: null, cur: 0 } : null;

    function track(x) { disposables.push(x); return x; }
    function clear() {
      while (root.children.length) root.remove(root.children[0]);
      disposables.forEach(function (d) { if (d && d.dispose) d.dispose(); }); disposables = [];
    }
    function M(o) { return track(new T.MeshStandardMaterial(o)); }

    /* Luz del sol según latitud, mes y hora; luminarias, cielo, reflejos y encuadre (común a los dos modelos) */
    function lightSky(o) {
      var W = o.W, D = o.D, H = o.H, LW = o.LW, LD = o.LD, ZF = o.ZF, X0 = o.X0, night = state.hora === 'noche', dusk = state.hora === 'tarde';
      var mDark = M({ color: 0x262B33, roughness: 0.6 });
      function bx(mat, w, h, d, x, y, z) { var m = new T.Mesh(track(new T.BoxGeometry(w, h, d)), mat); m.position.set(x, y, z); root.add(m); }
      // ---- Luz
      var hour = state.hora === 'dia' ? 12.5 : state.hora === 'tarde' ? 17.6 : 21;
      var sp = global.RinovaFacade ? global.RinovaFacade.sun(state.lat, state.month, hour) : { elevation: 40, hourAngle: 0 };
      var el = night ? 35 : Math.max(dusk ? 9 : 20, sp.elevation), az = night ? -0.5 : sp.hourAngle * Math.PI / 180;
      // Con la geoubicación (rumbo de la fachada) el sol sale del azimut real respecto a la fachada (+z = hacia donde mira)
      if (!night && state.rumbo != null && global.RinovaGeo) { var gs = global.RinovaGeo.sun(state.lat, Math.round((state.month - 0.5) * 30.4), hour); el = Math.max(dusk ? 9 : 14, gs.el); az = (gs.az - state.rumbo) * Math.PI / 180; }
      var R = Math.max(W, D, H) * 2.2;
      sun.position.set(-Math.sin(az) * Math.cos(el * Math.PI / 180) * R, Math.sin(el * Math.PI / 180) * R, Math.cos(az) * Math.cos(el * Math.PI / 180) * R * 0.85 + R * 0.15);
      sun.target.position.set(0, 0, 0);
      sun.color.set(night ? 0x8fa6d6 : dusk ? 0xffc48a : 0xfff4e2); sun.intensity = night ? 0.7 : dusk ? 2.4 : 2.6;
      var ext = Math.max(LW, LD, H) * 0.85, cam = sun.shadow.camera; cam.left = -ext; cam.right = ext; cam.top = ext; cam.bottom = -ext; cam.near = 0.5; cam.far = R * 3; cam.updateProjectionMatrix();
      hemi.color.set(night ? 0x4a5d84 : dusk ? 0xf6dcc4 : 0xdfe8f2); hemi.groundColor.set(night ? 0x1a1d24 : 0x6b6656); hemi.intensity = night ? 0.8 : dusk ? 1.05 : 0.85;
      renderer.toneMappingExposure = night ? 1.35 : dusk ? 1.15 : 1.0;
      if (night || dusk) {
        // luminarias: bañadores al pie de fachada y luz interior
        if (o.ilum) {
          var nL = o.nL || Math.min(6, Math.max(2, Math.round(W / 3)));
          for (var li = 0; li < nL; li++) {
            var lxp = X0 + W * (li + 0.5) / nL, spot = new T.SpotLight(0xffc670, (night ? 18 : 6) * (o.spotK || 1), (H + 3) * (o.spotR || 1), 0.5, 0.6, 1.6);
            spot.position.set(lxp, 0.2, ZF + 0.9); spot.target.position.set(lxp, H, ZF); root.add(spot, spot.target);
            bx(mDark, 0.18, 0.12, 0.18, lxp, 0.08, ZF + 0.9, false);
          }
        }
        if (night) { var inner = new T.PointLight(0xffc06a, 30, Math.max(W, D) * 1.4, 1.6); inner.position.set(0, H * 0.5, ZF + 2.5); root.add(inner); }
      }
      // Cielo y reflejos
      var sky = track(skyTexture(T, state.hora));
      scene.background = sky;
      if (envRT) envRT.dispose();
      envRT = pmrem.fromEquirectangular(sky); scene.environment = envRT.texture;
      scene.fog = new T.Fog(night ? 0x0b0f17 : dusk ? 0xb8a89e : 0xc9d6e2, R * 2.4, R * 7);
      state.target.set(0, o.ty != null ? o.ty : Math.min(H * 0.45, 8), 0);
      state.fit = o.fit || Math.max(W * 1.25, H * 1.5, D * 1.1) + 14;
      state.dirty = true;
    }

    /* ---------- Modelo desde la foto real (lectura detallada p.fd) ----------
       Cada cuerpo de la fachada es un volumen con su alto de cornisa y su fondo (torres cuadradas, naves al fondo
       del edificio) y su remate en 3D (aguja, campanario, hastial a dos aguas, cúpula, frontón, cuatro aguas).
       Al frente va el alzado detallado como textura recortada a su silueta: el 3D se ve igual que la propuesta. */
    function buildFd(s) {
      var info = global.RinovaModeloFoto.build({ T: T, root: root, M: M, track: track, hora: state.hora, matTexture: matTexture }, s);
      s.onTex = function () { if (s.onTexMat) s.onTexMat.needsUpdate = true; state.dirty = true; };
      s.onTexReady = function () { if (state.spec === s || !state.spec) { build(s); state.dirty = true; } else s.onTex(); }; // con el alzado listo, se arma la piel vectorial completa
      state.info = info;
      lightSky({ W: info.W, D: info.D, H: info.H, LW: info.LW, LD: info.LD, ZF: info.ZF + 1, X0: info.X0, ilum: s.ilum, nL: Math.min(10, Math.max(3, Math.round(info.W / 6))), spotK: 1 + info.H / 12, spotR: 1.4,
        ty: Math.min(info.H * 0.4, 22), fit: Math.max(info.W * 1.15, info.H * 1.55, info.D * 0.9) + 16 });
      if (walk) walkReady(info);
    }
    function build(s) {
      clear();
      if (s.fd) { buildFd(s); return; }
      var night = state.hora === 'noche', dusk = state.hora === 'tarde';
      var W = s.W, D = s.D, H = s.H, X0 = -W / 2, ZF = D / 2;
      var p = s.p, flat = s.roof === 'plano', bodyTop = H + (flat ? s.parapet : 0);
      // Materiales
      var mMain = M({ map: track(matTexture(T, s.M)), roughness: 0.88 });
      var mAcc = M({ map: track(matTexture(T, s.A)), roughness: 0.8 });
      var mBase = M({ map: track(matTexture(T, { c: '#A69882', c2: '#857861', tex: 'piedra' })), roughness: 0.95 });
      var mWhite = M({ color: new T.Color(s.slabC || '#E9EAEC'), roughness: 0.7 });
      var mFrame = M({ color: new T.Color(s.C.c), roughness: 0.45, metalness: s.fx.cancel === 'madera' ? 0 : 0.6 });
      var mGlass = night ? M({ color: 0x3a2a14, emissive: 0xF2B65C, emissiveIntensity: 0.9, roughness: 0.2 })
        : M({ color: s.ref ? 0x9fb4c6 : 0x1b2635, roughness: s.ref ? 0.08 : 0.04, metalness: s.ref ? 0.35 : 0.92, envMapIntensity: 1.25 });
      var mRail = track(new T.MeshPhysicalMaterial({ color: 0xcfe3ef, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.32 }));
      var wood = s.fx.acento === 'madera' || s.fx.estilo === 'tropical';
      var mSlat = M({ color: wood ? 0x8A5A36 : s.fx.cancel === 'bronce' ? 0xA8894E : 0x2B3038, roughness: 0.7, metalness: wood ? 0 : 0.5 });
      var mDark = M({ color: 0x262B33, roughness: 0.6 });
      var mDoor = M({ color: new T.Color(s.doorC || (s.fx.cancel === 'madera' || wood ? '#7A5032' : '#2A3140')), roughness: 0.55 });
      var mGrass = M({ color: night ? 0x1a2a1e : 0x5d8a4c, roughness: 1 });
      var mConc = M({ color: night ? 0x3a3f47 : 0xC7CBD0, roughness: 0.95 });
      var mAsph = M({ color: night ? 0x15181d : 0x4a4f57, roughness: 1 });
      var mLeaf = [M({ color: night ? 0x14231a : 0x4C7444, roughness: 0.9, flatShading: true }), M({ color: night ? 0x1a2c20 : 0x5F8A52, roughness: 0.9, flatShading: true })];
      var mTrunk = M({ color: 0x5A4632, roughness: 0.9 });
      var mTeja = M({ map: track(canvasTex(T, function (g, n) { g.fillStyle = '#A9523A'; g.fillRect(0, 0, n, n); var k = n / TILE; for (var y = 0; y < n; y += 0.25 * k) for (var x = 0; x < n; x += 0.3 * k) { g.fillStyle = (x + y) % 3 ? '#B9603F' : '#9E4A33'; g.beginPath(); g.ellipse(x + 0.15 * k, y + 0.2 * k, 0.14 * k, 0.11 * k, 0, 0, 7); g.fill(); } })), roughness: 0.8 });

      // Lotes de cajas instanciadas por material (parteluces, barrotes, montantes)
      var batches = new Map();
      function bx(mat, w, h, d, x, y, z, cast) {
        if (w <= 0 || h <= 0 || d <= 0) return;
        var key = mat.uuid; if (!batches.has(key)) batches.set(key, { mat: mat, items: [], cast: cast !== false });
        batches.get(key).items.push([w, h, d, x, y, z]);
      }
      function flush() {
        var unit = track(new T.BoxGeometry(1, 1, 1)), m4 = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), sc = new T.Vector3();
        batches.forEach(function (b) {
          var im = new T.InstancedMesh(unit, b.mat, b.items.length);
          b.items.forEach(function (it, i) { m4.compose(v.set(it[3], it[4], it[5]), q, sc.set(it[0], it[1], it[2])); im.setMatrixAt(i, m4); });
          im.castShadow = b.cast; im.receiveShadow = true; root.add(im);
        });
      }
      // Volumen con los patios interiores vaciados: se parte en las piezas que quedan alrededor
      var huecos = (s.patios || []).map(function (q) { return { x0: X0 + q.x, x1: X0 + q.x + q.w, z0: ZF - D + q.y, z1: ZF - D + q.y + q.h }; });
      // Con azotea dibujada, la losa queda al nivel del último piso y el pretil la rodea: se ven sus cuartos, puertas y pérgola completos
      var azR = flat && s.az && global.RinovaAzotea3D ? s.az : null, azVaso = azR ? { x0: X0 + 0.16, x1: X0 + W - 0.16, z0: ZF - D + 0.16, z1: ZF - 0.16 } : null;
      function boxP(mat, w, h, d, x, y, z, uv) {
        if (azR && y + h / 2 > H + 0.05) {
          var y0 = y - h / 2, y1 = y + h / 2;
          if (y0 < H - 0.01) boxQ(mat, w, H - y0, d, x, (H + y0) / 2, z, uv, huecos);
          boxQ(mat, w, y1 - Math.max(H, y0), d, x, (Math.max(H, y0) + y1) / 2, z, uv, huecos.concat([azVaso])); return;
        }
        boxQ(mat, w, h, d, x, y, z, uv, huecos);
      }
      function boxQ(mat, w, h, d, x, y, z, uv, vacios) {
        var P = [[x - w / 2, x + w / 2, z - d / 2, z + d / 2]];
        vacios.forEach(function (q) {
          var N = []; P.forEach(function (b) {
            var a0 = Math.max(b[0], q.x0), a1 = Math.min(b[1], q.x1), c0 = Math.max(b[2], q.z0), c1 = Math.min(b[3], q.z1);
            if (a1 - a0 < 0.01 || c1 - c0 < 0.01) { N.push(b); return; }
            if (a0 - b[0] > 0.01) N.push([b[0], a0, b[2], b[3]]); if (b[1] - a1 > 0.01) N.push([a1, b[1], b[2], b[3]]);
            if (c0 - b[2] > 0.01) N.push([a0, a1, b[2], c0]); if (b[3] - c1 > 0.01) N.push([a0, a1, c1, b[3]]);
          }); P = N;
        });
        P.forEach(function (b) { box(mat, b[1] - b[0], h, b[3] - b[2], (b[0] + b[1]) / 2, y, (b[2] + b[3]) / 2, uv); });
      }
      function box(mat, w, h, d, x, y, z, uv) {
        var g = track(new T.BoxGeometry(w, h, d)); if (uv) boxUV(g, w, h, d);
        var m = new T.Mesh(g, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; root.add(m); return m;
      }

      // ---- Terreno, banqueta y calle
      var lot = s.lot, LW = Math.max(lot.W, W + 1), LD = Math.max(lot.D, D + 3), lotZF = ZF + lot.setback, lotZ0 = lotZF - LD;
      var ground = new T.Mesh(track(new T.PlaneGeometry(400, 400)), M({ color: night ? 0x11151b : 0x8d9188, roughness: 1 }));
      ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; root.add(ground);
      box(mGrass, LW, 0.06, LD, 0, 0.01, lotZ0 + LD / 2);
      box(mConc, LW + 30, 0.16, 2.4, 0, 0.06, lotZF + 1.2);
      box(mAsph, 400, 0.04, 9, 0, 0.0, lotZF + 2.4 + 4.5);
      for (var lx = -60; lx < 60; lx += 6) box(M({ color: 0xE9E3CF, roughness: 0.8 }), 3, 0.02, 0.15, lx, 0.03, lotZF + 2.4 + 4.5);
      // bardas laterales y posterior bajas
      var mWall = M({ color: night ? 0x50555e : 0xD9D6CF, roughness: 0.9 });
      box(mWall, 0.15, 1.2, LD, -LW / 2, 0.6, lotZ0 + LD / 2); box(mWall, 0.15, 1.2, LD, LW / 2, 0.6, lotZ0 + LD / 2); box(mWall, LW, 1.2, 0.15, 0, 0.6, lotZ0);
      // andador y cochera
      var door = s.ops.filter(function (o) { return o.kind === 'door'; })[0], garage = s.ops.filter(function (o) { return o.kind === 'garage'; })[0];
      if (door) box(mConc, door.w + 0.6, 0.08, lot.setback, X0 + door.x + door.w / 2, 0.05, ZF + lot.setback / 2);
      if (garage) box(M({ color: night ? 0x2b2f35 : 0xB7BBC1, roughness: 0.95 }), garage.w + 0.6, 0.09, lot.setback, X0 + garage.x + garage.w / 2, 0.05, ZF + lot.setback / 2);
      s.ops.filter(function (o) { return o.kind === 'roll'; }).forEach(function (o) { box(mConc, o.w + 1, 0.09, lot.setback, X0 + o.x + o.w / 2, 0.05, ZF + lot.setback / 2); });

      // ---- Volúmenes
      var a = s.accent, aY = a ? s.levels[a.from].y : 0, PROJ = 0.35;
      if (a) {
        if (aY > 0) boxP(mMain, W, aY, D, 0, aY / 2, 0, true);
        if (a.x0 > 0.01) boxP(mMain, a.x0, bodyTop - aY, D, X0 + a.x0 / 2, aY + (bodyTop - aY) / 2, 0, true);
        if (a.x1 < W - 0.01) boxP(mMain, W - a.x1, bodyTop - aY, D, X0 + (a.x1 + W) / 2, aY + (bodyTop - aY) / 2, 0, true);
        var aw = a.x1 - a.x0 + s.cant;
        boxP(mAcc, aw, bodyTop - aY, D + PROJ, X0 + a.x0 + aw / 2, aY + (bodyTop - aY) / 2, PROJ / 2, true);
      } else boxP(mMain, W, bodyTop, D, 0, bodyTop / 2, 0, true);
      // Composición de la referencia: franjas de acento y volúmenes que sobresalen del paño
      (s.panels || []).forEach(function (q) { box(mAcc, q.x1 - q.x0, bodyTop, 0.04, X0 + (q.x0 + q.x1) / 2, bodyTop / 2, ZF + 0.02, true); });
      (s.sal || []).forEach(function (q) { box(mMain, q.x1 - q.x0, bodyTop, q.depth, X0 + (q.x0 + q.x1) / 2, bodyTop / 2, ZF + q.depth / 2, true); });
      if (s.base) { var bwid = (a && a.from === 0 ? a.x0 : W) + 0.08; boxP(mBase, bwid, s.levels[0].h, D + 0.08, X0 + bwid / 2 - 0.04, s.levels[0].h / 2, 0, true); }
      // losas / impostas
      s.levels.slice(1).forEach(function (lv) {
        var band = s.fx.estilo === 'colonial' || s.fx.estilo === 'mediterraneo' ? 0.18 : 0.28;
        var ext = a && lv.i >= a.from ? s.cant : 0;
        boxP(s.fx.estilo === 'industrial' ? mDark : s.fx.estilo === 'colonial' ? mAcc : mWhite, W + 0.24 + ext, band, D + 0.24 + (a ? PROJ : 0), ext / 2, lv.y, (a ? PROJ / 2 : 0));
      });
      if (flat) boxP(mWhite, W + 0.2 + (a ? s.cant : 0), 0.14, D + 0.2 + (a ? PROJ : 0), (a ? s.cant / 2 : 0), bodyTop + 0.07, (a ? PROJ / 2 : 0));
      else {
        // Cubierta de teja a cuatro aguas
        var ov = 0.55, rh = Math.min(3.2, W * 0.16), x1 = X0 - ov, x2 = -X0 + ov, z1 = -ZF - ov, z2 = ZF + ov, rx1 = X0 + W * 0.22, rx2 = -X0 - W * 0.22, yb = H + 0.1, yt = yb + rh;
        var pos = [x1, yb, z2, x2, yb, z2, rx2, yt, 0, x1, yb, z2, rx2, yt, 0, rx1, yt, 0, x2, yb, z1, x1, yb, z1, rx1, yt, 0, x2, yb, z1, rx1, yt, 0, rx2, yt, 0, x1, yb, z1, x1, yb, z2, rx1, yt, 0, x2, yb, z2, x2, yb, z1, rx2, yt, 0];
        var rg = track(new T.BufferGeometry()); rg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        var uvs = []; for (var u = 0; u < pos.length; u += 3) uvs.push(pos[u] / TILE, (pos[u + 2] + pos[u + 1]) / TILE);
        rg.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); rg.computeVertexNormals();
        var roof = new T.Mesh(rg, mTeja); roof.castShadow = true; roof.receiveShadow = true; root.add(roof);
        box(M({ color: 0x6B3422, roughness: 0.8 }), W + 2 * ov, 0.22, D + 2 * ov, 0, H + 0.11, 0);
      }

      // ---- Vanos (frente y fondo)
      function inAcc(op) { return a && op.lvl >= a.from && op.x >= a.x0 - 0.01 && op.x < a.x1 - 0.01; }
      function zFace(op) { return (inAcc(op) ? ZF + PROJ : ZF) + (op.z || 0); }
      function xOf(op) { return X0 + op.x + (inAcc(op) ? s.cant : 0); }
      // Porche remetido de la fachada de referencia: fondo oscuro del acceso bajo la losa volada
      if (s.porch) {
        var pc = s.porch, ph = s.volado ? s.volado.y : pc.h;
        box(M({ color: new T.Color(pc.c), roughness: 0.75 }), pc.x1 - pc.x0, ph, 0.03, X0 + (pc.x0 + pc.x1) / 2, ph / 2, ZF + 0.015);
      }
      function opening(op, back) {
        var lv = s.levels[op.lvl], y0 = lv.y + op.y, z = back ? -ZF : zFace(op), dir = back ? -1 : 1, x = xOf(op) + op.w / 2, fr = 0.06;
        if (back && (op.kind === 'garage' || op.kind === 'roll' || op.kind === 'door')) { op = Object.assign({}, op, { kind: 'win', y: 0.5, h: Math.max(0.8, op.h - 0.5) }); y0 = lv.y + 0.5; }
        if (op.kind === 'garage') {
          box(mFrame, op.w + 0.24, op.h + 0.12, 0.1, x, y0 + (op.h + 0.12) / 2, z + dir * 0.02);
          var gd = box(M({ map: track(canvasTex(T, function (g, n) { g.fillStyle = wood ? '#8E5F3B' : '#3A414C'; g.fillRect(0, 0, n, n); g.fillStyle = 'rgba(0,0,0,.28)'; for (var yy = 0; yy < n; yy += n / 15) g.fillRect(0, yy, n, 2); })), roughness: 0.6, metalness: wood ? 0 : 0.4 }), op.w, op.h, 0.06, x, y0 + op.h / 2, z + dir * 0.06);
          return gd;
        }
        if (op.kind === 'roll') { box(mFrame, op.w + 0.4, 0.18, 0.2, x, y0 + op.h + 0.5, z + dir * 0.1); box(M({ color: 0x8E96A2, roughness: 0.5, metalness: 0.5 }), op.w, op.h, 0.06, x, y0 + op.h / 2, z + dir * 0.04); return; }
        if (op.frame) box(mAcc, op.w + 0.36, op.h + 0.42, 0.08, x, y0 + op.h / 2 + 0.05, z + dir * 0.03);
        var gm = op.kind === 'door' && p.type === 'casa' ? mDoor : mGlass;
        if (op.arch) {
          var sh = new T.Shape(), rr = op.w / 2; sh.moveTo(-rr, 0); sh.lineTo(-rr, op.h - rr); sh.absarc(0, op.h - rr, rr, Math.PI, 0, true); sh.lineTo(rr, 0); sh.lineTo(-rr, 0);
          var fg = track(new T.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false, curveSegments: 16 }));
          var fm = new T.Mesh(fg, mFrame); fm.position.set(x, y0, z - 0.03); if (back) { fm.rotation.y = Math.PI; fm.position.z = z + 0.03; } root.add(fm);
          var sh2 = new T.Shape(), ri = rr - fr; sh2.moveTo(-ri, fr); sh2.lineTo(-ri, op.h - rr); sh2.absarc(0, op.h - rr, ri, Math.PI, 0, true); sh2.lineTo(ri, fr); sh2.lineTo(-ri, fr);
          var gmz = new T.Mesh(track(new T.ShapeGeometry(sh2, 16)), gm); gmz.position.set(x, y0, z + dir * 0.055); if (back) gmz.rotation.y = Math.PI; root.add(gmz);
          bx(mFrame, fr, op.h, 0.07, x, y0 + op.h / 2, z + dir * 0.05);
        } else {
          box(mFrame, op.w, op.h, 0.1, x, y0 + op.h / 2, z + dir * 0.01);
          box(gm, op.w - 2 * fr, op.h - 2 * fr, 0.04, x, y0 + op.h / 2, z + dir * 0.05);
          var nv = op.grid ? Math.max(2, Math.round(op.w / 0.6)) : op.mull ? Math.max(2, Math.round(op.w / 0.95)) : op.strip ? Math.max(2, Math.round(op.w / 1.6)) : op.dbl ? 2 : op.w > 1.6 ? 2 : 1;
          for (var m = 1; m < nv; m++) bx(mFrame, fr * 0.8, op.h, 0.07, xOf(op) + op.w * m / nv, y0 + op.h / 2, z + dir * 0.06);
          if (op.grid) for (var n = 1; n < 3; n++) bx(mFrame, op.w, fr * 0.8, 0.07, x, y0 + op.h * n / 3, z + dir * 0.06);
          if (op.transom) bx(mFrame, op.w, fr * 1.2, 0.07, x, y0 + op.h * 0.78, z + dir * 0.06);
        }
        // balcón
        if (op.balcony && !back) {
          var bw2 = op.bx0 != null ? op.bx1 - op.bx0 : op.w + 0.5, bdep = op.bx0 != null && s.volado ? s.volado.depth : 1.2, yb2 = lv.y;
          if (op.bx0 != null) { x = X0 + (op.bx0 + op.bx1) / 2; yb2 = s.volado ? s.volado.y + s.volado.t - 0.06 : lv.y; }
          else box(mWhite, bw2, 0.2, bdep, x, yb2 + 0.04, z + bdep / 2);
          if (op.rail === 'herreria') {
            for (var hb = -bw2 / 2; hb <= bw2 / 2 + 0.01; hb += 0.12) bx(mFrame, 0.02, 0.95, 0.02, x + hb, yb2 + 0.62, z + bdep - 0.03);
            bx(mFrame, bw2, 0.04, 0.04, x, yb2 + 1.1, z + bdep - 0.03);
          } else {
            bx(mRail, bw2, 1.0, 0.03, x, yb2 + 0.64, z + bdep - 0.03, false); bx(mRail, 0.03, 1.0, bdep, x - bw2 / 2, yb2 + 0.64, z + bdep / 2, false); bx(mRail, 0.03, 1.0, bdep, x + bw2 / 2, yb2 + 0.64, z + bdep / 2, false);
            bx(mFrame, bw2, 0.05, 0.05, x, yb2 + 1.14, z + bdep - 0.03);
          }
        }
        if (op.frame && op.lvl > 0 && !back) {
          var hw = op.w + 0.6; box(mAcc, hw, 0.14, 0.6, x, y0 - 0.02, z + 0.3);
          for (var hx = -hw / 2 + 0.05; hx <= hw / 2; hx += 0.12) bx(mDark, 0.02, 0.9, 0.02, x + hx, y0 + 0.45, z + 0.58);
          bx(mDark, hw, 0.04, 0.04, x, y0 + 0.9, z + 0.58);
        }
      }
      s.ops.forEach(function (op) { opening(op, false); });
      s.ops.forEach(function (op) { if (op.kind !== 'door' || p.type !== 'casa') opening(op, true); });
      // ventanas laterales
      s.levels.forEach(function (lv) {
        if (D < 7) return;
        [-1, 1].forEach(function (side) {
          var xs = side < 0 ? X0 : (a && lv.i >= a.from ? -X0 + s.cant : -X0), wl = Math.min(2.4, D * 0.22), hl = lv.h * 0.5, yl = lv.y + lv.h * 0.3;
          [ZF - D * 0.3, -ZF + D * 0.25].forEach(function (zc) {
            box(mFrame, 0.1, hl, wl, xs + side * 0.01, yl + hl / 2, zc);
            box(mGlass, 0.04, hl - 0.12, wl - 0.12, xs + side * 0.05, yl + hl / 2, zc);
          });
        });
      });

      // ---- Celosía
      if (s.celosia) {
        var ce = s.celosia, cy0 = s.levels[ce.from].y + 0.15, cy1 = H - 0.1, shift = a ? s.cant : 0, cz = (a ? ZF + PROJ : ZF) + 0.32;
        for (var cx = ce.x0 + 0.15; cx <= ce.x1 - 0.15; cx += 0.2) bx(mSlat, 0.07, cy1 - cy0, 0.16, X0 + cx + shift, (cy0 + cy1) / 2, cz);
        bx(mSlat, ce.x1 - ce.x0 - 0.2, 0.1, 0.4, X0 + (ce.x0 + ce.x1) / 2 + shift, cy1 + 0.05, cz - 0.12);
      }
      // ---- Listones de la referencia
      (s.slats || []).forEach(function (q) {
        var mS = M({ color: new T.Color(q.c), roughness: 0.65, metalness: 0.2 }), mB = M({ color: new T.Color(q.c).multiplyScalar(0.7), roughness: 0.8 }), zq = ZF + (q.z || 0);
        box(mB, q.x1 - q.x0, q.y1 - q.y0, 0.04, X0 + (q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, zq + 0.02);
        var sp = Math.max(0.09, (q.x1 - q.x0) / Math.max(3, Math.round((q.x1 - q.x0) / 0.11)));
        for (var sx4 = q.x0 + sp / 2; sx4 < q.x1; sx4 += sp) bx(mS, sp * 0.55, q.y1 - q.y0, 0.07, X0 + sx4, (q.y0 + q.y1) / 2, zq + 0.075);
      });
      // ---- Alero superior de la referencia (remate con plafón)
      (s.alero || []).forEach(function (al) {
        var zq = ZF + (al.z || 0), w5 = al.x1 - al.x0 + 0.5, cx = X0 + (al.x0 + al.x1) / 2, y5 = bodyTop - al.t + 0.05;
        box(M({ color: new T.Color(al.c), roughness: 0.7 }), w5, al.t * 0.6, al.depth + 0.25, cx, y5 + al.t * 0.7, zq + al.depth / 2 - 0.1);
        box(M({ color: new T.Color(al.soffit), roughness: 0.6 }), w5 - 0.04, al.t * 0.4, al.depth + 0.2, cx, y5 + al.t * 0.2, zq + al.depth / 2 - 0.1);
      });
      // ---- Escalones del acceso
      if (s.steps) for (var si = 0; si < s.steps.n; si++) box(mConc, s.steps.x1 - s.steps.x0 + si * 0.5, 0.16 * (s.steps.n - si), 0.35, X0 + (s.steps.x0 + s.steps.x1) / 2, 0.08 * (s.steps.n - si), ZF + (s.steps.z || 0) + 0.18 + si * 0.35);
      // ---- Volado
      if (s.volado) {
        var v = s.volado, vt = v.t || 0.22, vz = ZF + (v.z || 0);
        if (v.soffit) {
          box(v.c ? M({ color: new T.Color(v.c), roughness: 0.7 }) : mWhite, v.w, vt * 0.58, v.depth, X0 + v.x + v.w / 2, v.y + vt * 0.71, vz + v.depth / 2);
          box(M({ color: new T.Color(v.soffit), roughness: 0.6 }), v.w - 0.04, vt * 0.42, v.depth - 0.02, X0 + v.x + v.w / 2, v.y + vt * 0.21, vz + v.depth / 2);
        } else
        box(v.c ? M({ color: new T.Color(v.c), roughness: 0.7 }) : s.fx.estilo === 'industrial' || s.fx.acento === 'grafito' ? mDark : mWhite, v.w, vt, v.depth, X0 + v.x + v.w / 2, v.y + vt / 2, ZF + v.depth / 2);
        if (v.lights) {
          var mLed = M({ color: 0xffffff, emissive: 0xFFE2AE, emissiveIntensity: night ? 2.2 : dusk ? 1.2 : 0.6 });
          for (var lp = v.x + v.w / 6; lp < v.x + v.w; lp += v.w / 3) {
            var led = new T.Mesh(track(new T.CylinderGeometry(0.07, 0.07, 0.02, 14)), mLed); led.position.set(X0 + lp, v.y - 0.01, vz + v.depth * 0.45); root.add(led);
            if (night || dusk) { var dl = new T.SpotLight(0xffd59a, night ? 6 : 2, v.y + 1, 0.8, 0.7, 1.5); dl.position.set(X0 + lp, v.y - 0.05, vz + v.depth * 0.45); dl.target.position.set(X0 + lp, 0, vz + v.depth * 0.45); root.add(dl, dl.target); }
          }
        }
      }
      // ---- Azotea dibujada en el boceto: piso, pretil del patio, cubo de escalera, cuarto eléctrico, pérgola solar y tinacos
      if (azR) {
        var A3 = global.RinovaAzotea3D, mz = A3.materiales(T, night), kz3 = {
          box: function (mat, w, h, d, x, y, z, rx) { var m = box(mat, w, h, d, x, y + h / 2, z); if (rx) m.rotation.x = rx; return m; },
          cyl: function (mat, r, h, x, y, z) { var m = new T.Mesh(track(new T.CylinderGeometry(r, r, h, 20)), mat); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; root.add(m); return m; } };
        Object.keys(mz).forEach(function (k) { track(mz[k]); if (mz[k].map) track(mz[k].map); });
        boxQ(mz.piso, W - 0.32, 0.04, D - 0.32, 0, H + 0.02, 0, false, huecos);
        huecos.forEach(function (q) {
          var w = q.x1 - q.x0, d = q.z1 - q.z0, cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2;
          [[w + 0.3, 0.15, cx, q.z0 - 0.075], [w + 0.3, 0.15, cx, q.z1 + 0.075], [0.15, d, q.x0 - 0.075, cz], [0.15, d, q.x1 + 0.075, cz]].forEach(function (b) { kz3.box(mz.muro, b[0], s.parapet, b[1], b[2], H, b[3]); kz3.box(mWhite, b[0] + 0.06, 0.08, b[1] + 0.06, b[2], H + s.parapet, b[3]); });
        });
        A3.build(kz3, azR, { x0: X0, z0: ZF - D, y: H + 0.04, pv: s.pv, m: mz });
      }
      // ---- Pérgola
      if (s.pergola) {
        var pg = s.pergola, py = bodyTop + pg.h, mP = wood ? mSlat : mDark, pd = window.RinovaProyecto && window.RinovaProyecto.pergolaFondo ? window.RinovaProyecto.pergolaFondo(s.p, W, D, s.pergola.x0, s.pergola.x1) : D * 0.55, pz = ZF - pd / 2 - 0.4;
        [[pg.x0 + 0.15, pz - pd / 2 + 0.15], [pg.x1 - 0.15, pz - pd / 2 + 0.15], [pg.x0 + 0.15, pz + pd / 2 - 0.15], [pg.x1 - 0.15, pz + pd / 2 - 0.15]].forEach(function (c) { bx(mP, 0.16, pg.h, 0.16, X0 + c[0], bodyTop + pg.h / 2, c[1]); });
        bx(mP, pg.x1 - pg.x0, 0.22, 0.14, X0 + (pg.x0 + pg.x1) / 2, py, pz - pd / 2 + 0.15); bx(mP, pg.x1 - pg.x0, 0.22, 0.14, X0 + (pg.x0 + pg.x1) / 2, py, pz + pd / 2 - 0.15);
        for (var sx = pg.x0; sx <= pg.x1 + 0.01; sx += 0.45) bx(mP, 0.08, 0.2, pd + 0.3, X0 + sx, py + 0.2, pz);
      }
      // ---- Jardineras y árboles
      function tree(x, z, k) {
        bx(mTrunk, 0.22 * k, 2.6 * k, 0.22 * k, x, 1.3 * k, z);
        var c1 = new T.Mesh(track(new T.IcosahedronGeometry(1.7 * k, 1)), mLeaf[0]); c1.position.set(x, 3.6 * k, z); c1.castShadow = true; root.add(c1);
        var c2 = new T.Mesh(track(new T.IcosahedronGeometry(1.1 * k, 1)), mLeaf[1]); c2.position.set(x + 0.6 * k, 4.4 * k, z - 0.3 * k); c2.castShadow = true; root.add(c2);
      }
      if (s.fx.opts.jardineras) {
        var gx0 = 0, segs = [];
        s.ops.filter(function (o) { return o.lvl === 0 && /garage|door|roll/.test(o.kind); }).sort(function (q, w2) { return q.x - w2.x; })
          .forEach(function (b2) { if (b2.x - 0.3 - gx0 > 0.9) segs.push([gx0 + 0.15, b2.x - 0.3]); gx0 = b2.x + b2.w + 0.3; });
        if (W - gx0 > 0.9) segs.push([gx0, W - 0.15]);
        var mPl = M({ color: night ? 0x3B3F46 : 0xCFCAC0, roughness: 0.9 });
        segs.forEach(function (sg) {
          box(mPl, sg[1] - sg[0], 0.5, 0.7, X0 + (sg[0] + sg[1]) / 2, 0.25, ZF + 0.45);
          for (var bxp = sg[0] + 0.3; bxp < sg[1] - 0.1; bxp += 0.55) { var sh3 = new T.Mesh(track(new T.IcosahedronGeometry(0.34, 0)), mLeaf[Math.round(bxp * 3) % 2]); sh3.position.set(X0 + bxp, 0.72, ZF + 0.45); sh3.castShadow = true; root.add(sh3); }
        });
        tree(-LW / 2 + 1.4, lotZF - 1.4, 1); tree(LW / 2 - 1.2, lotZ0 + 2, 1.2); tree(-LW / 2 + 1.6, lotZ0 + 2.2, 0.9);
      } else tree(LW / 2 - 1.2, lotZ0 + 2, 1);
      // ---- Patio interior: piso, espejo de agua, árbol y los ventanales que dan a él
      (s.patios || []).forEach(function (q) {
        var h0 = huecos[s.patios.indexOf(q)], cx = (h0.x0 + h0.x1) / 2, cz = (h0.z0 + h0.z1) / 2, mW2 = M({ color: night ? 0x1d5f80 : 0x3E9BC2, roughness: 0.08, metalness: 0.15, emissive: night ? 0x0a3550 : 0x000000 });
        box(mConc, q.w, 0.1, q.h, cx, 0.06, cz);
        if (q.w > 2.2 && q.h > 2.2) {
          box(mBase, q.w * 0.76, 0.3, q.h * 0.3, cx, 0.2, h0.z1 - q.h * 0.25); box(mW2, q.w * 0.76 - 0.24, 0.04, q.h * 0.3 - 0.24, cx, 0.36, h0.z1 - q.h * 0.25);
          // árbol del patio: su copa asoma al nivel de la azotea y no atraviesa los muros
          var ra = Math.min(1.5, q.w * 0.35 - 0.08, q.h * 0.32 - 0.08), ax = h0.x0 + q.w * 0.65, az = h0.z0 + q.h * 0.32, ht = Math.min(7, H + 0.4);
          box(mTrunk, 0.2, ht - ra, 0.2, ax, (ht - ra) / 2, az);
          [[0, 0.62, 0, 0.62], [0.42, 0.95, 0.3, 0.45], [-0.45, 0.85, 0.2, 0.48], [0.05, 1.05, -0.5, 0.46]].forEach(function (c, i) { var m = new T.Mesh(track(new T.IcosahedronGeometry(ra * c[3], 1)), mLeaf[i % 2]); m.position.set(ax + ra * c[0], ht - ra * c[1], az + ra * c[2]); m.castShadow = true; root.add(m); });
        }
        var sk = s.p.sk; if (!sk) return; var kx = W / sk.W, ky = D / sk.D;
        s.levels.forEach(function (lv, i) {
          var l = sk.levels[i]; if (!l) return;
          [['wins', 0.9, 1.4], ['doors', 0, 2.3]].forEach(function (c) {
            (l[c[0]] || []).forEach(function (o) {
              var hz = o.o === 'h', a = (hz ? o.x * kx : o.y * ky), c0 = (hz ? o.y * ky : o.x * kx), w = o.w * (hz ? kx : ky), m = a + w / 2, y0 = i && c[0] === 'wins' && w > 1.8 ? 0.3 : c[1], hh = i && c[0] === 'wins' && w > 1.8 ? 2 : c[2], L0, dir;
              if (hz ? m < q.x || m > q.x + q.w : m < q.y || m > q.y + q.h) return;
              if (Math.abs(c0 - (hz ? q.y : q.x)) < 0.12) { L0 = hz ? h0.z0 : h0.x0; dir = 1; } else if (Math.abs(c0 - (hz ? q.y + q.h : q.x + q.w)) < 0.12) { L0 = hz ? h0.z1 : h0.x1; dir = -1; } else return;
              var at = function (mat, ww, h, t) { if (hz) box(mat, ww, h, t, X0 + m, lv.y + y0 + hh / 2, L0 + dir * t / 2); else box(mat, t, h, ww, L0 + dir * t / 2, lv.y + y0 + hh / 2, ZF - D + m); };
              at(mFrame, w + 0.1, hh + 0.1, 0.05); at(mGlass, w, hh, 0.08);
            });
          });
        });
      });
      // ---- Paneles solares en azotea (mismo acomodo que la lámina FV-01)
      if (s.pv) {
        var mPV = M({ color: night ? 0x15284a : 0x2E5A96, roughness: 0.18, metalness: 0.35, emissive: night ? 0x050c18 : 0x0a1a33 }), mRack = M({ color: 0xB9BEC6, roughness: 0.5, metalness: 0.6 });
        var pvY = Math.max(H + 0.6, bodyTop + 0.1), tilt = 0.17;
        s.pv.forEach(function (q) {
          if (azR && q.alt != null) return; // los de la azotea dibujada ya se armaron con su pérgola
          var cx = X0 + q.x + q.w / 2, cz = ZF - D + q.y + q.h / 2, up = q.top ? (q.hz || 2.6) : 0; // sobre pérgola o estructura elevada: a la altura de su cubierta
          var pm = new T.Mesh(track(new T.BoxGeometry(q.w, 0.04, q.h)), mPV); pm.position.set(cx, pvY + 0.2 + up, cz); pm.rotation.x = q.cp != null ? q.cp : tilt; pm.castShadow = true; root.add(pm);
          if (q.cp == null) box(mRack, 0.05, pvY - H + 0.2 + up, 0.05, cx, (pvY + up + H) / 2, cz + q.h / 2 - 0.1); // el carport lleva su propia estructura
        });
      }
      // ---- Obstáculos de la azotea (domos, cubos de escalera, tinacos): volúmenes 50 cm más altos que los paneles; pérgolas con paneles encima
      if (s.pvObst) {
        var mOb = M({ color: night ? 0x3a3d44 : 0xC9C4BA, roughness: 0.85 }), mPg = M({ color: night ? 0x2a2c31 : 0x8E8A82, roughness: 0.7 });
        var pvTop = Math.max(H + 0.6, bodyTop + 0.1) + 0.2;
        s.pvObst.forEach(function (o) {
          var cx = X0 + o.x + o.w / 2, cz = ZF - D + o.y + o.h / 2;
          if (!o.top) { var hh = pvTop + 0.5 - H; box(mOb, o.w, hh, o.h, cx, H + hh / 2, cz); return; }
          var inOb = function (L, x, y) { return (L || []).some(function (b) { return !b.top && x > b.x - 0.1 && x < b.x + b.w + 0.1 && y > b.y - 0.1 && y < b.y + b.h + 0.1; }); }; // columna sobre un obstáculo: se omite (la viga pasa por encima)
          if (o.cp) { // carport: columnas que suben de la altura de inicio (frente) a la final (fondo), vigas y largueros inclinados
            var c0 = pvTop + o.hz - 0.12 - H, c1 = pvTop + (o.hz1 || o.hz) - 0.12 - H, cpx = Math.max(1, Math.ceil((o.w - 0.2) / 4)), cpz = Math.max(1, Math.ceil((o.h - 0.2) / 4));
            var hAt = function (zz) { return c0 + (c1 - c0) * (o.y + o.h - zz) / o.h; }, ang = Math.atan2(c1 - c0, o.h), len = Math.hypot(o.h, c1 - c0);
            for (var kx = 0; kx <= cpx; kx++) {
              var xx = X0 + o.x + 0.1 + kx / cpx * (o.w - 0.2);
              for (var kz = 0; kz <= cpz; kz++) { var zz = o.y + 0.1 + kz / cpz * (o.h - 0.2), hc = hAt(zz); if (inOb(s.pvObst, xx - X0, zz)) continue; box(mPg, 0.2, hc, 0.2, xx, H + hc / 2, ZF - D + zz); }
              var rf = box(mPg, 0.12, 0.22, len, xx, H + (c0 + c1) / 2 - 0.11, cz); rf.rotation.x = ang;
            }
            for (var kz2 = 0; kz2 <= cpz; kz2++) { var z2 = o.y + 0.1 + kz2 / cpz * (o.h - 0.2); box(mPg, o.w, 0.18, 0.14, cx, H + hAt(z2) - 0.09, ZF - D + z2); }
            return;
          }
          var ph = pvTop + (o.hz || 2.6) - 0.12 - H; // pérgola o estructura elevada: columnas (máx. 4 m entre ejes), vigas y cubierta bajo su arreglo
          var nx = Math.max(1, Math.ceil((o.w - 0.2) / 4)), nz = Math.max(1, Math.ceil((o.h - 0.2) / 4));
          for (var ix = 0; ix <= nx; ix++) for (var iz = 0; iz <= nz; iz++) box(mPg, 0.18, ph, 0.18, X0 + o.x + 0.1 + ix / nx * (o.w - 0.2), H + ph / 2, ZF - D + o.y + 0.1 + iz / nz * (o.h - 0.2));
          for (var jz = 0; jz <= nz; jz++) box(mPg, o.w, 0.2, 0.14, cx, H + ph - 0.1, ZF - D + o.y + 0.1 + jz / nz * (o.h - 0.2));
          box(mPg, o.w, 0.12, o.h, cx, H + ph + 0.06, cz);
        });
      }
      // ---- Cargadores para autos eléctricos: junto a la cochera o, sin ella, en la banqueta con su cajón pintado
      if (s.evs > 0) {
        var mEV = M({ color: night ? 0x1d2026 : 0x2B2F36, roughness: 0.4, metalness: 0.5 }), mEVg = M({ color: 0x2FBF71, emissive: 0x2FBF71, emissiveIntensity: night ? 1.6 : 0.6, roughness: 0.4 });
        var nEV = Math.min(8, s.evs), onGar = garage && lot.setback >= 1.5;
        for (var ev = 0; ev < nEV; ev++) {
          var ex = onGar ? X0 + garage.x + 0.35 + ev * 0.7 : LW / 2 - 1.2 - ev * 2.8, ez = onGar ? ZF + 0.25 : lotZF + 0.5;
          box(mEV, 0.3, 1.3, 0.2, ex, 0.65, ez); box(mEVg, 0.2, 0.05, 0.22, ex, 1.15, ez); box(mEVg, 0.04, 0.45, 0.21, ex + 0.13, 0.75, ez);
          if (!onGar) box(M({ color: night ? 0x1f4a33 : 0x3E8E5E, roughness: 0.9 }), 2.5, 0.02, 2.2, ex, 0.05, lotZF + 2.4 + 1.1);
        }
      }
      // ---- Jardín posterior (alberca, palapa, asador, fuente, espejo de agua…)
      if (s.yard) {
        var mWater = M({ color: night ? 0x1d5f80 : 0x3E9BC2, roughness: 0.08, metalness: 0.15, emissive: night ? 0x0a3550 : 0x000000 });
        var mStone = M({ color: night ? 0x6b665d : 0xD9C9AE, roughness: 0.7 }), mWood = M({ color: night ? 0x5a4630 : 0xA87B52, roughness: 0.75 });
        var mThatch = M({ color: night ? 0x6a5230 : 0xB48A4A, roughness: 1 }), mIron = M({ color: 0x222326, roughness: 0.5, metalness: 0.5 });
        s.yard.items.forEach(function (it) {
          if (it.out) return;
          var w = it.w, d = it.d, cx = -lot.W / 2 + it.x + w / 2, cz = ZF - D - it.y - d / 2, r = Math.min(w, d) / 2, k = it.k;
          if (k === 'alberca' || k === 'chapoteadero') { box(mStone, w + 1.2, 0.1, d + 1.2, cx, 0.05, cz); box(mWater, w, 0.04, d, cx, 0.1, cz); }
          else if (k === 'espejo') { box(mStone, w + 0.3, 0.32, d + 0.3, cx, 0.16, cz); box(mWater, w, 0.04, d, cx, 0.33, cz); }
          else if (k === 'jacuzziExt') { box(mWood, w, 0.6, d, cx, 0.3, cz); var jw = new T.Mesh(track(new T.CylinderGeometry(r * 0.8, r * 0.8, 0.04, 28)), mWater); jw.position.set(cx, 0.61, cz); root.add(jw); }
          else if (k === 'palapa') {
            [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { box(mWood, 0.2, 2.6, 0.2, cx + q[0] * (w / 2 - 0.3), 1.3, cz + q[1] * (d / 2 - 0.3)); });
            var rf = new T.Mesh(track(new T.ConeGeometry(Math.max(w, d) * 0.62, 1.6, 12)), mThatch); rf.position.set(cx, 3.4, cz); rf.castShadow = true; root.add(rf);
          } else if (k === 'asador') { box(mStone, w, 0.9, d, cx, 0.45, cz); box(mIron, 0.8, 0.25, 0.5, cx - w / 4, 1.02, cz); box(mStone, 0.4, 1.6, 0.4, cx + w / 2 - 0.3, 1.7, cz - d / 2 + 0.25); }
          else if (k === 'fuente') { var fb = new T.Mesh(track(new T.CylinderGeometry(r, r, 0.45, 28)), mStone); fb.position.set(cx, 0.225, cz); fb.castShadow = true; root.add(fb); var fw = new T.Mesh(track(new T.CylinderGeometry(r * 0.88, r * 0.88, 0.03, 28)), mWater); fw.position.set(cx, 0.46, cz); root.add(fw); box(mStone, 0.25, 1.1, 0.25, cx, 0.9, cz); }
          else if (k === 'fogatero') { var fo = new T.Mesh(track(new T.CylinderGeometry(r * 0.5, r * 0.55, 0.4, 20)), mStone); fo.position.set(cx, 0.2, cz); root.add(fo); }
          else if (k === 'pergola') { [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { box(mWood, 0.15, 2.6, 0.15, cx + q[0] * (w / 2 - 0.1), 1.3, cz + q[1] * (d / 2 - 0.1)); }); for (var px = -w / 2; px <= w / 2 + 0.01; px += 0.45) box(mWood, 0.06, 0.18, d + 0.4, cx + px, 2.69, cz); }
          else if (k === 'juegos') { box(mWood, w, 0.04, d, cx, 0.02, cz); box(mIron, 0.1, 2.2, 0.1, cx - w / 3, 1.1, cz); box(mIron, 0.1, 2.2, 0.1, cx + w / 3, 1.1, cz); box(mIron, w * 0.7, 0.1, 0.1, cx, 2.2, cz); }
          else if (k === 'huerto') { for (var hz = -d / 2 + 0.4; hz < d / 2; hz += 0.9) { box(mWood, w, 0.35, 0.6, cx, 0.175, cz + hz); box(mLeaf[0], w - 0.1, 0.12, 0.5, cx, 0.4, cz + hz); } }
        });
      }
      flush();

      lightSky({ W: W, D: D, H: H, LW: LW, LD: LD, ZF: ZF, X0: X0, ilum: s.fx.opts.iluminacion });
    }

    /* ---------- Cámara orbital ---------- */
    // «azotea»: cenital con el frente (calle) abajo, orientada igual que el plano de azotea y la lámina FV-01
    var VIEWS = { frente: [0, 0.12, 1], esquina: [0.62, 0.26, 1], aerea: [0.55, 0.85, 1.15], aerea2: [-0.55, 0.85, 1.15], posterior: [Math.PI, 0.22, 1], azotea: [0, 1.5, 1.05], cenital: [0, 1.5, 1.3] };
    function setView(v) { var c = VIEWS[v] || VIEWS.esquina; state.tAz = nearestAngle(state.az, c[0]); state.tEl = c[1]; state.tRad = state.fit * c[2]; state.dirty = true; }
    function nearestAngle(cur, t) { var d = ((t - cur) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI; return cur + d; }
    function place() {
      var ce = Math.cos(state.el); camera.position.set(state.target.x + Math.sin(state.az) * ce * state.rad, state.target.y + Math.sin(state.el) * state.rad, state.target.z + Math.cos(state.az) * ce * state.rad);
      camera.lookAt(state.target);
    }
    // Entrada: puntero y rueda
    var ptrs = new Map(), lastPinch = 0, idleT = 0;
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', function (e) { if (walk) { walkDown(e); return; } if (state.rec) return; canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); idleT = performance.now(); if (opts.onInteract) opts.onInteract(); });
    canvas.addEventListener('pointermove', function (e) {
      if (walk) { walkMove(e); return; }
      if (!ptrs.has(e.pointerId) || state.rec) return;
      var pr = ptrs.get(e.pointerId), dx = e.clientX - pr.x, dy = e.clientY - pr.y; pr.x = e.clientX; pr.y = e.clientY;
      if (ptrs.size === 1) { state.tAz -= dx * 0.0085; state.tEl = Math.max(0.03, Math.min(1.35, state.tEl + dy * 0.006)); }
      else if (ptrs.size === 2) { var pts = Array.from(ptrs.values()), d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y); if (lastPinch) zoom(lastPinch / d); lastPinch = d; }
      idleT = performance.now(); state.dirty = true;
    });
    function up(e) { if (walk) { walkUp(e); return; } ptrs.delete(e.pointerId); if (ptrs.size < 2) lastPinch = 0; }
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', function (e) { if (walk) { e.preventDefault(); camera.fov = Math.max(35, Math.min(85, camera.fov + e.deltaY * 0.03)); camera.updateProjectionMatrix(); state.dirty = true; return; } if (state.rec) return; e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0012)); idleT = performance.now(); }, { passive: false });
    canvas.addEventListener('dblclick', function () { if (!walk) setView('esquina'); });

    /* ---------- Recorrido a pie ---------- */
    function aimAt(p) { var dx = p.tx - p.x, dz = p.tz - p.z, dist = Math.hypot(dx, dz) || 1; return { yaw: Math.atan2(-dx, -dz), pitch: Math.max(-0.25, Math.min(0.75, Math.atan2(p.ty - walk.eye, dist))) }; }
    function collideW(nx, nz) {
      var rad = 0.35, cs = walk.info ? walk.info.colliders : [];
      for (var it = 0; it < 2; it++) cs.forEach(function (b) {
        if (b.door && b.door.open < 0.5) return; // hoja cerrada: no estorba al lado de la jamba
        var cx = Math.max(b.x0, Math.min(b.x1, nx)), cz = Math.max(b.z0, Math.min(b.z1, nz)), ex = nx - cx, ez = nz - cz, d = Math.sqrt(ex * ex + ez * ez);
        if (d < rad) { if (d < 1e-4) { var dl = nx - b.x0, dr = b.x1 - nx, dt = nz - b.z0, db = b.z1 - nz, mn = Math.min(dl, dr, dt, db); if (mn === dl) nx = b.x0 - rad; else if (mn === dr) nx = b.x1 + rad; else if (mn === dt) nz = b.z0 - rad; else nz = b.z1 + rad; } else { nx = cx + ex / d * rad; nz = cz + ez / d * rad; } }
      });
      var B = walk.info ? walk.info.bounds : null; if (B) { nx = Math.max(B.x0, Math.min(B.x1, nx)); nz = Math.max(B.z0, Math.min(B.z1, nz)); }
      return [nx, nz];
    }
    // Ruta alrededor del edificio: si la línea recta lo cruza, se rodea por sus esquinas (el lado más corto)
    function routeW(ax, az, bx, bz) {
      var I = walk.info, m = 4, R = { x0: I.X0 - m, x1: -I.X0 + m, z0: I.ZF - I.D - m, z1: I.ZF + m }, zH = I.ZF + 1.2; // frente: se cruza solo si de verdad pasa por el edificio
      function hits(x1, z1, x2, z2) { for (var t = 0.02; t < 0.98; t += 0.02) { var x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t; if (x > R.x0 + 0.5 && x < R.x1 - 0.5 && z > R.z0 + 0.5 && z < zH) return true; } return false; }
      if (!hits(ax, az, bx, bz)) return [[bx, bz]];
      var C = [[R.x0, R.z1], [R.x0, R.z0], [R.x1, R.z0], [R.x1, R.z1]];
      function near(x, z) { var bi = 0, bd = 1e9; C.forEach(function (c, i) { var d = Math.hypot(c[0] - x, c[1] - z) + (hits(x, z, c[0], c[1]) ? 1e4 : 0); if (d < bd) { bd = d; bi = i; } }); return bi; }
      var i0 = near(ax, az), i1 = near(bx, bz), best = null;
      [1, -1].forEach(function (dir) {
        var pts = [], i = i0, len = 0, px = ax, pz = az, guard = 0;
        while (guard++ < 5) { pts.push(C[i]); len += Math.hypot(C[i][0] - px, C[i][1] - pz); px = C[i][0]; pz = C[i][1]; if (i === i1) break; i = (i + dir + 4) % 4; }
        len += Math.hypot(bx - px, bz - pz); if (!best || len < best.len) best = { pts: pts, len: len };
      });
      return best.pts.concat([[bx, bz]]);
    }
    function walkTo(x, z, look) { if (!walk.info) return; var q = collideW(x, z), pts = routeW(walk.x, walk.z, q[0], q[1]), len = 0, px = walk.x, pz = walk.z; pts.forEach(function (p) { len += Math.hypot(p[0] - px, p[1] - pz); px = p[0]; pz = p[1]; });
      walk.path = { pts: pts, i: 0, look: look || null, v: Math.max(4.2, Math.min(32, len / 6)) }; state.dirty = true; } // llega en ~7 s aunque el edificio sea largo
    // Ir a una puerta de la portada: hasta el frente y derecho por el vano (las hojas se abren al acercarse)
    function walkToDoor(q) {
      if (!walk.info) return; var ZF = walk.info.ZF, zo = ZF + Math.max(2.6, q.w / 2 + 1.1); // frente al vano, fuera del giro de las hojas abiertas
      var pre = walk.z < ZF + 0.6 ? routeW(walk.x, walk.z, q.x, ZF + 4.6) : walk.z < zo && Math.abs(walk.x - q.x) > q.w / 2 - 0.3 ? [[walk.x, zo]] : [];
      walk.path = { pts: pre.concat([[q.x, Math.max(zo, Math.min(walk.z, ZF + 6))], [q.x, ZF - 1.0]]), i: 0, door: q, v: 4.2 }; walk.lookT = walk.pitchT = null; walk.tour = null; state.dirty = true;
    }
    function doorAt(x, z) { var I = walk.info; return I && I.puertas ? I.puertas.filter(function (q) { return Math.abs(x - q.x) < q.w / 2 && z < I.ZF - 0.3 && z > I.ZF - q.R - 0.8; })[0] : null; }
    // Hojas: abren hacia la plaza cuando alguien se acerca (o va hacia ellas) y cierran al alejarse
    function stepDoors(dt) {
      var I = walk.info; if (!I || !I.puertas || !I.puertas.length) return false; var mv = false;
      I.puertas.forEach(function (q) {
        var near = Math.abs(walk.x - q.x) < q.w / 2 + 3.2 && walk.z < I.ZF + 5.5 && walk.z > I.ZF - q.R - 1, tg = near || (walk.path && walk.path.door === q) ? 1 : 0;
        if (Math.abs(tg - q.open) < 0.001) return;
        q.open = tg > q.open ? Math.min(1, q.open + dt * 1.2) : Math.max(0, q.open - dt * 0.9); mv = true;
        var e = q.open * q.open * (3 - 2 * q.open);
        q.leaves.forEach(function (lf) { lf.g.rotation.y = -lf.sg * e * 1.55; });
      });
      var d = doorAt(walk.x, walk.z);
      if (d && !walk.inDoor) { walk.inDoor = true; walk.path = null; if (opts.onDoor) opts.onDoor(d.i); } else if (!d) walk.inDoor = false;
      return mv;
    }
    function gotoPoi(i, go) {
      var I = walk.info; if (!I) return; var p = I.pois[i]; if (!p) return; var a = aimAt(p); walk.cur = i;
      if (go) walkTo(p.x, p.z, a); else { var q = collideW(p.x, p.z); walk.x = q[0]; walk.z = q[1]; walk.yaw = a.yaw; walk.pitch = a.pitch; walk.path = null; walk.lookT = walk.pitchT = null; }
      state.dirty = true; if (opts.onPoi) opts.onPoi(p, i);
    }
    function walkReady(info) {
      walk.info = info; scene.fog = new T.Fog(state.hora === 'noche' ? 0x0b0f17 : state.hora === 'tarde' ? 0xb8a89e : 0xc9d6e2, 120, 520);
      if (!walk.placed) { walk.placed = true; gotoPoi(0, false); } else { var q = collideW(walk.x, walk.z); walk.x = q[0]; walk.z = q[1]; }
    }
    function angDiff(a, b) { return ((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI; }
    function stepWalk(dt) {
      var moved = false, k = walk.keys, sp = (k.ShiftLeft || k.ShiftRight ? 6.5 : 3.2) * dt;
      var f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + walk.stick.y, sd = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0) + walk.stick.x;
      if (k.ArrowLeft) { walk.yaw += 1.5 * dt; moved = true; } if (k.ArrowRight) { walk.yaw -= 1.5 * dt; moved = true; }
      if (f || sd) {
        walk.path = null; if (walk.tour) { walk.tour = null; if (opts.onTour) opts.onTour(false); }
        var dx = -Math.sin(walk.yaw) * f + Math.cos(walk.yaw) * sd, dz = -Math.cos(walk.yaw) * f - Math.sin(walk.yaw) * sd, l = Math.sqrt(dx * dx + dz * dz) || 1, n = Math.min(1, l) / l;
        var q = collideW(walk.x + dx * n * sp, walk.z + dz * n * sp); walk.x = q[0]; walk.z = q[1]; moved = true;
      }
      if (walk.path) {
        var P = walk.path, tg = P.pts[P.i], ex = tg[0] - walk.x, ez = tg[1] - walk.z, d = Math.sqrt(ex * ex + ez * ez), v = (P.v || 4.2) * (walk.tour ? 1.2 : 1) * dt;
        if (d < v + 0.05) { walk.x = tg[0]; walk.z = tg[1]; P.i++; if (P.i >= P.pts.length) { walk.path = null; if (P.look) { walk.lookT = P.look.yaw; walk.pitchT = P.look.pitch; } if (walk.tour) walk.tour.wait = 3.2; } }
        else { var q2 = collideW(walk.x + ex / d * v, walk.z + ez / d * v); walk.x = q2[0]; walk.z = q2[1]; var want = Math.atan2(-ex, -ez); if (d > 0.6) walk.yaw += angDiff(want, walk.yaw) * Math.min(1, dt * 3); if (walk.pitch > 0.12) walk.pitch += (0.1 - walk.pitch) * Math.min(1, dt * 2); }
        moved = true;
      }
      if (walk.lookT != null) { var dy = angDiff(walk.lookT, walk.yaw); walk.yaw += dy * Math.min(1, dt * 2.5); if (Math.abs(dy) < 0.01) walk.lookT = null; moved = true; }
      if (walk.pitchT != null) { var dp = walk.pitchT - walk.pitch; walk.pitch += dp * Math.min(1, dt * 2.5); if (Math.abs(dp) < 0.005) walk.pitchT = null; moved = true; }
      if (stepDoors(dt)) moved = true;
      if (walk.tour && !walk.path && walk.lookT == null) { walk.tour.wait -= dt; walk.yaw += Math.sin(walk.tour.t += dt * 0.5) * dt * 0.12; moved = true; if (walk.tour.wait <= 0) nextTourW(); }
      return moved;
    }
    function nextTourW() {
      var T2 = walk.tour; if (!T2) return; var I = walk.info;
      if (T2.i >= I.pois.length) { walk.tour = null; if (opts.onTour) opts.onTour(false); return; }
      gotoPoi(T2.i++, true); T2.wait = 3.2; T2.t = 0;
    }
    var wdrag = null, wray = new T.Raycaster(), wndc = new T.Vector2();
    function walkDown(e) { if (e.button > 0) return; canvas.setPointerCapture(e.pointerId); wdrag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 }; if (walk.tour) { walk.tour = null; if (opts.onTour) opts.onTour(false); } if (opts.onInteract) opts.onInteract(); }
    function walkMove(e) {
      if (!wdrag || wdrag.id !== e.pointerId) return;
      var dx = e.clientX - wdrag.x, dy = e.clientY - wdrag.y; wdrag.x = e.clientX; wdrag.y = e.clientY; wdrag.moved += Math.abs(dx) + Math.abs(dy);
      var k = (e.pointerType === 'touch' ? 0.006 : 0.0045) * (camera.fov / 70); walk.yaw += dx * k; walk.pitch = Math.max(-1.1, Math.min(1.1, walk.pitch + dy * k)); walk.lookT = walk.pitchT = null; state.dirty = true;
    }
    function walkUp(e) {
      if (!wdrag || wdrag.id !== e.pointerId) return; var tap = wdrag.moved < 8 && performance.now() - wdrag.t < 450; wdrag = null; if (!tap) return;
      var rc = canvas.getBoundingClientRect(); wndc.set((e.clientX - rc.left) / rc.width * 2 - 1, -(e.clientY - rc.top) / rc.height * 2 + 1); wray.setFromCamera(wndc, camera);
      // tocar una puerta (o su vano): caminar hasta ella y entrar
      var PU = walk.info && walk.info.puertas || [], dm = []; PU.forEach(function (q) { q.meshes.forEach(function (m) { m.userData.door = q; dm.push(m); }); });
      if (dm.length) { var hd = wray.intersectObjects(dm, false)[0]; if (hd && hd.distance < 150) { walkToDoor(hd.object.userData.door); return; } }
      var o = wray.ray.origin, d = wray.ray.direction; if (d.y > -0.01) return; var t = -o.y / d.y; if (t > 260) return; walkTo(o.x + d.x * t, o.z + d.z * t);
    }
    function wVisible() { var r = canvas.getBoundingClientRect(); return r.bottom > 60 && r.top < innerHeight - 60 && r.width > 0; }
    if (walk) {
      global.addEventListener('keydown', function (e) { var t = e.target; if (!state.visible || (t && /INPUT|SELECT|TEXTAREA/.test(t.tagName)) || !wVisible()) return; if (/^(KeyW|KeyA|KeyS|KeyD|Arrow\w+|ShiftLeft|ShiftRight)$/.test(e.code)) { walk.keys[e.code] = true; if (!/Shift/.test(e.code)) e.preventDefault(); if (walk.tour) { walk.tour = null; if (opts.onTour) opts.onTour(false); } } });
      global.addEventListener('keyup', function (e) { walk.keys[e.code] = false; });
      global.addEventListener('blur', function () { walk.keys = {}; });
    }
    function zoom(k) { state.tRad = Math.max(state.fit * 0.35, Math.min(state.fit * 2.6, state.tRad * k)); state.dirty = true; }

    /* ---------- Bucle ---------- */
    var raf = 0, lastT = 0, recHook = null;
    function frame(t) {
      raf = requestAnimationFrame(frame);
      var dt = Math.min(0.05, (t - (lastT || t)) / 1000); lastT = t;
      if (!state.visible) return;
      if (walk) {
        var mv = walk.info ? stepWalk(dt) : false;
        if (mv || state.dirty) { camera.position.set(walk.x, walk.eye, walk.z); camera.rotation.set(walk.pitch, walk.yaw, 0, 'YXZ'); renderer.render(scene, camera); state.dirty = false; if (opts.onMove) opts.onMove(walk.x, walk.z, walk.yaw); }
        return;
      }
      if (recHook) recHook(dt);
      else if (state.spin && !ptrs.size && t - idleT > 1500) { state.tAz += dt * 0.32; }
      var k = 1 - Math.pow(0.0015, dt);
      var moving = Math.abs(state.tAz - state.az) + Math.abs(state.tEl - state.el) + Math.abs(state.tRad - state.rad) > 1e-4;
      state.az += (state.tAz - state.az) * k; state.el += (state.tEl - state.el) * k; state.rad += (state.tRad - state.rad) * k;
      if (moving || state.dirty || recHook) { place(); renderer.render(scene, camera); state.dirty = false; }
    }
    function resize() {
      var w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
      renderer.setSize(w, h, false); camera.aspect = w / h;
      if (walk) { var hf = (w / h < 1 ? 86 : 80) * Math.PI / 180; camera.fov = Math.max(48, Math.min(92, 2 * Math.atan(Math.tan(hf / 2) / camera.aspect) * 180 / Math.PI)); }
      else camera.fov = w / h < 0.9 ? 50 : 38;
      camera.updateProjectionMatrix(); state.dirty = true;
    }
    var ro = global.ResizeObserver ? new ResizeObserver(resize) : null; if (ro) ro.observe(canvas); else global.addEventListener('resize', resize);
    var io = global.IntersectionObserver ? new IntersectionObserver(function (en) { state.visible = en[en.length - 1].isIntersecting && !document.hidden; state.dirty = true; }) : null; if (io) io.observe(canvas);
    document.addEventListener('visibilitychange', function () { state.visible = !document.hidden; });
    raf = requestAnimationFrame(frame);

    /* ---------- Exportar ---------- */
    function snapshot(label) {
      place(); renderer.render(scene, camera);
      var src = renderer.domElement, w = src.width, h = src.height, c = document.createElement('canvas'); c.width = w; c.height = h;
      var g = c.getContext('2d'); g.drawImage(src, 0, 0);
      var u = Math.max(1, w / 1200);
      g.fillStyle = 'rgba(11,15,23,.78)'; g.fillRect(0, h - 56 * u, w, 56 * u);
      g.fillStyle = '#D4AF37'; g.fillRect(24 * u, h - 20 * u, 34 * u, 2 * u);
      g.fillStyle = '#fff'; g.font = '600 ' + (18 * u) + 'px Montserrat, Inter, sans-serif'; g.fillText('RINOVAIA', 24 * u, h - 28 * u);
      g.fillStyle = '#C0C6D4'; g.font = (13 * u) + 'px Inter, sans-serif'; g.textAlign = 'right'; g.fillText(label || '', w - 24 * u, h - 24 * u);
      return new Promise(function (res) { c.toBlob(res, 'image/png'); });
    }
    function videoType() {
      if (!global.MediaRecorder || !canvas.captureStream) return null;
      var types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
      for (var i = 0; i < types.length; i++) if (MediaRecorder.isTypeSupported(types[i])) return types[i];
      return null;
    }
    function record360(seconds, onProgress) {
      var type = videoType();
      if (!type) return Promise.reject(new Error('Este navegador no permite grabar video del render. Usa Chrome, Edge o Safari actualizados.'));
      seconds = seconds || 12;
      return new Promise(function (res, rej) {
        var stream = canvas.captureStream(30), chunks = [], rec;
        try { rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8e6 }); } catch (e) { rej(e); return; }
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = function () { state.rec = false; recHook = null; stream.getTracks().forEach(function (t) { t.stop(); }); res({ blob: new Blob(chunks, { type: type.split(';')[0] }), ext: type.indexOf('mp4') > -1 ? 'mp4' : 'webm' }); };
        rec.onerror = function (e) { state.rec = false; recHook = null; rej(e.error || new Error('Falló la grabación')); };
        state.rec = true; state.tRad = state.rad = state.fit * 1.05; state.tEl = state.el = Math.max(0.16, Math.min(0.42, state.el));
        var start = state.az, done = 0;
        state.az = state.tAz = start;
        recHook = function (dt) {
          done += dt; var f = Math.min(1, done / seconds);
          state.az = state.tAz = start + f * Math.PI * 2;
          if (onProgress) onProgress(f);
          if (f >= 1 && rec.state === 'recording') rec.stop();
        };
        rec.start(250);
      });
    }

    return {
      update: function (s, o) { if (o) { if (o.hora) state.hora = o.hora; if (o.lat != null) state.lat = o.lat; if (o.month) state.month = o.month; if ('rumbo' in o) state.rumbo = o.rumbo == null ? null : +o.rumbo; } var first = !state.spec; state.spec = s; build(s); if (first) { state.rad = state.tRad = state.fit; state.az = state.tAz = 0.62; } else state.tRad = Math.max(state.fit * 0.35, Math.min(state.fit * 2.6, state.tRad)); resize(); },
      setHora: function (h) { state.hora = h; if (state.spec) build(state.spec); },
      setView: setView,
      setSpin: function (b) { state.spin = b; idleT = 0; },
      spinning: function () { return state.spin; },
      png: snapshot, record360: record360, canRecord: function () { return !!videoType(); },
      resize: resize,
      // Recorrido a pie
      pois: function () { return walk && walk.info ? walk.info.pois.map(function (p) { return p.n; }) : []; },
      poi: function (i, go) { if (walk) gotoPoi(i, go); },
      walkTo: function (x, z) { if (walk) walkTo(x, z); },
      // Puertas de la portada (recorrido): entrar por una y, al salir, quedar frente a ella mirando a la plaza
      puertas: function () { return walk && walk.info && walk.info.puertas ? walk.info.puertas.map(function (q) { return { i: q.i, x: q.x, w: q.w, main: q.main }; }) : []; },
      pose: function (x, z, yaw, pitch) { if (!walk) return; walk.x = x; walk.z = z; walk.yaw = yaw || 0; walk.pitch = pitch || 0; walk.path = null; walk.lookT = walk.pitchT = null; state.dirty = true; },
      walkToDoor: function (i) { var q = walk && walk.info && walk.info.puertas && walk.info.puertas[i]; if (q) walkToDoor(q); },
      atDoor: function (i) {
        var I = walk && walk.info; if (!I) return; var q = I.puertas && I.puertas[i], x = q ? q.x : I.puerta ? I.puerta.x : 0;
        walk.x = x; walk.z = I.ZF + 2.6; walk.yaw = Math.PI; walk.pitch = 0.02; walk.path = null; walk.lookT = walk.pitchT = null; walk.inDoor = false;
        if (q) { q.open = 1; q.leaves.forEach(function (lf) { lf.g.rotation.y = -lf.sg * 1.55; }); }
        state.dirty = true;
      },
      tour: function (on) { if (!walk || !walk.info) return; if (!on) { walk.tour = null; return; } walk.tour = { i: 0, wait: 0, t: 0 }; nextTourW(); },
      setStick: function (x, y) { if (!walk) return; walk.stick.x = x; walk.stick.y = y; state.dirty = true; },
      walkState: function () { return walk ? { x: walk.x, z: walk.z, yaw: walk.yaw, info: walk.info, cur: walk.cur } : null; },
      jpg: function () { if (walk) { camera.position.set(walk.x, walk.eye, walk.z); camera.rotation.set(walk.pitch, walk.yaw, 0, 'YXZ'); } else place(); renderer.render(scene, camera); return canvas.toDataURL('image/jpeg', 0.92); },
      start: function () { state.visible = true; state.dirty = true; },
      stop: function () { if (walk) walk.keys = {}; },
      destroy: function () { cancelAnimationFrame(raf); if (ro) ro.disconnect(); if (io) io.disconnect(); clear(); renderer.dispose(); }
    };
  }

  global.RinovaRender3D = { load: load, webgl: webgl, create: create };
})(window);
