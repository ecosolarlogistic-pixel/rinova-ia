/* Con internet, la aplicación instalada habla con el servidor real: node en-linea.js http://127.0.0.1:9334 */
'use strict';
const { chromium } = require('playwright'), W = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  let b, p; for (let i = 0; !b; i++) { try { b = await chromium.connectOverCDP(process.argv[2]); } catch (e) { if (i > 40) throw e; await W(1000); } }
  for (let i = 0; !p && i < 40; i++) { p = b.contexts()[0].pages()[0]; if (!p) await W(500); }
  await p.waitForSelector('#inEmail'); await W(1500);
  await p.fill('#inEmail', 'prueba-inexistente@example.com'); await p.fill('#inPass', 'no-existe-1'); await p.click('#fIn button[type=submit]'); await p.waitForSelector('#msg.on');
  const m = await p.textContent('#msg'), f = await p.evaluate(() => fetch('https://evjoqaphylggvojthezj.supabase.co/functions/v1/asistente-interno', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer x' }, body: '{}' }).then((r) => r.status, (e) => e.message));
  const v = await p.evaluate(() => fetch('assets/comerciales/crear-boceto-vertical.mp4', { method: 'HEAD' }).then((r) => r.status, (e) => e.message));
  console.log('inicio de sesión:', m, '| asistente:', f, '| video del sitio:', v);
  const ok = /Correo o contraseña incorrectos/.test(m) && f === 401 && v === 200; console.log(ok ? 'TODO BIEN' : 'FALLA'); process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
