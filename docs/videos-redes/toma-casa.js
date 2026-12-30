// Fondo 3D de los comerciales «plataforma» (v1) y «Crear boceto» (v2) con la casa de muestra.
// Uso: node toma-casa.js v1|v2 1080x1920 [desde hasta paso]   → cuadros/v1-1080x1920/00000.jpg …
const E=require('./escena.js'),fs=require('fs');const vid=process.argv[2],[W,H]=process.argv[3].split('x').map(Number),fin0={v1:36.4,v2:42.8}[vid],de=+(process.argv[4]||0),a=+(process.argv[5]||fin0),paso=+(process.argv[6]||1);
(async()=>{const {p,err,fin}=await E.abre(W,H);await E.casa(p);const clic=s=>p.evaluate(s=>document.querySelector(s).click(),s);
await clic('[data-pv-jump=r3d]');await p.waitForTimeout(2500);await clic('[data-pv=r3p]');await p.waitForTimeout(2500);await clic('[data-pv=rv]');await p.waitForTimeout(3000);
await E.toma(p,'#rvCanvas');await p.evaluate(()=>document.fonts.load('700 64px Montserrat'));await p.evaluate(()=>CTL.toma());await p.addScriptTag({path:__dirname+'/casa3d.js'});await p.addScriptTag({path:__dirname+'/escenas-casa.js'});
await p.evaluate(d=>CASA.iniMaq(BocetoMotor.sanear(d)),JSON.parse(fs.readFileSync(E.TMP+'/v/doc.json')));
const t0=Date.now(),dir=vid+'-'+W+'x'+H,M={};let n=0;
for(let i=Math.round(de*30);i<a*30;i+=paso){const m=await p.evaluate(async([v,t,u,s])=>{const m=await ESCENAS[v](t,s);await CASA.guarda(u);return m||null},[vid,i/30,dir+'/'+String(i).padStart(5,'0')+'.jpg',paso>1]);if(m)M[i]=m;n++;if(n%100===0)console.log(i,Date.now()-t0)}
if(Object.keys(M).length)fs.writeFileSync(E.TMP+'/meta-'+dir+(paso>1?'-p':'')+'.json',JSON.stringify(M));
console.log(n,'cuadros',Date.now()-t0,'ms',err.slice(0,4));await fin()})().catch(e=>{console.error(e);process.exit(1)});
