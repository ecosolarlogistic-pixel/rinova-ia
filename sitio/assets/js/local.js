/* RINOVAIA — aplicación fuera de línea (motor).
   Se carga ANTES de sesion.js. El cliente de Supabase usa RinovaLocal.fetch, así el portal, el Estudio y el catálogo
   trabajan igual con o sin internet:
   - Con internet: todo va al servidor, como siempre.
   - Sin internet: las lecturas salen de la copia del dispositivo y los cambios se guardan en una cola.
   - Al volver: la cola se sube en orden y la copia se actualiza.
   Dónde trabaja:
   - Aplicación instalada (Windows, Mac, Android; carpeta app/) y app de inicio en iPhone y iPad: siempre. Al entrar con una
     cuenta la copia se prepara sola, y sin cuenta ni internet se puede trabajar en el equipo («solo») y subirlo después.
   - Navegador: solo donde Dirección lo encendió (portal › Dirección › Aplicación fuera de línea).
   La copia va cifrada (AES-256-GCM) con una llave que se abre con la contraseña de la cuenta (PBKDF2). La llave abierta
   vive en sessionStorage, igual que la sesión: al cerrar la app se borra. */
(function () {
  'use strict';
  var OFFK = 'rinova.auth.off', SINT = 'rinova.auth.sint', SOLO = 'rinova.auth.solo', CAIDA = 'rinova.caida', MARCA = 'rinovaia-fuera-de-linea';
  var ITER = 600000, LIM = 9000, REVISA = 15000, REFRESCO = 5 * 60 * 1000;
  var NAT = (/RinovaiaApp\/([\d.]+)/.exec(navigator.userAgent) || [])[1] || '', IOSAPP = !NAT && navigator.standalone === true, APP = !!NAT || IOSAPP;
  var EQUIPO = '00000000-0000-4000-8000-000000000001'; // usuario del trabajo sin cuenta
  function solo() { return !!(store && store.get(SOLO)); }
  var red = window.fetch.bind(window);
  var db = null, URL0 = '', APIKEY = '', store = null;
  var meta = null, pend = 0, sinSesion = false, sincronizando = null, llave = null, llaveB64 = '', rev = 0;

  /* ---------- Tablas que se llevan al dispositivo ---------- */
  var T = {
    projects: { uuid: 1, hijos: [['budgets', 'project_id']], suelta: [['obras', 'project_id']] },
    obras: { uuid: 1, hijos: [['obra_etapas', 'obra_id']] },
    obra_etapas: {}, profiles: {}, leads: {}, chatbot_leads: {}, asistente_settings: {},
    cat_partidas: {}, cat_insumos: {}, cat_conceptos: { hijos: [['cat_concepto_insumos', 'concepto_id']] },
    cat_concepto_insumos: { pk: ['concepto_id', 'insumo_id'] }, cat_parametros: {},
    budgets: { hijos: [['budget_items', 'budget_id']] }, budget_items: {}
  };
  var NOMBRE = { projects: 'Proyecto', obras: 'Obra', obra_etapas: 'Etapa', profiles: 'Mi cuenta', leads: 'Prospecto', chatbot_leads: 'Prospecto', asistente_settings: 'Asistente', cat_insumos: 'Insumo', cat_conceptos: 'Concepto', cat_concepto_insumos: 'Composición de concepto', cat_parametros: 'Parámetros', cat_partidas: 'Partida', budgets: 'Presupuesto', budget_items: 'Partida de presupuesto' };
  function pkDe(t) { return T[t].pk || ['id']; }
  function clave(t, r) { return pkDe(t).map(function (k) { return String(r[k]); }).join('|'); }

  /* ---------- IndexedDB (una caja llave → valor) ---------- */
  var idb = null;
  function abre() {
    if (!idb) idb = new Promise(function (ok, ko) {
      var q = indexedDB.open('rinova-local', 1);
      q.onupgradeneeded = function () { q.result.createObjectStore('caja'); };
      q.onsuccess = function () { q.result.onversionchange = function () { q.result.close(); idb = null; }; ok(q.result); };
      q.onerror = function () { idb = null; ko(q.error); };
    });
    return idb;
  }
  function lee(k) { return abre().then(function (d) { return new Promise(function (ok, ko) { var q = d.transaction('caja').objectStore('caja').get(k); q.onsuccess = function () { ok(q.result); }; q.onerror = function () { ko(q.error); }; }); }); }
  // Todo lo de un cambio se escribe en una sola transacción: o queda completo o no queda
  function escribe(o) {
    return abre().then(function (d) {
      return new Promise(function (ok, ko) {
        var tx = d.transaction('caja', 'readwrite'), s = tx.objectStore('caja');
        Object.keys(o).forEach(function (k) { if (o[k] === undefined) s.delete(k); else s.put(o[k], k); });
        tx.oncomplete = function () { ok(); }; tx.onerror = tx.onabort = function () { ko(tx.error || new Error('No hay espacio en el dispositivo')); };
      });
    });
  }
  var cadenas = {};
  function candado(nombre, fn) {
    if (navigator.locks) return navigator.locks.request(nombre, fn);
    var p = (cadenas[nombre] || Promise.resolve()).then(fn); cadenas[nombre] = p.catch(function () { }); return p;
  }

  /* ---------- Cifrado ---------- */
  function b64(buf) { var a = new Uint8Array(buf), s = ''; for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); }
  function deB64(s) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function deClave(pw, sal, iter) {
    return crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']).then(function (k) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iter }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function sella(k, datos) { var iv = crypto.getRandomValues(new Uint8Array(12)); return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, datos).then(function (ct) { return { iv: iv, ct: ct }; }); }
  function abreSello(k, s) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: s.iv }, k, s.ct); }
  function envuelve(pw, cruda) { var sal = crypto.getRandomValues(new Uint8Array(16)); return deClave(pw, sal, ITER).then(function (kek) { return sella(kek, cruda); }).then(function (w) { return { sal: sal, iter: ITER, w: w }; }); }
  function activo() { return !!(store && store.get(OFFK)); }
  function laLlave() {
    var v = store.get(OFFK); if (!v) return Promise.reject(new Error('La copia del dispositivo está cerrada'));
    if (llave && llaveB64 === v) return Promise.resolve(llave);
    return crypto.subtle.importKey('raw', deB64(v), 'AES-GCM', false, ['encrypt', 'decrypt']).then(function (k) { llave = k; llaveB64 = v; return k; });
  }
  function cifra(v) { return laLlave().then(function (k) { return sella(k, new TextEncoder().encode(JSON.stringify(v))); }); }
  function carga(k, def) { return lee(k).then(function (s) { return s ? laLlave().then(function (l) { return abreSello(l, s); }).then(function (b) { return JSON.parse(new TextDecoder().decode(b)); }) : def; }); }

  // Conjunto de trabajo: tablas y cola que se leen y se guardan juntas
  function Trabajo() { this.t = {}; this.sucias = {}; }
  Trabajo.prototype.lee = function (nombres) {
    var w = this;
    return Promise.all(nombres.map(function (n) { return w.t[n] ? null : carga(n === 'cola' || n === 'falla' ? n : 't:' + n, []).then(function (v) { w.t[n] = v; }); })).then(function () { return w; });
  };
  Trabajo.prototype.toca = function (n) { this.sucias[n] = 1; };
  Trabajo.prototype.guarda = function () {
    var w = this, ks = Object.keys(w.sucias), o = {};
    if (!ks.length) return Promise.resolve();
    return Promise.all(ks.map(function (n) { return cifra(w.t[n]).then(function (s) { o[n === 'cola' || n === 'falla' ? n : 't:' + n] = s; }); })).then(function () {
      return lee('meta');
    }).then(function (m) {
      if (!m) throw new Error('La aplicación fuera de línea se desactivó en este dispositivo');
      m.rev = (m.rev || 0) + 1;
      if (w.sucias.cola) m.pend = w.t.cola.length;
      if (w.sucias.falla) m.fallas = w.t.falla.length;
      o.meta = m; return escribe(o).then(function () { meta = m; pend = m.pend || 0; rev = m.rev; avisa(); });
    });
  };

  /* ---------- Aviso a la página y a las otras pestañas ---------- */
  var bc = null; try { bc = new BroadcastChannel('rinova.local'); } catch (e) { }
  if (bc) bc.onmessage = function (e) { leeMeta().then(function () { pinta(); evento('estado'); if (e.data === 'sync') evento('sincronizado'); }); };
  function evento(n) { document.dispatchEvent(new CustomEvent('rinova:' + (n === 'estado' ? 'local' : n), { detail: estado() })); }
  function avisa(sync) { pinta(); evento('estado'); if (sync) evento('sincronizado'); if (bc) bc.postMessage(sync ? 'sync' : 'estado'); }
  function leeMeta() { return lee('meta').then(function (m) { meta = m || null; pend = m ? m.pend || 0 : 0; return meta; }).catch(function () { return null; }); }

  /* ---------- Conexión ---------- */
  function caidaHasta() { return store ? +store.get(CAIDA) || 0 : 0; }
  function enLinea() { return navigator.onLine !== false && !(caidaHasta() > Date.now()); }
  function cayo() { var antes = enLinea(); store.set(CAIDA, String(Date.now() + REVISA * 4)); if (antes) avisa(); }
  function volvio() { if (caidaHasta()) { store.del(CAIDA); avisa(); } }
  function limite(url, init, ms) {
    var c = new AbortController(), t = ms ? setTimeout(function () { c.abort(); }, ms) : 0;
    return red(url, Object.assign({}, init, { signal: c.signal })).then(function (r) { clearTimeout(t); return r; }, function (e) { clearTimeout(t); throw e; });
  }
  function hayServidor() {
    if (navigator.onLine === false) return Promise.resolve(false);
    return limite(URL0 + '/auth/v1/health', { headers: { apikey: APIKEY }, cache: 'no-store' }, 6000).then(function (r) { return r.status < 500; }, function () { return false; });
  }
  var revisando = null;
  function revisa() {
    if (!activo() || solo() || revisando) return revisando || Promise.resolve();
    revisando = hayServidor().then(function (ok) {
      if (!ok) { cayo(); return; }
      volvio();
      if (pend || store.get(SINT)) return sincroniza();
    }).catch(function (e) { console.warn('fuera de línea', e); }).then(function () { revisando = null; });
    return revisando;
  }

  /* ---------- fetch del cliente de Supabase ---------- */
  function json(v, st) { return new Response(v === null ? null : JSON.stringify(v), { status: st || 200, headers: { 'Content-Type': 'application/json' } }); }
  function esRed(e) { return e && (e.name === 'TypeError' || e.name === 'AbortError'); }
  function fetchLocal(input, init) {
    var u = new URL(typeof input === 'string' ? input : input.url || String(input)); init = init || {};
    if (!activo() || u.origin !== URL0) return red(input, init);
    if (u.pathname === '/auth/v1/token' && u.searchParams.get('grant_type') === 'refresh_token') return renuevaToken(input, init);
    if (u.pathname === '/auth/v1/user' && String(init.method).toUpperCase() === 'PUT') return red(input, init).then(function (r) { return r.ok ? cambioClave(init.body).then(function () { return r; }) : r; });
    if (solo() && u.pathname === '/auth/v1/logout') return Promise.resolve(json(null, 204));
    var m = u.pathname.match(/^\/rest\/v1\/(rpc\/)?([a-z_]+)$/);
    if (!m || (m[1] ? !RPC[m[2]] : !T[m[2]])) {
      if (solo() && !/^\/auth\/v1\/(token|signup|recover|health|verify|otp)/.test(u.pathname)) return Promise.resolve(json({ message: 'Para esto entra con tu cuenta y con internet.', code: 'LOCAL', details: '', hint: '' }, 400));
      return red(input, init);
    }
    return rest(u, init, m[2], !!m[1]);
  }

  // Sin internet el token no se puede renovar: se prolonga solo en este dispositivo para seguir trabajando.
  // El servidor nunca acepta ese token vencido; al volver la conexión se pide uno de verdad antes de subir nada.
  function renuevaToken(input, init) {
    function prolonga() {
      return Promise.resolve(carga('ses', null)).then(function (s) {
        if (!s) throw new TypeError('Failed to fetch');
        store.set(SINT, '1');
        return json({ access_token: s.access_token, refresh_token: s.refresh_token, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: s.user });
      });
    }
    if (solo() || !enLinea()) return prolonga();
    return limite(input, init, 12000).then(function (r) {
      if (r.ok) { store.del(SINT); sinSesion = false; }
      else if (r.status >= 500) { cayo(); return prolonga(); }
      else if (r.status >= 400 && r.status !== 429) { sinSesion = true; avisa(); }
      return r;
    }, function (e) { if (!esRed(e)) throw e; cayo(); return prolonga(); });
  }
  function tokenBueno() {
    if (!store.get(SINT)) return db.auth.getSession().then(function (r) { return r.data.session && r.data.session.access_token; });
    return db.auth.refreshSession().then(function (r) { return !r.error && !store.get(SINT) && r.data.session ? r.data.session.access_token : null; });
  }

  function rest(u, init, n, esRpc) {
    var met = String(init.method || 'GET').toUpperCase(), lectura = met === 'GET' || met === 'HEAD' || (esRpc && RPC[n].lectura);
    var h = new Headers(init.headers), cuerpo = init.body ? JSON.parse(init.body) : null, local = function () { return enLocal(u, h, met, n, esRpc, cuerpo, false); };
    if (!lectura && !esRpc && met === 'POST' && T[n].uuid && cuerpo) [].concat(cuerpo).forEach(function (r) { if (!r.id) r.id = crypto.randomUUID(); }); // reintentar no duplica
    return leeMeta().then(function () {
      if (!meta) return red(u.href, init);
      if (solo() || !enLinea() || sinSesion) return local();
      var antes = pend || store.get(SINT) ? sincroniza() : Promise.resolve();
      return antes.then(function () {
        if (pend || sinSesion || !enLinea()) return local();
        return traduce(u, cuerpo).then(function () {
          if (n === 'projects' && !lectura && u.searchParams.get('select') && u.searchParams.get('select') !== '*') u.searchParams.set('select', u.searchParams.get('select') + ',updated_at');
          return db.auth.getSession();
        }).then(function (r) {
          if (store.get(SINT)) throw new TypeError('sin conexión');
          var s = r.data && r.data.session; if (s) h.set('Authorization', 'Bearer ' + s.access_token);
          return limite(u.href, { method: met, headers: h, body: cuerpo === null ? undefined : JSON.stringify(cuerpo) }, lectura ? LIM : 25000);
        }).then(function (r) {
          if (r.status >= 500 && lectura) { cayo(); return local(); }
          if (r.ok && !lectura) return trasGuardar(r.clone(), n, esRpc, met, u, cuerpo).then(function () { return r; });
          return r;
        }, function (e) {
          if (!esRed(e)) throw e;
          cayo(); return lectura ? local() : enLocal(u, h, met, n, esRpc, cuerpo, true); // no se sabe si llegó: al subirlo se comprueba
        });
      });
    });
  }

  // Lo guardado con internet también queda en la copia (con la fecha del servidor, para detectar conflictos después)
  function trasGuardar(r, n, esRpc, met, u, cuerpo) {
    pideRefresco();
    if (esRpc || n !== 'projects' || met === 'DELETE') return Promise.resolve();
    return r.json().then(function (res) {
      res = [].concat(res)[0]; if (!res || !res.id || !res.updated_at) return;
      return candado('rinova-local', function () {
        return new Trabajo().lee(['projects']).then(function (w) {
          var f = w.t.projects.find(function (p) { return p.id === res.id; });
          if (!f) { f = nueva('projects', {}); w.t.projects.unshift(f); }
          Object.assign(f, [].concat(cuerpo)[0], res); w.toca('projects'); return w.guarda();
        });
      });
    }).catch(function () { });
  }

  /* ---------- Identificadores temporales (filas creadas sin internet) ---------- */
  var ultimo = 0;
  function temporal() { ultimo = Math.max(ultimo + 1, Date.now() * 100 + Math.floor(Math.random() * 100)); return -ultimo; }
  function aplicaMapa(o, mapa) { if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { if ((k === 'id' || /_id$/.test(k) || k === 'p_budget_id') && mapa[o[k]] != null) o[k] = mapa[o[k]]; else if (k === 'p_conceptos') o[k] = o[k].map(function (x) { return mapa[x] != null ? mapa[x] : x; }); }); }
  function traduce(u, cuerpo) {
    return lee('mapa').then(function (mapa) {
      if (!mapa) return;
      Array.from(u.searchParams.entries()).forEach(function (p) { var v = p[1].replace(/-\d{14,}/g, function (x) { return mapa[x] != null ? mapa[x] : x; }); if (v !== p[1]) u.searchParams.set(p[0], v); });
      if (cuerpo) [].concat(cuerpo).forEach(function (r) { aplicaMapa(r, mapa); });
    });
  }

  /* ---------- Motor local: responde como el servidor ---------- */
  var FIJOS = { select: 1, order: 1, limit: 1, offset: 1, on_conflict: 1, columns: 1 };
  function filtro(u) {
    var fs = [];
    u.searchParams.forEach(function (v, k) {
      if (FIJOS[k]) return;
      var i = v.indexOf('.'), op = v.slice(0, i), x = v.slice(i + 1), lista;
      if (op === 'in') lista = x.slice(1, -1).split(',').map(function (s) { return s.replace(/^"|"$/g, ''); });
      if (['eq', 'neq', 'in', 'is'].indexOf(op) < 0) throw new Error('Consulta no disponible sin internet');
      fs.push(function (r) { var y = r[k]; if (op === 'is') return String(y == null ? null : y) === x; if (y == null) return false; y = String(y); return op === 'eq' ? y === x : op === 'neq' ? y !== x : lista.indexOf(y) >= 0; });
    });
    return function (r) { return fs.every(function (f) { return f(r); }); };
  }
  function ordena(filas, o) {
    if (!o) return filas;
    var cs = o.split(',').map(function (s) { var p = s.split('.'); return { k: p[0], s: p[1] === 'desc' ? -1 : 1 }; });
    return filas.slice().sort(function (a, b) {
      for (var i = 0; i < cs.length; i++) { var x = a[cs[i].k], y = b[cs[i].k]; if (x === y) continue; if (x == null) return cs[i].s; if (y == null) return -cs[i].s; if (x < y) return -cs[i].s; if (x > y) return cs[i].s; }
      return 0;
    });
  }
  function proyecta(filas, sel) {
    if (!sel) return filas;
    var ks = sel.split(',').filter(function (k) { return !/\(/.test(k); });
    if (ks.indexOf('*') >= 0) return filas;
    return filas.map(function (r) { var o = {}; ks.forEach(function (k) { o[k] = r[k] === undefined ? null : r[k]; }); return o; });
  }
  function respuesta(filas, h, met, u) {
    var una = /vnd\.pgrst\.object/.test(h.get('Accept') || ''), repr = met === 'GET' || /return=representation/.test(h.get('Prefer') || '');
    if (!repr) return json(null, 204);
    filas = proyecta(filas, u.searchParams.get('select'));
    if (una) return filas.length === 1 ? json(filas[0], met === 'POST' ? 201 : 200) : json({ code: 'PGRST116', message: 'No encontré ese registro en este dispositivo', details: '', hint: '' }, 406);
    return json(filas, met === 'POST' ? 201 : 200);
  }
  var COSTOS = ['cat_insumos', 'cat_conceptos', 'cat_concepto_insumos', 'cat_parametros', 'budgets', 'budget_items'];

  function enLocal(u, h, met, n, esRpc, cuerpo, duda) {
    return traduce(u, cuerpo).then(function () {
      if (esRpc && RPC[n].lectura) return RPC[n].fn(cuerpo).then(function (v) { return json(v); });
      if (met === 'GET') {
        var emb = n === 'obras' && /obra_etapas\(/.test(u.searchParams.get('select') || '');
        return new Trabajo().lee([n].concat(emb ? ['obra_etapas'] : [])).then(function (w) {
          var filas = ordena(w.t[n].filter(filtro(u)), u.searchParams.get('order'));
          var de = +u.searchParams.get('offset') || 0, lim = u.searchParams.get('limit'); filas = filas.slice(de, lim ? de + +lim : undefined);
          if (emb) filas = filas.map(function (o) { return Object.assign({}, o, { obra_etapas: w.t.obra_etapas.filter(function (e) { return e.obra_id === o.id; }) }); });
          return respuesta(filas, h, 'GET', u);
        });
      }
      return candado('rinova-local', function () {
        var hacen = [n, 'cola'];
        if (met === 'DELETE') hacen = hacen.concat(['budgets', 'budget_items', 'obras', 'obra_etapas', 'cat_concepto_insumos']);
        if (esRpc || COSTOS.indexOf(n) >= 0) hacen = hacen.concat(COSTOS, ['cat_partidas']);
        hacen = hacen.filter(function (x, i) { return hacen.indexOf(x) === i && (T[x] || x === 'cola'); });
        return new Trabajo().lee(hacen).then(function (w) {
          var out;
          if (esRpc) out = RPC[n].fn(cuerpo, w, duda);
          else if (met === 'POST') out = [].concat(cuerpo).map(function (r) { return inserta(w, n, r, /merge-duplicates/.test(h.get('Prefer') || ''), duda); });
          else if (met === 'PATCH') { var f = filtro(u); out = w.t[n].filter(f).map(function (r) { return cambia(w, n, r, cuerpo, duda); }); }
          else if (met === 'DELETE') { var g = filtro(u); out = w.t[n].filter(g); out.forEach(function (r) { borra(w, n, r); }); }
          if (w.t.budget_items && w.t.cat_conceptos) recalcula(w);
          return w.guarda().then(function () { return esRpc ? json(out) : respuesta(out, h, met, u); });
        });
      });
    }).catch(function (e) { if (esRed(e)) throw e; return json({ message: e.message || 'No se pudo guardar en el dispositivo', code: 'LOCAL', details: '', hint: '' }, 400); });
  }

  function ahora() { return new Date().toISOString(); }
  function nueva(t, r) {
    var d = { created_at: ahora(), updated_at: ahora() }, yo = meta ? meta.uid : null, cod = 'SIN-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    if (t === 'projects') Object.assign(d, { code: cod, owner_id: yo, client_name: null, city: null, status: 'borrador', stage: 'diseno', data: {}, budget_total: null, area_m2: null });
    if (t === 'obras') Object.assign(d, { code: cod, status: 'planeada', color: '#D4AF37', created_by: yo, budget: null, notes: null });
    if (t === 'obra_etapas') Object.assign(d, { progress: 0, status: 'pendiente', sort_order: 0, responsible_id: null, notes: null });
    if (t === 'cat_insumos') Object.assign(d, { activo: true });
    if (t === 'cat_conceptos') Object.assign(d, { activo: true, costo_material: 0, costo_mano_obra: 0, costo_equipo: 0, costo_directo: 0 });
    if (t === 'budgets') Object.assign(d, { currency: 'MXN', status: 'borrador', subtotal: 0, tax_rate: 16, total: 0, notes: null, created_by: yo, nombre: null, obra_id: null, indirectos_pct: 12, financiamiento_pct: 1.5, utilidad_pct: 10 });
    if (t === 'budget_items') d = { sort_order: 0, concepto_id: null, clave: null, costo_material: null, costo_mano_obra: null, costo_equipo: null };
    if (t === 'cat_concepto_insumos') d = {};
    return Object.assign(d, r);
  }
  // Mismas reglas que los disparadores de la base
  function reglas(t, r, antes) {
    if (t === 'obra_etapas') { if (+r.progress === 100) r.status = 'terminada'; else if (r.status === 'terminada') r.progress = 100; else if (r.progress > 0 && r.status === 'pendiente') r.status = 'en_proceso'; }
    if ((t === 'obras' || t === 'obra_etapas') && r.end_date < r.start_date) throw new Error('El fin no puede ser antes del inicio.');
    if (antes && 'updated_at' in r) r.updated_at = ahora();
  }
  function unico(w, t, r) { if ((t === 'cat_insumos' || t === 'cat_conceptos') && w.t[t].some(function (x) { return x !== r && x.clave === r.clave; })) throw new Error('Esa clave ya existe.'); }
  function copia(v) { return JSON.parse(JSON.stringify(v)); }
  function inserta(w, t, r, mezcla, duda) {
    r = copia(r);
    if (mezcla) { var ya = w.t[t].find(function (x) { return clave(t, x) === clave(t, r); }); if (ya) return cambia(w, t, ya, r, duda); }
    if (!T[t].pk && r.id == null) r.id = T[t].uuid ? crypto.randomUUID() : temporal();
    var f = nueva(t, r); reglas(t, f);
    if (t === 'budgets') { var p = w.t.cat_parametros[0]; if (p) [['indirectos_pct', 12], ['financiamiento_pct', 1.5], ['utilidad_pct', 10]].forEach(function (c) { if (+f[c[0]] === c[1]) f[c[0]] = p[c[0]]; }); }
    w.t[t].push(f); unico(w, t, f); w.toca(t);
    encola(w, { m: 'insert', t: t, k: clave(t, f), row: r, duda: duda ? 1 : 0 });
    return f;
  }
  function cambia(w, t, r, cambios, duda) {
    var dif = {}, base = r.updated_at || null;
    Object.keys(cambios).forEach(function (k) { if (pkDe(t).indexOf(k) < 0 && canon(cambios[k]) !== canon(r[k])) dif[k] = copia(cambios[k]); });
    if (!Object.keys(dif).length) return r;
    var prueba = Object.assign({}, r, dif); reglas(t, prueba, true); Object.assign(r, prueba); unico(w, t, r); w.toca(t);
    var pk = {}; pkDe(t).forEach(function (k) { pk[k] = r[k]; });
    encola(w, { m: 'update', t: t, k: clave(t, r), pk: pk, row: dif, base: base, duda: duda ? 1 : 0 });
    return r;
  }
  function borra(w, t, r) {
    var fuera = {}, col = w.t.cola, pk = {};
    pkDe(t).forEach(function (k) { pk[k] = r[k]; });
    (function baja(t, r) {
      fuera[t + ':' + clave(t, r)] = 1; w.t[t] = w.t[t].filter(function (x) { return x !== r; }); w.toca(t);
      (T[t].hijos || []).forEach(function (h) { (w.t[h[0]] || []).filter(function (x) { return x[h[1]] === r.id; }).forEach(function (x) { baja(h[0], x); }); });
      (T[t].suelta || []).forEach(function (h) { (w.t[h[0]] || []).forEach(function (x) { if (x[h[1]] === r.id) { x[h[1]] = null; w.toca(h[0]); } }); });
    })(t, r);
    var k = clave(t, r), era = col.some(function (o) { return o.m === 'insert' && o.t === t && o.k === k && !o.duda && !o.intento; });
    w.t.cola = col.filter(function (o) { return !fuera[o.t + ':' + o.k]; }); w.toca('cola');
    if (era) { w.t.cola.forEach(function (o) { if (o.t === 'obras' && t === 'projects' && o.row && o.row.project_id === r.id) o.row.project_id = null; }); }
    else encola(w, { m: 'delete', t: t, k: k, pk: pk, row: null });
  }
  function encola(w, op) {
    var c = w.t.cola, i;
    op.id = crypto.randomUUID(); op.ts = ahora();
    op.titulo = nombreDe(w, op);
    if (op.m === 'update') {
      // Varios guardados del mismo registro se suben una sola vez
      for (i = c.length - 1; i >= 0; i--) {
        if (c[i].t === op.t && c[i].k === op.k && c[i].m !== 'delete' && !c[i].intento && !(c[i].m === 'insert' && c[i].duda) && (op.t === 'projects' || i === c.length - 1)) {
          Object.assign(c[i].row, op.row); c[i].titulo = op.titulo; if (op.duda) c[i].duda = 1; w.toca('cola'); return;
        }
      }
    }
    c.push(op); w.toca('cola');
  }
  function nombreDe(w, op) { var r = (w.t[op.t] || []).find(function (x) { return clave(op.t, x) === op.k; }) || op.row || {}; return String(r.name || r.nombre || r.full_name || r.descripcion || r.description || r.clave || '').slice(0, 80); }
  function canon(v) {
    if (v === undefined || v === null) return 'null';
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (typeof v === 'object') return '{' + Object.keys(v).filter(function (k) { return v[k] !== undefined; }).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(v[k]); }).join(',') + '}';
    return JSON.stringify(v);
  }

  // Costos de conceptos, precios unitarios y totales: mismas fórmulas que la base
  function r2(n) { n = +n || 0; return Math.round((n + (n < 0 ? -1 : 1) * 1e-9) * 100) / 100; }
  function recalcula(w) {
    var ins = {}, comp = {}, bud = {}, sub = {};
    w.t.cat_insumos.forEach(function (i) { ins[i.id] = i; });
    w.t.cat_concepto_insumos.forEach(function (c) { var i = ins[c.insumo_id]; if (!i) return; var s = comp[c.concepto_id] = comp[c.concepto_id] || { material: 0, mano_obra: 0, equipo: 0 }; s[i.tipo] += c.cantidad * i.costo; });
    w.t.cat_conceptos.forEach(function (c) {
      var s = comp[c.id]; if (s) { c.costo_material = r2(s.material); c.costo_mano_obra = r2(s.mano_obra); c.costo_equipo = r2(s.equipo); }
      c.costo_directo = r2(+c.costo_material + +c.costo_mano_obra + +c.costo_equipo);
    });
    w.t.budgets.forEach(function (b) { bud[b.id] = b; sub[b.id] = 0; });
    w.t.budget_items.forEach(function (i) {
      var b = bud[i.budget_id]; if (!b) return;
      if (i.costo_material != null || i.costo_mano_obra != null || i.costo_equipo != null) i.unit_price = r2(((+i.costo_material || 0) + (+i.costo_mano_obra || 0) + (+i.costo_equipo || 0)) * (1 + b.indirectos_pct / 100) * (1 + b.financiamiento_pct / 100) * (1 + b.utilidad_pct / 100));
      i.amount = r2(i.quantity * i.unit_price); sub[b.id] += i.amount;
    });
    w.t.budgets.forEach(function (b) { b.subtotal = r2(sub[b.id]); b.total = r2(b.subtotal * (1 + b.tax_rate / 100)); });
    ['cat_conceptos', 'budgets', 'budget_items'].forEach(function (t) { w.toca(t); });
  }

  /* ---------- Funciones de la base que se usan sin internet ---------- */
  var hoy = function () { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  var RPC = {
    my_access: { lectura: 1, fn: function () { return carga('acceso', {}); } },
    portal_resumen: {
      lectura: 1, fn: function () {
        return Promise.all([carga('resumen', {}), new Trabajo().lee(['projects', 'obras', 'obra_etapas', 'leads', 'chatbot_leads'])]).then(function (x) {
          var r = x[0] || {}, t = x[1].t, h = hoy(), en7 = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10), n = function (l, f) { return l.filter(f).length; };
          return Object.assign({}, r, {
            proyectos: t.projects.length, proyectos_activos: n(t.projects, function (p) { return p.status !== 'cancelado' && p.stage !== 'entregado'; }),
            proyectos_mes: n(t.projects, function (p) { return String(p.created_at).slice(0, 7) === h.slice(0, 7); }),
            cartera: t.projects.reduce(function (s, p) { return s + (p.status === 'cancelado' ? 0 : +p.budget_total || 0); }, 0),
            obras: n(t.obras, function (o) { return o.status !== 'terminada' && o.status !== 'cancelada'; }), obras_en_curso: n(t.obras, function (o) { return o.status === 'en_curso'; }),
            etapas_hoy: n(t.obra_etapas, function (e) { return e.start_date <= h && e.end_date >= h && e.status !== 'terminada'; }),
            etapas_atrasadas: n(t.obra_etapas, function (e) { return e.end_date < h && e.status !== 'terminada'; }),
            etapas_semana: n(t.obra_etapas, function (e) { return e.start_date >= h && e.start_date <= en7; }),
            prospectos_nuevos: n(t.leads.concat(t.chatbot_leads), function (l) { return l.status === 'nuevo'; })
          });
        });
      }
    },
    presupuesto_agregar_conceptos: {
      fn: function (a, w, duda) {
        var par = {}, b = a.p_budget_id, orden = 0, ya = {}, cant = a.p_cantidad == null ? 1 : a.p_cantidad;
        if (cant < 0) throw new Error('Cantidad inválida');
        w.t.cat_partidas.forEach(function (p) { par[p.id] = p; });
        w.t.budget_items.forEach(function (i) { if (i.budget_id === b) { orden = Math.max(orden, i.sort_order); ya[i.concepto_id] = 1; } });
        var cs = w.t.cat_conceptos.filter(function (c) { return a.p_conceptos.indexOf(c.id) >= 0 && c.activo && !ya[c.id] && par[c.partida_id]; });
        cs.sort(function (x, y) { return par[x.partida_id].orden - par[y.partida_id].orden || (x.clave < y.clave ? -1 : 1); });
        cs.forEach(function (c) { inserta(w, 'budget_items', { budget_id: b, sort_order: ++orden, category: par[c.partida_id].nombre, description: c.descripcion, unit: c.unidad, quantity: cant, unit_price: 0, concepto_id: c.id, clave: c.clave, costo_material: c.costo_material, costo_mano_obra: c.costo_mano_obra, costo_equipo: c.costo_equipo }, false, duda); });
        return cs.length;
      }
    },
    presupuesto_actualizar_precios: {
      fn: function (a, w, duda) {
        var con = {}, n = 0; w.t.cat_conceptos.forEach(function (c) { con[c.id] = c; });
        w.t.budget_items.forEach(function (i) { var c = con[i.concepto_id]; if (i.budget_id !== a.p_budget_id || !c) return; n++; cambia(w, 'budget_items', i, { costo_material: c.costo_material, costo_mano_obra: c.costo_mano_obra, costo_equipo: c.costo_equipo }, duda); });
        return n;
      }
    }
  };

  /* ---------- Subir la cola ---------- */
  function api(tok, met, ruta, cuerpo, prefer) {
    return limite(URL0 + '/rest/v1/' + ruta, { method: met, cache: 'no-store', headers: { apikey: APIKEY, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json', Prefer: prefer || 'return=representation' }, body: cuerpo ? JSON.stringify(cuerpo) : undefined }, 30000).then(function (r) {
      return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { } if (r.ok) return j; var e2 = new Error((j && (j.message || j.error)) || 'Error ' + r.status); e2.st = r.status; e2.code = j && j.code; throw e2; });
    });
  }
  function porPk(pk) { return Object.keys(pk).map(function (k) { return k + '=eq.' + encodeURIComponent(pk[k]); }).join('&'); }
  function gemelo(tok, op) { // ¿ya había llegado este alta?
    if (T[op.t].uuid) return api(tok, 'GET', op.t + '?id=eq.' + op.row.id + '&select=*').then(function (r) { return r[0]; });
    var ks = Object.keys(op.row).filter(function (k) { return ['id', 'notes', 'description', 'descripcion'].indexOf(k) < 0 && !/^(costo_|unit_price)/.test(k); });
    return api(tok, 'GET', op.t + '?select=*&limit=1&' + ks.map(function (k) { return k + '=' + (op.row[k] == null ? 'is.null' : 'eq.' + encodeURIComponent(op.row[k])); }).join('&')).then(function (r) { return r[0]; });
  }
  function envia(tok, op) {
    var row = Object.assign({}, op.row);
    if (op.m === 'delete') return api(tok, 'DELETE', op.t + '?' + porPk(op.pk));
    if (op.m === 'insert') {
      if (T[op.t].pk) return api(tok, 'POST', op.t, row, 'resolution=merge-duplicates,return=representation');
      if (!T[op.t].uuid) delete row.id;
      return (op.duda || op.intento ? gemelo(tok, op) : Promise.resolve(null)).then(function (g) { return g ? [g] : api(tok, 'POST', op.t, row); });
    }
    if (op.t !== 'projects') return api(tok, 'PATCH', op.t + '?' + porPk(op.pk), row).then(function (r) { if (!r || !r.length) { var e = new Error('Ese registro ya no existe en el servidor o no tienes permiso para cambiarlo.'); e.st = 404; throw e; } return r; });
    // Proyectos: si alguien más lo cambió mientras tanto, no se encima; lo de este dispositivo queda como copia
    return api(tok, 'GET', 'projects?id=eq.' + op.pk.id + '&select=*').then(function (r) {
      var s = r[0];
      if (s && Object.keys(row).every(function (k) { return canon(s[k]) === canon(row[k]); })) return [s];
      if (s && (!op.base || Date.parse(s.updated_at) === Date.parse(op.base))) return api(tok, 'PATCH', 'projects?id=eq.' + op.pk.id, row).then(function (x) { if (!x.length) { var e = new Error('No tienes permiso para cambiar este proyecto.'); e.st = 403; throw e; } return x; });
      return new Trabajo().lee(['projects']).then(function (w) {
        var l = w.t.projects.find(function (p) { return p.id === op.pk.id; }); if (!l) return [];
        // El id de la copia sale del cambio: si se corta a la mitad, el reintento no crea otra
        var c = { id: op.id, name: (String(l.name).slice(0, 62) + ' (sin internet)'), client_name: l.client_name, city: l.city, data: Object.assign({}, l.data), stage: l.stage, budget_total: l.budget_total, area_m2: l.area_m2 };
        return api(tok, 'GET', 'projects?id=eq.' + op.id + '&select=id').then(function (y) { return y.length ? y : api(tok, 'POST', 'projects', c); }).then(function (x) { conflictos.push(l.name); return x; });
      });
    });
  }
  var conflictos = [], fallo = false;
  function sincroniza() {
    if (sincronizando) return sincronizando;
    if (solo()) return Promise.resolve();
    conflictos = []; fallo = false;
    sincronizando = candado('rinova-sync', function () {
      var subidos = 0;
      return leeMeta().then(function () { if (!meta || !activo()) return null; return tokenBueno(); }).then(function (tok) {
        if (!tok) return 0;
        avisa();
        function siguiente(reintento) {
          // Marca el intento antes de enviar: si se cierra la app a la mitad, al volver se comprueba si ya había llegado
          return candado('rinova-local', function () { return new Trabajo().lee(['cola']).then(function (w) { var op = w.t.cola[0]; if (!op) return null; if (op.intento) { op = copia(op); return op; } var env = copia(op); op.intento = 1; w.toca('cola'); return w.guarda().then(function () { return env; }); }); }).then(function (op) {
            if (!op) return subidos;
            return envia(tok, op).then(function (res) { return cierra(op, [].concat(res || [])[0], null).then(function () { subidos++; return siguiente(); }); }, function (e) {
              if (esRed(e)) { cayo(); return subidos; }
              if (e.st === 401 && !reintento) return db.auth.refreshSession().then(function (r) { if (r.error || !r.data.session || store.get(SINT)) return subidos; tok = r.data.session.access_token; return siguiente(true); });
              if (e.st === 401) { sinSesion = true; return subidos; }
              if (!e.st || e.st >= 500 || e.st === 429 || e.st === 408) { cayo(); return subidos; }
              fallo = true; return cierra(op, null, e.message).then(function () { return siguiente(); });
            });
          });
        }
        return siguiente();
      });
    }).then(function (n) {
      sincronizando = null;
      if (n || fallo) pideRefresco();
      if (n) {
        avisa(true);
        aviso(conflictos.length ? 'Cambios subidos. «' + conflictos[0] + '» también se cambió en otro equipo: tu versión quedó como «(sin internet)».' : n + (n === 1 ? ' cambio subido' : ' cambios subidos') + ' al servidor.');
      } else avisa();
    }, function (e) { sincronizando = null; console.warn('sincronizar', e); avisa(); });
    return sincronizando;
  }
  // Quita el cambio de la cola; si era un alta, cambia el identificador temporal por el del servidor en todo lo pendiente
  function cierra(op, fila, error) {
    return candado('rinova-local', function () {
      return Promise.all([new Trabajo().lee(['cola', 'falla', op.t].concat(op.m === 'insert' && !error ? ['obra_etapas', 'cat_concepto_insumos', 'budgets', 'budget_items'] : [])), lee('mapa')]).then(function (x) {
        var w = x[0], mapa = x[1] || {};
        w.t.cola = w.t.cola.filter(function (o) { return o.id !== op.id; }); w.toca('cola');
        if (error) { op.error = error; w.t.falla.push(op); w.toca('falla'); return w.guarda(); }
        var listo = Promise.resolve();
        if (op.m === 'insert' && op.row.id < 0 && fila && fila.id != null) {
          mapa[op.row.id] = fila.id; var solo = {}; solo[op.row.id] = fila.id;
          w.t.cola.forEach(function (o) { aplicaMapa(o.row, solo); if (o.pk) { aplicaMapa(o.pk, solo); o.k = clave(o.t, o.pk); } else if (o.row) o.k = clave(o.t, o.row); });
          Object.keys(w.t).forEach(function (n) { if (n === 'cola' || n === 'falla') return; w.t[n].forEach(function (r) { aplicaMapa(r, solo); }); w.toca(n); });
          listo = escribe({ mapa: mapa });
        }
        if (fila) { var l = w.t[op.t].find(function (r) { return clave(op.t, r) === clave(op.t, fila); }); if (l && !w.t.cola.some(function (o) { return o.t === op.t && o.k === clave(op.t, fila); })) { Object.assign(l, fila); w.toca(op.t); } else if (l && fila.updated_at) w.t.cola.forEach(function (o) { if (o.t === op.t && o.k === clave(op.t, fila) && o.m === 'update') o.base = fila.updated_at; }); }
        return listo.then(function () { return w.guarda(); });
      });
    });
  }

  /* ---------- Descargar la copia ---------- */
  function descarga(prog) {
    prog = prog || function () { };
    var tok, rev0, datos = {}, nombres = Object.keys(T), hechos = 0, extra = {};
    return Promise.all([tokenBueno(), leeMeta()]).then(function (x) {
      tok = x[0]; if (!tok || !meta) throw new Error('Entra con internet para descargar tus datos.');
      rev0 = meta.rev || 0;
      return api(tok, 'POST', 'rpc/my_access', {});
    }).then(function (a) {
      extra.acceso = a;
      if (!a || (!a.is_admin && !APP)) return pend ? null : desactiva(true).then(function () { throw new Error('Tu cuenta ya no tiene el nivel Admin (Dirección): se borró la copia de este dispositivo.'); });
      return api(tok, 'POST', 'rpc/portal_resumen', {});
    }).then(function (r) {
      extra.resumen = r;
      return nombres.reduce(function (p, n) { return p.then(function () { return n === 'projects' ? proyectos() : tabla(n); }).then(function (f) { datos[n] = f; hechos++; prog(hechos / nombres.length); }); }, Promise.resolve());
    }).then(function () {
      return candado('rinova-local', function () {
        return lee('meta').then(function (m) {
          if (!m || (m.rev || 0) !== rev0 || m.pend) return false; // hubo cambios mientras se descargaba: manda lo del dispositivo
          var o = {}, ks = Object.keys(datos);
          return Promise.all(ks.map(function (n) { return cifra(datos[n]).then(function (s) { o['t:' + n] = s; }); }).concat(Object.keys(extra).map(function (n) { return cifra(extra[n]).then(function (s) { o[n] = s; }); }))).then(function () {
            m.descargado = ahora(); m.rev = rev0 + 1; m.cuenta = { proyectos: datos.projects.length, obras: datos.obras.length, conceptos: datos.cat_conceptos.length, presupuestos: datos.budgets.length };
            o.meta = m; return escribe(o);
          }).then(function () { return leeMeta(); }).then(function () { avisa(); return true; });
        });
      });
    });
    function tabla(n) {
      var out = [], ord = pkDe(n).join(',');
      return (function mas(de) { return api(tok, 'GET', n + '?select=*&order=' + ord + '&limit=1000&offset=' + de).then(function (r) { out = out.concat(r); return r.length === 1000 ? mas(de + 1000) : out; }); })(0)
        .catch(function (e) { if (!extra.acceso.is_admin && (e.st === 403 || e.code === '42501')) return []; throw e; }); // tabla que este nivel no ve
    }
    // Los proyectos pesan más (planos y bocetos): solo se bajan los que cambiaron
    function proyectos() {
      return Promise.all([(function mas(de, out) { return api(tok, 'GET', 'projects?select=id,updated_at&order=id&limit=1000&offset=' + de).then(function (r) { out = out.concat(r); return r.length === 1000 ? mas(de + 1000, out) : out; }); })(0, []), carga('t:projects', [])]).then(function (x) {
        var mios = {}, faltan = [], out = []; x[1].forEach(function (p) { mios[p.id] = p; });
        x[0].forEach(function (p) { if (mios[p.id] && mios[p.id].updated_at === p.updated_at) out.push(mios[p.id]); else faltan.push(p.id); });
        return (function mas() { if (!faltan.length) return out; return api(tok, 'GET', 'projects?select=*&id=in.(' + faltan.splice(0, 20).join(',') + ')').then(function (r) { out = out.concat(r); return mas(); }); })();
      });
    }
  }
  var tRef = null;
  function pideRefresco() { clearTimeout(tRef); tRef = setTimeout(refresca, 4000); }
  function refresca() { if (!activo() || solo() || !enLinea() || pend || sinSesion || document.hidden) return; return descarga().catch(function (e) { if (esRed(e)) cayo(); else console.warn('copia', e.message); }); }

  /* ---------- Guardar el programa (páginas, planos, 3D) en el dispositivo ---------- */
  function paquete(prog) {
    if (NAT) return Promise.resolve(); // la aplicación instalada ya trae todo adentro
    if (!('serviceWorker' in navigator)) return Promise.reject(new Error('Este navegador no permite trabajar sin internet. Usa Chrome, Edge o Safari, sin ventana privada.'));
    var espera = new Promise(function (_, ko) { setTimeout(function () { ko(new Error('El navegador no terminó de preparar la aplicación. Recarga la página e inténtalo otra vez.')); }, 30000); });
    return Promise.race([navigator.serviceWorker.ready, espera]).then(function (reg) {
      return new Promise(function (ok, ko) {
        var c = new MessageChannel(), t; function vivo() { clearTimeout(t); t = setTimeout(function () { ko(new Error('La descarga de la aplicación se detuvo. Revisa tu internet e inténtalo otra vez.')); }, 60000); }
        c.port1.onmessage = function (e) { vivo(); var d = e.data; if (d.error) { clearTimeout(t); ko(new Error('No se pudo descargar la aplicación: ' + d.error)); } else if (d.listo) { clearTimeout(t); ok(); } else prog && prog(d.n / d.de); };
        vivo(); (reg.waiting || reg.active).postMessage({ t: 'paquete' }, [c.port2]);
      });
    });
  }

  /* ---------- Activar, abrir y desactivar ---------- */
  function activa(pw, prog) {
    prog = prog || function () { }; var ses, creado = false;
    if (!window.crypto || !crypto.subtle || !window.indexedDB) return Promise.reject(new Error('Este navegador no permite guardar datos cifrados.'));
    return Promise.all([db.auth.getSession(), leeMeta()]).then(function (x) {
      ses = x[0].data.session; if (!ses || store.get(SINT)) throw new Error('Necesitas internet para activar la aplicación.');
      if (meta && meta.pend) throw new Error('Hay ' + meta.pend + ' cambios de ' + meta.email + ' sin subir en este dispositivo. Ábrelos y sincronízalos primero.');
      prog('Comprobando tu contraseña', .02);
      return limite(URL0 + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: APIKEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: ses.user.email, password: pw }) }, 15000);
    }).then(function (r) {
      if (r.status === 429) throw new Error('Demasiados intentos. Espera unos minutos.');
      if (!r.ok) throw new Error(r.status >= 500 ? 'El servidor no respondió. Inténtalo otra vez.' : 'Contraseña incorrecta.');
      return r.json();
    }).then(function (j) {
      // Esta sesión solo era para comprobar la contraseña
      red(URL0 + '/auth/v1/logout?scope=local', { method: 'POST', headers: { apikey: APIKEY, Authorization: 'Bearer ' + j.access_token } }).catch(function () { });
      return crea(ses, pw);
    }).then(function () {
      creado = true;
      return descarga(function (p) { prog('Descargando proyectos, obras, catálogo y presupuestos', .05 + p * .45); });
    }).then(function () { return paquete(function (p) { prog('Descargando la aplicación (planos, 3D y recorridos)', .5 + p * .5); }); })
      .then(function () { return navigator.storage && navigator.storage.persist ? navigator.storage.persist().catch(function () { }) : null; })
      .then(function () { prog('Listo', 1); return leeMeta(); }).then(function () { avisa(); return estado(); })
      .catch(function (e) { if (esRed(e)) e = new Error('Se cortó el internet. Inténtalo otra vez.'); if (!creado) throw e; return desactiva(true).then(function () { throw e; }); });
  }
  function crea(ses, pw) {
    var cruda = crypto.getRandomValues(new Uint8Array(32));
    return envuelve(pw, cruda).then(function (l) { return vacia().then(function () { return escribe({ meta: { v: 1, uid: ses.user.id, email: String(ses.user.email).toLowerCase(), llave: l, activado: ahora(), pend: 0, fallas: 0, rev: 0 } }); }); })
      .then(function () { store.set(OFFK, b64(cruda)); return guardaSesion(ses); }).then(leeMeta);
  }

  /* ---------- Aplicación instalada: trabajar sin cuenta y sin internet desde el primer arranque ---------- */
  function sesionDe(s) { return JSON.stringify(Object.assign({}, s, { expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600 })); }
  function empieza(llaveSesion) {
    var ses = { access_token: 'equipo', refresh_token: 'equipo', token_type: 'bearer', user: { id: EQUIPO, aud: 'authenticated', email: '', user_metadata: { full_name: 'Equipo local' }, app_metadata: {} } };
    return leeMeta().then(function () {
      if (meta && !meta.local) throw new Error('Este equipo ya tiene los datos de ' + meta.email + '. Entra con esa cuenta y su contraseña; también funciona sin internet.');
      if (meta) { store.set(OFFK, meta.abierta); return; }
      return red('assets/datos/catalogo-base.json').then(function (r) { if (!r.ok) throw new Error('Falta el catálogo de la aplicación. Vuelve a instalarla.'); return r.json(); }).then(function (cat) {
        var k = b64(crypto.getRandomValues(new Uint8Array(32))), o = {}; store.set(OFFK, k);
        var datos = Object.assign({}, cat, { profiles: [{ id: EQUIPO, full_name: 'Equipo local', email: null, phone: null, company: null, job_title: null, active: true, created_at: ahora(), updated_at: ahora() }] });
        return Promise.all(Object.keys(datos).map(function (n) { return cifra(datos[n]).then(function (s) { o['t:' + n] = s; }); }).concat([
          cifra({ id: EQUIPO, roles: ['admin'], is_admin: true, interno: true, full_name: 'Equipo local', email: '', local: true }).then(function (s) { o.acceso = s; }),
          cifra(ses).then(function (s) { o.ses = s; })
        ])).then(vacia).then(function () { o.meta = { v: 1, local: 1, uid: EQUIPO, email: '', abierta: k, activado: ahora(), pend: 0, fallas: 0, rev: 0 }; return escribe(o); });
      });
    }).then(leeMeta).then(function () { store.set(SOLO, '1'); store.set(SINT, '1'); store.set(llaveSesion, sesionDe(ses)); return navigator.storage && navigator.storage.persist ? navigator.storage.persist().catch(function () { }) : null; });
  }
  // Lo hecho sin cuenta pasa a la cuenta que entra: se cierra con su contraseña y queda en la cola para subirse
  function adopta(ses, pw) {
    store.set(OFFK, meta.abierta);
    return candado('rinova-local', function () {
      return new Trabajo().lee(Object.keys(T).concat(['cola', 'falla'])).then(function (w) {
        var uid = ses.user.id, cruda = crypto.getRandomValues(new Uint8Array(32)), o = {};
        var mio = function (r) { if (r) Object.keys(r).forEach(function (k) { if (r[k] === EQUIPO) r[k] = uid; }); };
        Object.keys(w.t).forEach(function (n) { w.t[n].forEach(function (r) { mio(r); mio(r.row); }); });
        ['cola', 'falla'].forEach(function (n) { w.t[n] = w.t[n].filter(function (x) { return x.t !== 'profiles'; }); });
        return envuelve(pw, cruda).then(function (l) {
          store.set(OFFK, b64(cruda));
          return Promise.all(Object.keys(w.t).map(function (n) { return cifra(w.t[n]).then(function (s) { o[n === 'cola' || n === 'falla' ? n : 't:' + n] = s; }); })).then(function () {
            o.meta = { v: 1, uid: uid, email: String(ses.user.email).toLowerCase(), llave: l, activado: ahora(), pend: w.t.cola.length, fallas: w.t.falla.length, rev: (meta.rev || 0) + 1 };
            o.acceso = o.resumen = undefined; return escribe(o);
          });
        });
      });
    }).then(leeMeta).then(function () { return guardaSesion(ses); });
  }
  // Justo después de entrar con internet. Devuelve la nota que hay que mostrar, si la hay
  function alEntrar(correo, pw, prog) {
    prog = prog || function () { }; store.del(SINT); store.del(SOLO); store.del(CAIDA); sinSesion = false;
    if (!APP) return abreCon(correo, pw);
    return Promise.all([db.auth.getSession(), leeMeta()]).then(function (x) {
      var ses = x[0].data.session, nueva; if (!ses) return;
      if (meta && meta.local) nueva = adopta(ses, pw).then(function () { return pend ? (prog('Subiendo lo que hiciste en este equipo', .1), sincroniza()) : null; });
      else if (meta && meta.email === correo) nueva = abreCon(correo, pw).then(function (ok) { return ok || (pend ? 'Este equipo tiene ' + pend + ' cambios sin subir guardados con tu contraseña anterior. Ábrelos en Dirección › Aplicación fuera de línea.' : crea(ses, pw)); });
      else if (meta && pend) { store.del(OFFK); return 'Este equipo tiene ' + pend + ' cambios sin subir de ' + meta.email + '. Hasta que esa cuenta entre y los suba, aquí solo puedes trabajar con internet.'; }
      else nueva = crea(ses, pw);
      return nueva.then(function (nota) {
        if (typeof nota === 'string') return nota;
        if (!activo() || pend || meta.descargado) return;
        return descarga(function (p) { prog('Descargando tus proyectos, obras y catálogo', .15 + p * .8); }).then(function () { });
      });
    }).catch(function (e) { console.warn('copia', e); if (!esRed(e)) return 'Entraste, pero no se pudo preparar el trabajo sin internet: ' + e.message; }); // si se cortó la red, la copia se completa sola después
  }
  function vacia() { return abre().then(function (d) { return new Promise(function (ok, ko) { var tx = d.transaction('caja', 'readwrite'); tx.objectStore('caja').clear(); tx.oncomplete = ok; tx.onerror = function () { ko(tx.error); }; }); }); }
  function desactiva(forzar) {
    return leeMeta().then(function () {
      if (!forzar && pend) throw new Error('Hay ' + pend + ' cambios sin subir.');
      return vacia();
    }).then(function () { store.del(OFFK); store.del(CAIDA); llave = null; meta = null; pend = 0; return window.caches ? caches.delete(MARCA) : null; }).then(function () { avisa(); });
  }
  function llaveCon(pw) { return deClave(pw, meta.llave.sal, meta.llave.iter).then(function (k) { return abreSello(k, meta.llave.w); }).then(function (b) { return b64(b); }, function () { return null; }); }
  // Con internet, justo después de entrar: abre la copia con la misma contraseña
  function abreCon(correo, pw) {
    return leeMeta().then(function () { return meta && meta.email === correo ? llaveCon(pw) : null; }).then(function (k) { if (!k) return false; store.set(OFFK, k); store.del(CAIDA); return db.auth.getSession().then(function (r) { return r.data.session && !store.get(SINT) ? guardaSesion(r.data.session) : null; }).then(function () { avisa(); return true; }); }).catch(function () { return false; });
  }
  // Sin internet: entra con el mismo correo y contraseña
  function entra(correo, pw, llaveSesion) {
    return leeMeta().then(function () {
      if (APP && (!meta || meta.local)) throw new Error('Tu cuenta se comprueba con internet la primera vez en este equipo. Mientras tanto usa «Trabajar sin internet» y al entrar se sube todo.');
      if (!meta) throw new Error('No hay internet y este dispositivo no tiene activada la aplicación fuera de línea.');
      if (meta.email !== correo) throw new Error('Sin internet solo puede entrar ' + meta.email + ' en este dispositivo.');
      return llaveCon(pw);
    }).then(function (k) {
      if (!k) throw new Error('Correo o contraseña incorrectos.');
      store.set(OFFK, k); return carga('ses', null);
    }).then(function (s) {
      if (!s) { store.del(OFFK); throw new Error('La copia de este dispositivo está incompleta. Entra con internet.'); }
      store.set(SINT, '1'); store.set(CAIDA, String(Date.now() + REVISA));
      store.set(llaveSesion, sesionDe(s));
    });
  }
  // Tras cambiar la contraseña por correo: la copia aún abre con la anterior; se vuelve a cerrar con la actual
  function recupera(anterior, actual) {
    return leeMeta().then(function () { return llaveCon(anterior); }).then(function (k) {
      if (!k) throw new Error('Esa no es la contraseña con la que se activó.');
      store.set(OFFK, k); return (actual ? cambioClave(JSON.stringify({ password: actual })) : Promise.resolve());
    }).then(function () { return db.auth.getSession(); }).then(function (r) { return r.data.session ? guardaSesion(r.data.session) : null; }).then(function () { avisa(); return revisa(); });
  }
  function cambioClave(cuerpo) {
    var pw = null; try { pw = JSON.parse(cuerpo).password; } catch (e) { }
    if (!pw || !activo()) return Promise.resolve();
    return envuelve(pw, deB64(store.get(OFFK))).then(function (l) { return candado('rinova-local', function () { return lee('meta').then(function (m) { if (!m) return; m.llave = l; return escribe({ meta: m }); }); }); }).then(leeMeta);
  }
  function guardaSesion(s) { return cifra({ access_token: s.access_token, refresh_token: s.refresh_token, token_type: 'bearer', user: s.user }).then(function (x) { return escribe({ ses: x }); }); }

  /* ---------- Estado y aviso en pantalla ---------- */
  function estado() {
    return { activado: !!meta, abierto: activo(), enLinea: activo() ? enLinea() : navigator.onLine !== false, pendientes: pend, fallas: meta ? meta.fallas || 0 : 0, sincronizando: !!sincronizando, sinSesion: sinSesion, descargado: meta && meta.descargado, cuenta: meta && meta.cuenta, correo: meta && meta.email, uid: meta && meta.uid, app: APP, version: NAT, equipo: !!(meta && meta.local), solo: solo() };
  }
  var pill = null;
  function pinta() {
    if (!document.body) return;
    var e = estado(), txt = '', acc = '';
    if (e.abierto && e.activado) {
      var c = e.pendientes ? e.pendientes + (e.pendientes === 1 ? ' cambio' : ' cambios') + ' por subir' : '';
      if (e.solo) { if (navigator.onLine !== false && c) { txt = c + ' · Entra con tu cuenta'; acc = 'entrar'; } }
      else if (e.fallas && !e.pendientes && e.enLinea && !e.sinSesion) { txt = e.fallas + (e.fallas === 1 ? ' cambio no se pudo subir' : ' cambios no se pudieron subir'); acc = 'fallas'; }
      else if (e.sinSesion) { txt = 'Vuelve a entrar para ' + (c ? 'subir ' + e.pendientes + (e.pendientes === 1 ? ' cambio' : ' cambios') : 'sincronizar'); acc = 'entrar'; }
      else if (!e.enLinea) txt = 'Sin internet' + (c ? ' · ' + c : ' · trabajando en este dispositivo');
      else if (e.pendientes) { txt = e.sincronizando ? 'Subiendo ' + c.replace(' por subir', '') + '…' : c; acc = e.sincronizando ? '' : 'subir'; }
    }
    if (!txt) { if (pill) pill.hidden = true; return; }
    if (!pill) {
      pill = document.createElement('button'); pill.type = 'button'; pill.id = 'rvLocal'; pill.className = 'no-print';
      // En celular va arriba: abajo están los botones de chat y las herramientas
      var st = document.createElement('style'); st.textContent = '#rvLocal{bottom:calc(14px + env(safe-area-inset-bottom))}@media(max-width:960px){#rvLocal{bottom:auto;top:calc(74px + env(safe-area-inset-top));white-space:nowrap}}'; document.head.appendChild(st); pill.setAttribute('aria-live', 'polite');
      pill.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);z-index:90;display:flex;gap:8px;align-items:center;max-width:calc(100vw - 32px);padding:9px 16px;border-radius:99px;border:1px solid #2a3446;background:#0B0F17;color:#fff;font:600 13px/1.3 Inter,system-ui,sans-serif;box-shadow:0 14px 34px -14px rgba(0,0,0,.6);cursor:pointer';
      pill.addEventListener('click', function () { if (pill.dataset.acc === 'fallas') return verFallas(); if (sinSesion || solo()) location.href = window.RinovaSesion.loginUrl() + (solo() ? '&cuenta=1' : ''); else { store.del(CAIDA); revisa(); } });
      document.body.appendChild(pill);
    }
    pill.style.setProperty('display', 'flex'); pill.hidden = false; pill.dataset.acc = acc;
    pill.innerHTML = '<i style="width:9px;height:9px;flex:none;border-radius:50%;background:' + (e.enLinea && !e.sinSesion ? '#D4AF37' : '#E58A2B') + '"></i><span></span>'; pill.lastChild.textContent = txt;
    pill.title = acc === 'entrar' ? 'Iniciar sesión' : 'Revisar la conexión y sincronizar';
  }
  // Lo que el servidor no aceptó, a la vista de cualquier nivel (no todos entran a Dirección)
  function verFallas() {
    new Trabajo().lee(['falla']).then(function (w) {
      var d = document.createElement('dialog'), l = document.createElement('div'), x = document.createElement('button');
      d.setAttribute('aria-label', 'Cambios que no se pudieron subir'); d.style.cssText = 'border:0;border-radius:16px;padding:22px;width:min(560px,calc(100vw - 32px));max-height:80vh;overflow:auto;font:400 15px/1.5 Inter,system-ui,sans-serif;color:#0B0F17';
      l.innerHTML = '<h3 style="margin:0 0 10px;font-size:19px">Cambios que no se pudieron subir</h3>';
      w.t.falla.forEach(function (o) {
        var f = document.createElement('div'), t = document.createElement('p'); f.style.cssText = 'padding:12px 0;border-top:1px solid #dfe3ea'; t.style.margin = '0 0 8px';
        t.textContent = (NOMBRE[o.t] || o.t) + (o.titulo ? ' «' + o.titulo + '»' : '') + ': ' + o.error; f.appendChild(t);
        [['Reintentar', true], ['Descartar', false]].forEach(function (a) {
          var b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-sm ' + (a[1] ? 'btn-ghost' : 'btn-text'); b.textContent = a[0];
          b.onclick = function () { if (!a[1] && !confirm('¿Descartar este cambio? No se subirá al servidor.')) return; f.remove(); window.RinovaLocal.resuelve(o.id, a[1]); if (l.children.length < 2) d.close(); }; f.appendChild(b);
        }); l.appendChild(f);
      });
      x.type = 'button'; x.className = 'btn btn-ink btn-sm'; x.textContent = 'Cerrar'; x.onclick = function () { d.close(); }; d.appendChild(l); d.appendChild(x);
      d.onclose = function () { d.remove(); }; document.body.appendChild(d); d.showModal();
    });
  }
  function aviso(m) {
    var t = document.createElement('div'); t.setAttribute('role', 'status'); t.textContent = m;
    t.style.cssText = 'position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:95;max-width:min(520px,calc(100vw - 32px));padding:12px 18px;border-radius:12px;background:#0B0F17;color:#fff;border:1px solid #D4AF37;font:500 14px/1.4 Inter,system-ui,sans-serif';
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, conflictos.length ? 9000 : 4500);
  }

  window.RinovaLocal = {
    fetch: fetchLocal, OFFK: OFFK,
    // sesion.js entrega el cliente y su almacén de sesión
    inicia: function (o) {
      db = o.db; URL0 = o.url; APIKEY = o.key; store = o.store;
      db.auth.onAuthStateChange(function (ev, s) { if ((ev === 'SIGNED_IN' || ev === 'TOKEN_REFRESHED') && s && activo() && !store.get(SINT)) setTimeout(function () { leeMeta().then(function () { if (meta && meta.uid === s.user.id) return guardaSesion(s); }).catch(function () { }); }, 0); });
      window.addEventListener('online', function () { store.del(CAIDA); revisa(); });
      window.addEventListener('offline', function () { if (activo()) avisa(); });
      setInterval(function () { if (activo() && (pend || !enLinea() || store.get(SINT) || caidaHasta())) revisa(); }, REVISA);
      setInterval(refresca, REFRESCO);
      // iPhone y iPad: la app de inicio guarda el programa completo la primera vez que se abre, sin pedir nada
      if (IOSAPP && window.caches) caches.has(MARCA).then(function (si) { return si || paquete().then(function () { aviso('Lista: ya puedes usarla sin internet en este dispositivo.'); }); }).catch(function (e) { console.warn('paquete', e.message); });
      leeMeta().then(function () { pinta(); evento('estado'); if (activo() && meta) setTimeout(function () { if (pend || store.get(SINT) || caidaHasta()) revisa(); else if (!meta.descargado || Date.now() - Date.parse(meta.descargado) > 60000) refresca(); }, 2500); });
    },
    activa: activa, desactiva: desactiva, entra: entra, alEntrar: alEntrar, empieza: empieza, recupera: recupera,
    estado: estado, listo: function () { return leeMeta().then(estado); },
    sincroniza: function () { store.del(CAIDA); return revisa().then(estado); },
    actualiza: function (prog) { return descarga(function (p) { prog && prog('Descargando tus datos', p * .5); }).then(function () { return paquete(function (p) { prog && prog('Descargando la aplicación', .5 + p * .5); }); }).then(estado); },
    pendientes: function () { return new Trabajo().lee(['cola', 'falla']).then(function (w) { var f = function (o) { return { id: o.id, que: NOMBRE[o.t] || o.t, accion: { insert: 'Nuevo', update: 'Cambio', delete: 'Eliminar' }[o.m], titulo: o.titulo, ts: o.ts, error: o.error }; }; return { cola: w.t.cola.map(f), fallas: w.t.falla.map(f) }; }); },
    // Cambios que el servidor rechazó: volver a intentar o descartar
    resuelve: function (id, reintentar) {
      return candado('rinova-local', function () { return new Trabajo().lee(['cola', 'falla']).then(function (w) { var o = w.t.falla.find(function (x) { return x.id === id; }); w.t.falla = w.t.falla.filter(function (x) { return x.id !== id; }); w.toca('falla'); if (o && reintentar) { delete o.error; w.t.cola.push(o); w.toca('cola'); } return w.guarda(); }); }).then(function () { return reintentar ? revisa() : refresca(); });
    }
  };
})();
