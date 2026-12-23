// Dibuja la casa completa (casa.js) y guarda el documento después de cada escena: /tmp/v/d-3.json … d-11.json y doc.json
const L=require('./pagina'),C=require('./casa'),fs=require('fs');(async()=>{const {p,url,err,end}=await L.start({viewport:{width:1440,height:810}});p.setDefaultTimeout(5000);global.PG=p;
const cmd=async s=>{await p.keyboard.type(s);await p.keyboard.press('Enter')};
const at=(x,y)=>p.evaluate(([x,y])=>{const r=boSt.getBoundingClientRect(),m=boW.getCTM();return[r.x+m.e+x*100*m.a,r.y+m.f-y*100*m.a]},[x,y]);const clic=async(x,y)=>{const q=await at(x,y);await p.mouse.move(q[0]-3,q[1]);await p.mouse.move(...q);await p.mouse.click(...q)};
const op=async(id,v)=>{await p.fill('#'+id,String(v));await p.keyboard.press('Tab')};
await p.goto(url+'/app.html#nuevo');await p.waitForTimeout(1300);await p.fill('#fiName','Casa estilo Mexicana');await p.click('#fiBoceto');
const n=()=>p.evaluate(()=>BocetoCAD.doc.ents.length),snap=async k=>fs.writeFileSync('/tmp/v/d-'+k+'.json',await p.evaluate(()=>JSON.stringify(BocetoCAD.doc)));
const muros=async N=>{for(const c of N.cu){await cmd('CU');await p.click('[data-e="0.15"]');await cmd(`#${c[0]},${c[1]}`);await cmd(`${c[2]},${c[3]}`)}await cmd('ZE');for(const w of N.mu){await cmd('MU');await p.click('[data-e="0.12"]');for(const q of w)await cmd(`#${q[0]},${q[1]}`);await p.keyboard.press('Enter')}};
const vanos=async(N,nom)=>{for(const d of N.p){await cmd('P');await p.selectOption('#opDk',d[0]);await op('opDw',d[1]);const a=await n();await clic(d[2],d[3]);if(await n()!==a+1)console.log(nom,'puerta falló',d)}
 for(const d of N.v){await cmd('V');await op('opWw',d[0]);const a=await n();await clic(d[1],d[2]);if(await n()!==a+1)console.log(nom,'ventana falló',d)}};
const mueb=async(L,nom)=>{for(const m of L){if(m[0]==='propio'){const[,n1,w,d,f,x,y]=m;await cmd('MB');await p.fill('#mbQ','');await p.click('#mbNv');await p.fill('#mbN',n1);await p.fill('#mbW',String(w));await p.fill('#mbD',String(d));await p.selectOption('#mbF',f);await p.click('#mbOk');await clic(x,y);continue}
  const[,k,q,x,y,o]=m;await cmd('MB');await p.fill('#mbQ',q);await p.click(`#mbL [data-b=${k}]`);
  if(o.v!=null)await p.selectOption('#opMv',String(o.v));if(o.w)await op('opSw',o.w);if(o.d)await op('opSd',o.d);if(o.n){await op('opNu',o.n);if(o.sep)await op('opSe',o.sep)}for(let i=0;i<(o.r||0);i++)await p.click('#opRt');
  for(let i=0;y>17&&i<9;i++){const q=await at(x,y);if(q[1]>150)break;const r=await at(5,2);await p.mouse.move(...r);await p.mouse.wheel(0,60)}
  const a=await n();await clic(o.cx||x,y);const f=await n();if(f-a!==(o.n||1))console.log(nom,'mueble',k,f-a)}};
const esp=async N=>{for(const e of N.e){await cmd('ES');await p.fill('#opRo',e[0]);await clic(e[1],e[2])}};
const niv=async t=>{await p.click('#boNivMas');await p.fill('#boNn',t);await p.keyboard.press('Enter');await p.waitForTimeout(80);await p.focus('#boSt')};
await muros(C.pb);await snap(3);await vanos(C.pb,'pb');await snap(4);await mueb(C.pb.m,'pb');await snap(5);
await cmd('ZE');for(const w of C.pb.color){await cmd('MU');await p.click('[data-e="0.2"]');for(const q of w)await cmd(`#${q[0]},${q[1]}`);await p.keyboard.press('Enter')}
await p.click('[data-p=capas]');await p.click('#boCMas');await p.keyboard.type('Muros de color');await p.keyboard.press('Enter');await p.evaluate(()=>{const i=[...document.querySelectorAll('.bo-cp li')].pop().querySelector('[data-k=c]');i.value='#e4007c';i.dispatchEvent(new Event('change',{bubbles:true}))});
await p.focus('#boSt');await cmd('S');await clic(.2,21);await p.selectOption('#prL','MUROS-DE-COLOR');await p.focus('#boSt');await mueb(C.pb.jardin,'jar');await esp(C.pb);await cmd('S');await p.click('#opAu');await snap(6);
await niv('Planta alta');await muros(C.pa);await vanos(C.pa,'pa');await snap(7);await mueb(C.pa.m,'pa');await snap(8);await esp(C.pa);await cmd('S');await p.click('#opAu');await snap(9);
await niv('Azotea');await muros(C.az);await vanos(C.az,'az');await mueb(C.az.m,'az');await esp(C.az);await snap(10);
await p.selectOption('#boNivel','0');await mueb(C.inst,'inst');await snap(11);fs.copyFileSync('/tmp/v/d-11.json','/tmp/v/doc.json');
console.log(await p.evaluate(()=>{const M=BocetoMotor,d=BocetoCAD.doc,r=M.aDistribucion(d);return JSON.stringify([d.niveles.map((n,i)=>[n,M.resumen(d,i).map(q=>q.n+' '+q.m2.toFixed(1))]),r.error,r.avisos,r.solar,r.sk&&[r.sk.W,r.sk.D,r.sk.levels.length]])}));console.log(err);await end()})().catch(async e=>{if(global.PG)await PG.screenshot({path:'/tmp/v/fallo.png'});console.error(e);process.exit(1)})
