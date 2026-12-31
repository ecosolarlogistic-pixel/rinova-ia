/* RINOVAIA — puente de la aplicación instalada (Windows, Mac y Android). Solo va dentro de los instaladores: prepara.js lo
   agrega al inicio de cada página. Da a la página lo que el navegador hacía: guardar PDF, guardar archivos y avisar de versiones nuevas. */
(function () {
  'use strict';
  var N = window.RinovaNativo, A = window.RinovaAndroid, sig = 0, espera = {};
  window.__rinovaListo = function (id, ok) { if (espera[id]) { espera[id](ok); delete espera[id]; } };
  function android(fn) { return new Promise(function (r) { var id = ++sig; espera[id] = r; fn(id); }); }
  if (N || A) window.print = function () { return N ? N.imprime(document.title) : android(function (id) { A.imprime(id, document.title, /app\.html/.test(location.pathname)); }); };

  // Android: WebView no guarda los archivos que crea la página (blob:), se le pasan al sistema para dejarlos en Descargas
  if (A) {
    var blobs = {}, crea = URL.createObjectURL.bind(URL), quita = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = function (b) { var u = crea(b); if (b instanceof Blob) blobs[u] = b; return u; };
    URL.revokeObjectURL = function (u) { quita(u); setTimeout(function () { delete blobs[u]; }, 60000); };
    var guarda = function (a) {
      var u = a.href; if (!a.hasAttribute('download') || !/^(blob|data):/.test(u)) return false;
      var b = blobs[u] ? Promise.resolve(blobs[u]) : fetch(u).then(function (r) { return r.blob(); });
      b.then(function (b) {
        var id = A.abre(a.download || 'archivo', b.type || 'application/octet-stream'), T = 393216; // múltiplo de 3: cada parte es base64 completo
        return (function parte(i) {
          if (i >= b.size) return A.cierra(id);
          return b.slice(i, i + T).arrayBuffer().then(function (x) { var v = new Uint8Array(x), s = ''; for (var k = 0; k < v.length; k += 8192) s += String.fromCharCode.apply(null, v.subarray(k, k + 8192)); A.parte(id, btoa(s)); return parte(i + T); });
        })(0);
      }).catch(function (e) { A.aviso('No se pudo guardar el archivo: ' + e.message); });
      return true;
    };
    var clic = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { if (!guarda(this)) clic.call(this); };
    // Con el teclado abierto, tocar un botón movía la pantalla antes del clic y había que tocar dos veces:
    // el campo conserva el foco hasta que el clic ya llegó al botón
    var campo = function (e) { var f = document.activeElement, b = e.target.closest && e.target.closest('button,a,summary,[role=button],[role=tab]'); return b && f && /^(INPUT|TEXTAREA)$/.test(f.tagName) && !b.contains(f) ? f : null; };
    document.addEventListener('mousedown', function (e) { if (campo(e)) e.preventDefault(); }, true);
    document.addEventListener('click', function (e) { var f = campo(e); if (f) f.blur(); }, true);
    document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[download]'); if (a && guarda(a)) e.preventDefault(); }, true);
  }

  // Versión nueva: descargas.json no viene en la aplicación, siempre se lee del sitio (sin internet no pasa nada)
  function nueva(a, b) { a = a.split('.'); b = b.split('.'); for (var i = 0; i < 3; i++) if (+a[i] !== +b[i]) return +a[i] > +b[i]; return false; }
  window.addEventListener('load', function () {
    var m = /RinovaiaApp\/([\d.]+) \((\w+)\)/.exec(navigator.userAgent), HOY = 'rinova.version.aviso', d = new Date().toDateString();
    if (!m) return;
    try { if (localStorage.getItem(HOY) === d) return; } catch (e) { }
    fetch('assets/datos/descargas.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (x) {
      if (!x || !x[m[2]] || !nueva(x.version, m[1])) return;
      try { localStorage.setItem(HOY, d); } catch (e) { }
      var c = document.createElement('div'); c.setAttribute('role', 'status'); c.className = 'no-print';
      c.style.cssText = 'position:fixed;right:16px;top:calc(16px + env(safe-area-inset-top));z-index:96;max-width:min(360px,calc(100vw - 32px));padding:16px;border-radius:14px;background:#0B0F17;color:#fff;border:1px solid #D4AF37;font:500 14px/1.45 Inter,system-ui,sans-serif';
      c.innerHTML = '<p style="margin:0 0 12px">Hay una versión nueva de RINOVAIA. Se instala encima de esta y conserva tu trabajo.</p><a class="btn btn-gold btn-sm" target="_blank" rel="noopener">Descargar</a> <button type="button" class="btn btn-sm" style="background:none;color:#fff">Después</button>';
      c.querySelector('a').href = x[m[2]].url; c.querySelector('button').onclick = function () { c.remove(); }; document.body.appendChild(c);
    }).catch(function () { });
  });
})();
