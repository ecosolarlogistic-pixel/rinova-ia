/* RINOVAIA — sesión con Supabase Auth.
   Expone window.rinovaDB (cliente supabase-js) y window.RinovaSesion.
   En el navegador solo va la URL y la llave publicable; la seguridad vive en RLS. */
(function () {
  'use strict';
  var SB_URL = 'https://evjoqaphylggvojthezj.supabase.co';
  var SB_KEY = 'sb_publishable_ll_SpxeCPe8VEFVVX1KpMg_s6DfoWkX';
  if (!window.supabase || !window.supabase.createClient) { console.error('Falta supabase-js'); return; }

  /* La sesión vive solo mientras el portal esté abierto.
     - Se guarda en sessionStorage (no en localStorage): al cerrar la pestaña, la ventana o la app instalada se borra
       y al volver a abrir el portal pide iniciar sesión.
     - Las pestañas abiertas del portal se pasan la sesión entre sí (BroadcastChannel): abrir otra pestaña no pide
       entrar de nuevo, y cerrar sesión en una la cierra en todas. Cuando se cierra la última, se acaba la sesión.
     - Un pulso cada 30 s marca que el portal sigue abierto. Si el navegador restaura la pestaña tiempo después
       (por ejemplo «Continuar donde lo dejaste»), la sesión vieja no se reutiliza. */
  var KEY = 'rinova.auth', BEAT = 'rinova.vivo', MAX_GAP = 10 * 60 * 1000;
  var ss = null; try { ss = window.sessionStorage; ss.setItem('rinova.t', '1'); ss.removeItem('rinova.t'); } catch (e) { ss = null; }
  var mem = {};
  function sGet(k) { try { return ss ? ss.getItem(k) : (k in mem ? mem[k] : null); } catch (e) { return null; } }
  function sSet(k, v) { try { if (ss) ss.setItem(k, v); else mem[k] = v; } catch (e) { mem[k] = v; } }
  function sDel(k) { try { if (ss) ss.removeItem(k); } catch (e) { } delete mem[k]; }
  // Sesiones anteriores guardadas de forma permanente: ya no se usan
  try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf(KEY) === 0) localStorage.removeItem(k); }); } catch (e) { }
  // Pestaña restaurada mucho después de cerrarse: no se reutiliza su sesión
  var last = +sGet(BEAT) || 0;
  if (last && Date.now() - last > MAX_GAP) Object.keys(ss || mem).forEach(function (k) { if (k.indexOf(KEY) === 0) sDel(k); });
  function beat() { sSet(BEAT, String(Date.now())); }
  beat(); setInterval(beat, 30000);
  window.addEventListener('pagehide', beat);

  var bc = null; try { bc = new BroadcastChannel('rinova.auth'); } catch (e) { }
  var asked = false, protegida = false, db;
  if (bc) bc.onmessage = function (e) {
    var m = e.data || {};
    if (m.t === 'ask') { var v = sGet(KEY); if (v) { ['.off', '.sint', '.solo'].forEach(function (x) { var y = sGet(KEY + x); if (y) bc.postMessage({ t: 'set', k: KEY + x, v: y }); }); bc.postMessage({ t: 'have', k: KEY, v: v }); } }
    // La copia fuera de línea abierta también se comparte entre pestañas del portal
    else if ((m.t === 'have' || m.t === 'set') && typeof m.k === 'string' && m.k.indexOf(KEY) === 0 && typeof m.v === 'string') { sSet(m.k, m.v); if (m.t === 'have' && waiting) waiting(); }
    else if (m.t === 'del' && typeof m.k === 'string' && m.k.indexOf(KEY) === 0) {
      var had = !!sGet(m.k); sDel(m.k);
      // Cerraron sesión en otra pestaña: esta página protegida también sale
      if (m.k === KEY && had && protegida) location.replace(loginUrl());
    }
  };
  var waiting = null;
  // Pestaña nueva sin sesión propia: pregunta a las demás pestañas abiertas del portal
  function askPeers() {
    if (asked || !bc) return Promise.resolve();
    asked = true;
    return new Promise(function (res) {
      var t = setTimeout(done, 300);
      function done() { clearTimeout(t); waiting = null; res(); }
      waiting = done;
      bc.postMessage({ t: 'ask' });
    });
  }
  var storage = {
    getItem: function (k) {
      var v = sGet(k);
      if (v !== null || k !== KEY) return v;
      return askPeers().then(function () { return sGet(k); });
    },
    setItem: function (k, v) { sSet(k, v); if (bc) bc.postMessage({ t: 'set', k: k, v: v }); },
    removeItem: function (k) { sDel(k); if (bc) bc.postMessage({ t: 'del', k: k }); }
  };

  db = window.rinovaDB = window.supabase.createClient(SB_URL, SB_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: KEY, storage: storage },
    // Aplicación fuera de línea (local.js): sin activarla, es el fetch normal del navegador
    global: window.RinovaLocal ? { fetch: window.RinovaLocal.fetch } : {}
  });
  if (window.RinovaLocal) window.RinovaLocal.inicia({ db: db, url: SB_URL, key: SB_KEY, store: { get: sGet, set: storage.setItem, del: storage.removeItem } });

  var ROLES = {
    admin: 'Admin (Dirección)', administracion: 'Administración', arquitecto: 'Arquitectura', ingeniero: 'Ingeniería',
    supervisor: 'Supervisor de obra', ventas: 'Ventas', distribuidor: 'Distribuidor', cliente: 'Cliente'
  };
  var ORDER = ['admin', 'administracion', 'arquitecto', 'ingeniero', 'supervisor', 'ventas', 'distribuidor', 'cliente'];
  function mainRole(roles) { roles = roles || []; for (var i = 0; i < ORDER.length; i++) if (roles.indexOf(ORDER[i]) >= 0) return ORDER[i]; return 'cliente'; }

  var cache = null;
  function access(force) {
    if (cache && !force) return cache;
    cache = db.auth.getSession().then(function (r) {
      var s = r.data && r.data.session;
      if (!s) return null;
      return db.rpc('my_access').then(function (a) {
        var acc = a.data || {};
        if (a.error) { console.warn('my_access', a.error.message); acc = { roles: ['cliente'], interno: false, is_admin: false }; }
        if (!acc.full_name) acc.full_name = (s.user.user_metadata && s.user.user_metadata.full_name) || '';
        if (!acc.email) acc.email = s.user.email;
        acc.role = mainRole(acc.roles); acc.roleLabel = acc.local ? 'Trabajo en este equipo' : ROLES[acc.role];
        return { user: s.user, session: s, access: acc };
      });
    });
    return cache;
  }
  db.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT' || ev === 'SIGNED_IN' || ev === 'USER_UPDATED') cache = null; });

  function loginUrl(next) { return 'acceso.html?next=' + encodeURIComponent(next || (location.pathname.split('/').pop() || 'interno.html') + location.search + location.hash); }

  window.RinovaSesion = {
    db: db, roles: ROLES, mainRole: mainRole,
    current: function () { return access(false); },
    refresh: function () { return access(true); },
    // Si no hay sesión, manda a acceso.html y regresa aquí al entrar
    require: function (o) {
      protegida = true;
      return access(false).then(function (s) {
        if (!s) { location.replace(loginUrl(o && o.next)); return new Promise(function () {}); }
        return s;
      });
    },
    loginUrl: loginUrl,
    signOut: function () {
      protegida = false;
      try { sessionStorage.removeItem('rinova.chatInterno'); } catch (e) { }
      var salir = function () { [KEY, KEY + '.off', KEY + '.sint', KEY + '.solo'].forEach(storage.removeItem); sDel('rinova.caida'); location.href = window.RinovaLocal && RinovaLocal.estado().app ? 'acceso.html' : 'index.html'; };
      return db.auth.signOut().then(salir, salir);
    },
    // Hay sesión guardada en esta pestaña (sin consultar al servidor)
    KEY: KEY,
    hasLocal: function () { return !!sGet(KEY); }
  };
})();
