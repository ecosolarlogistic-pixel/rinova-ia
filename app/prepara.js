/* Arma la carpeta web que va dentro de los instaladores: node app/prepara.js <destino>
   Copia sitio/ completo, menos lo que solo sirve en el navegador o en internet. */
'use strict';
const fs = require('fs'), path = require('path'), SITIO = path.join(__dirname, '../sitio'), OUT = path.resolve(process.argv[2] || 'web');
const FUERA = [/^assets\/comerciales\//, /-1080\.mp4$/, /^assets\/img\/app\/(splash|captura)-/, /^(sw\.js|robots\.txt|sitemap\.xml|offline\.html)$/, /^assets\/datos\/descargas\.json$/];
(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); let n = 0, total = 0;
  for (const f of fs.readdirSync(SITIO, { recursive: true }).map((x) => x.split(path.sep).join('/'))) {
    const de = path.join(SITIO, f), a = path.join(OUT, f);
    if (fs.statSync(de).isDirectory() || FUERA.some((r) => r.test(f))) continue;
    fs.mkdirSync(path.dirname(a), { recursive: true });
    let b = fs.readFileSync(de);
    if (/\.html$/.test(f)) { const h = b.toString(), x = h.replace(/<head>/i, '<head><script src="assets/js/nativo.js"></script>'); if (x === h) throw new Error('Sin <head>: ' + f); b = x; }
    if (/assets\/js\/(boceto|fracc)-video\.js$/.test(f)) b = b.toString().replace(/-1080\.mp4/g, '-720.mp4');
    if (f === 'assets/js/manual-uso.js') {
      // La voz del manual está en el CDN: se baja y se usa la copia local
      const voces = [...b.toString().matchAll(/"voz": "(https:[^"]+)"/g)].map((m) => m[1]); let i = 0;
      for (const u of voces) { const r = await fetch(u); if (!r.ok) throw new Error('Voz del manual ' + r.status); const v = path.join(OUT, 'assets/manual/voz-' + (++i) + '.mp3'); fs.mkdirSync(path.dirname(v), { recursive: true }); fs.writeFileSync(v, Buffer.from(await r.arrayBuffer())); }
      b = b.toString().replace(/"voz": "/g, '"local": true, "voz": "');
    }
    fs.writeFileSync(a, b); n++; total += b.length;
  }
  fs.copyFileSync(path.join(__dirname, 'nativo.js'), path.join(OUT, 'assets/js/nativo.js'));
  console.log(n + ' archivos, ' + (total / 1048576).toFixed(1) + ' MB en ' + OUT);
})().catch((e) => { console.error(e); process.exit(1); });
