/* RINOVAIA — Visor de planos a pantalla completa.
   RinovaVisorPlano.open({ title, sub, file, wa, pages: [{ name, svg }] }) abre un visor encima de todo
   (también encima de las ventanas modales) con:
   · «Regresar» (o el botón atrás del navegador / celular) para volver a la ventana anterior.
   · Pantalla completa real (Fullscreen API) donde exista.
   · Zoom con botones, rueda, doble clic o pellizco, y arrastre para moverse por el plano.
   · «Descargar PDF»: genera el PDF en el navegador (una lámina por página, sin servidor).
   · «WhatsApp»: en celular comparte el PDF directo (Web Share); en escritorio descarga el PDF y abre
     WhatsApp con el mensaje listo para adjuntarlo. */
(function () {
  'use strict';
  var dlg, stage, can, tabs, pct, fsBtn, cfg = null, cur = 0, st = { s: 1, x: 0, y: 0 }, nat = { w: 1100, h: 780 }, hist = false, busy = false;
  function $(s, c) { return (c || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function toast(t) { if (window.RinovaEstudio && window.RinovaEstudio.toast) window.RinovaEstudio.toast(t); }
  function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  var root = document.documentElement, canFs = !!(root.requestFullscreen || root.webkitRequestFullscreen);

  var I = {
    back: '<path d="M15 5l-7 7 7 7M8 12h12"/>',
    minus: '<path d="M5 12h14"/>', plus: '<path d="M12 5v14M5 12h14"/>',
    fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><rect x="8" y="8" width="8" height="8" rx="1"/>',
    full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', exit: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
    pdf: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    wa: '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-2-2l.8-1-1-2z"/>'
  };
  function ico(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + I[k] + '</svg>'; }

  var CSS = '' +
    '.vp-dlg{position:fixed;inset:0;width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;border-radius:0;background:#0B0F17;color:#fff;font-family:var(--sans,system-ui)}' +
    '.vp-dlg::backdrop{background:#0B0F17}' +
    '.vp-in{display:flex;flex-direction:column;height:100%}' +
    '.vp-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 12px;background:#111722;border-bottom:1px solid #263045}' +
    '.vp-bar button,.vp-bar a{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 12px;border-radius:10px;border:1px solid #263045;background:#182031;color:#fff;font:600 14px/1 var(--sans,system-ui);cursor:pointer;text-decoration:none;white-space:nowrap}' +
    '.vp-bar button:hover{border-color:#D4AF37}.vp-bar button:disabled{opacity:.55;cursor:progress}' +
    '.vp-bar svg{width:18px;height:18px;flex:none}' +
    '.vp-ttl{min-width:0;flex:1 1 180px;line-height:1.2}.vp-ttl b{display:block;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.vp-ttl small{color:#A9B1C1;font-size:12px}' +
    '.vp-tabs{display:flex;gap:4px;flex-wrap:wrap}.vp-tabs button[aria-pressed="true"]{background:#D4AF37;border-color:#D4AF37;color:#0B0F17}' +
    '.vp-zoom{display:flex;align-items:center;gap:4px}.vp-zoom button{padding:0 10px}.vp-pct{min-width:52px;text-align:center;font:600 13px var(--sans,system-ui);color:#C0C6D4}' +
    '.vp-bar .vp-pdf{background:#D4AF37;border-color:#D4AF37;color:#0B0F17}.vp-bar .vp-wa{background:#1FA855;border-color:#1FA855}' +
    '.vp-hint.off{opacity:0}.vp-stage{position:relative;flex:1;overflow:hidden;touch-action:none;cursor:grab;background:#2A3142}.vp-stage.drag{cursor:grabbing}' +
    '.vp-can{position:absolute;left:0;top:0;transform-origin:0 0;box-shadow:0 20px 60px rgba(0,0,0,.45);background:#fff}.vp-can svg{display:block;width:100%;height:100%}' +
    '.vp-hint{transition:opacity .4s;position:absolute;left:50%;bottom:12px;transform:translateX(-50%);background:rgba(11,15,23,.78);color:#fff;font-size:12.5px;padding:7px 14px;border-radius:99px;pointer-events:none;white-space:nowrap}' +
    '@media(max-width:760px){.vp-bar{gap:6px;padding:8px;padding-top:max(8px,env(safe-area-inset-top))}.vp-bar button,.vp-bar a{min-height:36px;padding:0 8px;font-size:13px}.vp-lbl,.vp-pct{display:none}' +
    '.vp-ttl{flex:1 1 0}.vp-ttl b{font-size:14px}.vp-tabs{flex:1 1 100%}.vp-tabs button{flex:1;justify-content:center;font-size:12.5px}.vp-zoom{flex:1}' +
    '.vp-hint{white-space:normal;width:88%;text-align:center;font-size:12px}}';

  function build() {
    var stl = document.createElement('style'); stl.textContent = CSS; document.head.appendChild(stl);
    dlg = document.createElement('dialog'); dlg.className = 'vp-dlg'; dlg.setAttribute('aria-label', 'Visor de planos');
    dlg.innerHTML = '<div class="vp-in"><div class="vp-bar">' +
      '<button type="button" data-vp="back" aria-label="Regresar a la página anterior">' + ico('back') + '<span>Regresar</span></button>' +
      '<div class="vp-ttl"><b id="vpTtl"></b><small id="vpSub"></small></div>' +
      '<div class="vp-tabs" role="group" aria-label="Plano"></div>' +
      '<div class="vp-zoom"><button type="button" data-vp="out" aria-label="Alejar">' + ico('minus') + '</button><span class="vp-pct" aria-live="polite">100%</span><button type="button" data-vp="in" aria-label="Acercar">' + ico('plus') + '</button><button type="button" data-vp="fit" aria-label="Ajustar a la pantalla">' + ico('fit') + '<span class="vp-lbl">Ajustar</span></button></div>' +
      '<button type="button" data-vp="fs" aria-label="Pantalla completa">' + ico('full') + '<span class="vp-lbl">Pantalla completa</span></button>' +
      '<button type="button" data-vp="pdf" class="vp-pdf">' + ico('pdf') + '<span>PDF</span></button>' +
      '<button type="button" data-vp="wa" class="vp-wa">' + ico('wa') + '<span>WhatsApp</span></button>' +
      '</div><div class="vp-stage"><div class="vp-can"></div><p class="vp-hint">Rueda o pellizca para hacer zoom · arrastra para moverte · doble clic acerca</p></div></div>';
    document.body.appendChild(dlg);
    stage = $('.vp-stage', dlg); can = $('.vp-can', dlg); tabs = $('.vp-tabs', dlg); pct = $('.vp-pct', dlg); fsBtn = $('[data-vp="fs"]', dlg);
    if (!canFs) fsBtn.hidden = true;
    dlg.addEventListener('click', function (e) {
      var b = e.target.closest('[data-vp]'); if (b) act(b.dataset.vp, b);
      var t = e.target.closest('[data-pg]'); if (t) show(+t.dataset.pg);
    });
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); if (fsEl()) return; close(); });
    document.addEventListener('fullscreenchange', fsUi); document.addEventListener('webkitfullscreenchange', fsUi);
    window.addEventListener('popstate', function () { if (dlg.open && hist) { hist = false; shut(); } });
    window.addEventListener('resize', function () { if (dlg.open) setTimeout(fit, 120); });
    gestures();
  }

  /* ---------- Zoom y arrastre ---------- */
  function paint() { can.style.width = nat.w + 'px'; can.style.height = nat.h + 'px'; can.style.transform = 'translate(' + st.x + 'px,' + st.y + 'px) scale(' + st.s + ')'; pct.textContent = Math.round(st.s * 100 / fitS()) + '%'; }
  function fitS() { var r = stage.getBoundingClientRect(); return Math.min((r.width - 24) / nat.w, (r.height - 24) / nat.h) || 1; }
  function fit() { var r = stage.getBoundingClientRect(); st.s = fitS(); st.x = (r.width - nat.w * st.s) / 2; st.y = (r.height - nat.h * st.s) / 2; paint(); }
  function zoomAt(k, cx, cy) {
    var r = stage.getBoundingClientRect(), f = fitS(), s = Math.max(f * 0.5, Math.min(f * 12, st.s * k));
    if (cx == null) { cx = r.width / 2; cy = r.height / 2; }
    st.x = cx - (cx - st.x) * s / st.s; st.y = cy - (cy - st.y) * s / st.s; st.s = s; paint();
  }
  function gestures() {
    var pts = {}, last = null, pinch = null;
    function rel(e) { var r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    stage.addEventListener('pointerdown', function (e) {
      pts[e.pointerId] = rel(e); try { stage.setPointerCapture(e.pointerId); } catch (er) { }
      var ids = Object.keys(pts);
      if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: st.s }; last = null; }
      else { last = rel(e); stage.classList.add('drag'); }
    });
    stage.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) return;
      pts[e.pointerId] = rel(e);
      var ids = Object.keys(pts);
      if (ids.length === 2 && pinch) {
        var a = pts[ids[0]], b = pts[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y);
        zoomAt(pinch.s * d / pinch.d / st.s, (a.x + b.x) / 2, (a.y + b.y) / 2); return;
      }
      if (last) { var p = rel(e); st.x += p.x - last.x; st.y += p.y - last.y; last = p; paint(); }
    });
    function up(e) { delete pts[e.pointerId]; if (Object.keys(pts).length < 2) pinch = null; if (!Object.keys(pts).length) { last = null; stage.classList.remove('drag'); } }
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', function (e) { e.preventDefault(); var p = rel(e); zoomAt(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0018)), p.x, p.y); }, { passive: false });
    stage.addEventListener('dblclick', function (e) { var p = rel(e); zoomAt(2, p.x, p.y); });
    dlg.addEventListener('keydown', function (e) {
      if (e.target.closest('input,select,textarea')) return;
      if (e.key === '+' || e.key === '=') zoomAt(1.25); else if (e.key === '-') zoomAt(0.8); else if (e.key === '0') fit();
    });
  }

  /* ---------- Páginas ---------- */
  function size(svg) {
    var m = /viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(svg);
    return m ? { w: +m[1], h: +m[2] } : { w: 1100, h: 780 };
  }
  function show(i) {
    cur = i; var pg = cfg.pages[i]; nat = size(pg.svg);
    var k = Math.max(1, 1100 / nat.w); nat = { w: nat.w * k, h: nat.h * k };   // planos chicos a tamaño de lámina
    can.innerHTML = pg.svg;
    var s = $('svg', can); if (s) { s.removeAttribute('width'); s.removeAttribute('height'); s.setAttribute('preserveAspectRatio', 'xMidYMid meet'); }
    Array.prototype.forEach.call(tabs.children, function (b, j) { b.setAttribute('aria-pressed', j === i ? 'true' : 'false'); });
    fit();
  }

  /* ---------- Pantalla completa ---------- */
  function fsUi() {
    var on = !!fsEl(); fsBtn.innerHTML = ico(on ? 'exit' : 'full') + '<span class="vp-lbl">' + (on ? 'Salir de pantalla completa' : 'Pantalla completa') + '</span>';
    fsBtn.setAttribute('aria-label', on ? 'Salir de pantalla completa' : 'Pantalla completa');
    if (dlg.open) setTimeout(fit, 150);
  }
  function toggleFs() {
    if (fsEl()) { var x = document.exitFullscreen || document.webkitExitFullscreen; if (x) { var r = x.call(document); if (r && r.catch) r.catch(function () { }); } return; }
    var q = root.requestFullscreen || root.webkitRequestFullscreen; if (!q) return;
    try { var p = q.call(root); if (p && p.catch) p.catch(function () { toast('Tu navegador no permite pantalla completa aquí.'); }); } catch (e) { }
  }

  /* ---------- PDF en el navegador ---------- */
  function raster(svg, W) {
    return new Promise(function (ok, ko) {
      var n = size(svg), H = Math.round(W * n.h / n.w), s = svg;
      if (!/xmlns="http:\/\/www.w3.org\/2000\/svg"/.test(s)) s = s.replace(/<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
      s = s.replace(/<svg([^>]*?)\s(width|height)="[^"]*"/g, '<svg$1').replace(/<svg([^>]*?)\s(width|height)="[^"]*"/g, '<svg$1').replace(/<svg/, '<svg width="' + W + '" height="' + H + '"');
      s = s.replace(/(<image[^>]*?)\shref=/g, '$1 xlink:href=');
      if (!/xmlns:xlink=/.test(s)) s = s.replace(/<svg/, '<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
      var url = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml;charset=utf-8' })), im = new Image();
      im.onload = function () {
        var c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(im, 0, 0, W, H); URL.revokeObjectURL(url);
        try { ok({ jpg: c.toDataURL('image/jpeg', 0.9), w: W, h: H }); }
        catch (e) { if (/<image/.test(svg)) raster(svg.replace(/<image[^>]*\/>/g, ''), W).then(ok, ko); else ko(e); }   // Safari: fondo de foto bloqueado
      };
      im.onerror = function () { URL.revokeObjectURL(url); ko(new Error('svg')); };
      im.src = url;
    });
  }
  function b64(d) { var s = atob(d.split(',')[1]), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function pdf(imgs, title) {
    var enc = new TextEncoder(), parts = [], off = [], len = 0;
    function put(x) { var u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); len += u.length; }
    function obj(n, body, stream) { off[n] = len; put(n + ' 0 obj\n' + body); if (stream) { put('\nstream\n'); put(stream); put('\nendstream'); } put('\nendobj\n'); }
    var n = imgs.length, kids = [];
    for (var i = 0; i < n; i++) kids.push((4 + i * 3) + ' 0 R');
    put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + n + ' >>');
    var t = String(title || 'Plano').replace(/[^\x20-\x7E]/g, function (c) { return ({ 'á': 'a', 'é': 'e', 'í': 'i', 'ó': 'o', 'ú': 'u', 'ñ': 'n', 'Á': 'A', 'É': 'E', 'Í': 'I', 'Ó': 'O', 'Ú': 'U', 'Ñ': 'N', '·': '-' })[c] || ''; }).replace(/[()\\]/g, '');
    obj(3, '<< /Title (' + t + ') /Producer (RINOVAIA) >>');
    imgs.forEach(function (im, k) {
      var pw = 842, ph = Math.round(pw * im.h / im.w), id = 4 + k * 3, data = b64(im.jpg);
      if (ph > 842) { ph = 842; pw = Math.round(ph * im.w / im.h); }
      var cs = 'q ' + pw + ' 0 0 ' + ph + ' 0 0 cm /Im0 Do Q';
      obj(id, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw + ' ' + ph + '] /Resources << /XObject << /Im0 ' + (id + 2) + ' 0 R >> >> /Contents ' + (id + 1) + ' 0 R >>');
      obj(id + 1, '<< /Length ' + cs.length + ' >>', cs);
      obj(id + 2, '<< /Type /XObject /Subtype /Image /Width ' + im.w + ' /Height ' + im.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + data.length + ' >>', data);
    });
    var xref = len, tot = 4 + n * 3, x = 'xref\n0 ' + tot + '\n0000000000 65535 f \n';
    for (var j = 1; j < tot; j++) x += String(off[j]).padStart(10, '0') + ' 00000 n \n';
    put(x + 'trailer\n<< /Size ' + tot + ' /Root 1 0 R /Info 3 0 R >>\nstartxref\n' + xref + '\n%%EOF');
    return new Blob(parts, { type: 'application/pdf' });
  }
  // El PDF se prepara en segundo plano al abrir: así «WhatsApp» comparte al instante (el celular exige
  // que compartir ocurra justo después del toque).
  function makePdf() {
    var c = cfg;
    if (c._pdf) return c._pdf;
    return (c._pdf = c.pages.reduce(function (pr, pg) {
      return pr.then(function (arr) { return raster(pg.svg, 2400).then(function (r) { arr.push(r); return arr; }); });
    }, Promise.resolve([])).then(function (arr) { c._blob = pdf(arr, c.title); return c._blob; }, function (e) { c._pdf = null; throw e; }));
  }
  function fname() { return (cfg.file || 'rinova-plano') + '.pdf'; }
  function save(blob) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname();
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function run(btn, fn) {
    if (cfg._blob) { fn(cfg._blob); return; }
    if (busy) return; busy = true; var h = btn ? btn.innerHTML : '', sp = btn && btn.querySelector('span');
    if (btn) { btn.disabled = true; if (sp) sp.textContent = 'Generando…'; }
    makePdf().then(fn, function () { toast('No se pudo generar el PDF. Intenta de nuevo.'); }).then(function () { busy = false; if (btn) { btn.disabled = false; btn.innerHTML = h; } });
  }
  function sharePdf(blob) {
    var file; try { file = new File([blob], fname(), { type: 'application/pdf' }); } catch (e) { file = null; }
    var mobile = window.matchMedia && matchMedia('(pointer:coarse)').matches;
    if (file && mobile && navigator.canShare && navigator.canShare({ files: [file] })) {
      return navigator.share({ files: [file], title: cfg.title, text: cfg.wa }).catch(function (e) { if (e && e.name !== 'AbortError') { save(blob); openWa(); } });
    }
    save(blob); openWa();
    toast('PDF descargado. Adjúntalo en el chat de WhatsApp que se abrió (clip › Documento).');
  }
  function openWa() {
    var a = document.createElement('a'); a.href = 'https://wa.me/?text=' + encodeURIComponent(cfg.wa || cfg.title); a.target = '_blank'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
  }

  function act(k, b) {
    if (k === 'back') close();
    else if (k === 'in') zoomAt(1.4);
    else if (k === 'out') zoomAt(1 / 1.4);
    else if (k === 'fit') fit();
    else if (k === 'fs') toggleFs();
    else if (k === 'pdf') run(b, dl);
    else if (k === 'wa') run(b, sharePdf);
  }

  /* ---------- Abrir y cerrar ---------- */
  function shut() {
    if (fsEl()) { var x = document.exitFullscreen || document.webkitExitFullscreen; if (x) { var r = x.call(document); if (r && r.catch) r.catch(function () { }); } }
    if (dlg.open) dlg.close();
    can.innerHTML = '';
    if (cfg && cfg.onClose) cfg.onClose();
  }
  function close() { if (hist) { hist = false; history.back(); } shut(); }
  function open(o) {
    if (!o || !o.pages || !o.pages.length) return false;
    if (!dlg) build();
    cfg = o;
    $('#vpTtl').textContent = o.title || 'Plano'; $('#vpSub').textContent = o.sub || '';
    tabs.innerHTML = o.pages.length > 1 ? o.pages.map(function (p, i) { return '<button type="button" data-pg="' + i + '">' + esc(p.name) + '</button>'; }).join('') : '';
    if (!dlg.open) dlg.showModal();
    try { history.pushState({ rinovaVisor: 1 }, ''); hist = true; } catch (e) { hist = false; }
    show(o.start || 0);
    fsUi();
    setTimeout(function () { if (cfg === o) makePdf().catch(function () { }); }, 600);
    var hn = $('.vp-hint', dlg); hn.classList.remove('off'); clearTimeout(hn._t); hn._t = setTimeout(function () { hn.classList.add('off'); }, 3500);
    return true;
  }
  function dl(blob) { save(blob); toast('PDF descargado: ' + fname()); }
  window.RinovaVisorPlano = {
    open: open, close: close,
    download: function (o, btn) { if (!dlg) build(); cfg = o; run(btn, dl); },
    share: function (o, btn) { if (!dlg) build(); cfg = o; run(btn, sharePdf); }
  };
})();
