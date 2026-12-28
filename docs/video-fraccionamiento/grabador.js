// Graba una escena cuadro por cuadro con reloj controlado: cada acción cae en el segundo exacto en que la voz la nombra.
// Escenas 2 a 11 de guion.js. Uso: node grabador.js <escena> [desde] [hasta] [paso]   (paso 25 = 1 cuadro por segundo, para revisar rápido; paso 3 basta para el editor: también guarda el cuadro de cada acción y montar.py repite los demás)
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path');
const RAIZ=path.join(__dirname,'../..'),R=RAIZ+'/sitio',TMP=process.env.TMP_VIDEO||'/tmp/f',FPS=25,W=1440,H=810;
const mock=fs.readFileSync(RAIZ+'/docs/manual-video/mock.js','utf8')+fs.readFileSync(__dirname+'/cuenta.js','utf8'),TT=require('./tiempos.json'),G=require('./guion.js');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.json':'application/json'};
const N=+process.argv[2],DE=+(process.argv[3]||0),A=+(process.argv[4]||1e9),PASO=+(process.argv[5]||1);
(async()=>{
  const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/sw.js'){r.writeHead(404);return r.end()}try{const b=fs.readFileSync(path.join(R,p));r.writeHead(200,{'content-type':mime[path.extname(p)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});await new Promise(k=>srv.listen(0,k));
  const S=G.escenas[N],b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),c=await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:S.escala||1.6,acceptDownloads:true,serviceWorkers:'block',locale:'es-MX',timezoneId:'America/Mexico_City'}),url='http://localhost:'+srv.address().port;
  await c.route(u=>!u.href.startsWith(url)&&!/^(data|blob)/.test(u.protocol),r=>r.abort());await c.route('**/supabase-2.58.0.min.js*',r=>r.fulfill({contentType:'text/javascript',body:mock}));
  await c.addInitScript(()=>addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='*{caret-color:transparent!important}::-webkit-scrollbar{width:0;height:0}#pName::selection{background:transparent}';document.head.appendChild(s)}));const p=await c.newPage(),err=[];p.setDefaultTimeout(9000);p.on('pageerror',e=>err.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|404/.test(m.text()))err.push(m.text())});
  if(S.escala)await c.addInitScript(()=>{window.requestAnimationFrame=f=>setTimeout(()=>f(performance.now()),40);window.cancelAnimationFrame=clearTimeout;for(const k of['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const o=WebGL2RenderingContext.prototype[k];WebGL2RenderingContext.prototype[k]=function(...a){if(!window.sinDibujo)o.apply(this,a)}}}); // vista 3D: un dibujo por cuadro grabado; fuera de [desde, hasta] no dibuja, para grabar por partes a la vez
  await p.clock.install({time:new Date('2026-12-23T11:00:00-06:00')});await p.goto(url+'/app.html'+(S.liga||'#fraccionamiento'));
  const corre=async ms=>{for(let i=0;i<ms;i+=200){await p.clock.runFor(200);await new Promise(r=>setTimeout(r,15))}};
  await p.clock.pauseAt(new Date('2026-12-23T11:00:02-06:00'));await corre(600);
  const T=TT[N-1],h=G.ayudas({p,corre,T,TMP,W,H});h.err=err;await S.prepara(h);S.linea(h);
  const L=h.L.sort((a,b)=>a.t-b.t||a.n-b.n),dur=T.duracion+(S.cola||0)+0.5,F=Math.round(dur*FPS),dir=`${TMP}/cua/e${N}`;fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
  let cur=S.cursor||[W*.55,H*.55],k=0,mov=null,cam=[],anillos=[],mapa=[],ult=null,t0=Date.now();
  for(let f=0;f<F;f++){
    const t=f/FPS;
    const k0=k;for(;k<L.length;){
      const e=L[k];
      if(e.d){ // necesita cursor
        const sale=e.t-(e.m!=null?e.m:.6);if(t<sale-1e-6)break;
        if(!mov){let q=await h.punto(e.d);mov={a:cur.slice(),b:q,t0:Math.max(t,sale),t1:e.t}}
        const u=mov.t1<=mov.t0?1:Math.min(1,(t-mov.t0)/(mov.t1-mov.t0)),s=u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2,arco=Math.sin(Math.PI*s)*Math.min(26,Math.hypot(mov.b[0]-mov.a[0],mov.b[1]-mov.a[1])*.06);
        cur=[mov.a[0]+(mov.b[0]-mov.a[0])*s,mov.a[1]+(mov.b[1]-mov.a[1])*s-arco];await p.mouse.move(cur[0],cur[1]);if(u<1)break;mov=null;
        if(e.clic){await p.mouse.click(cur[0],cur[1]);if(!e.mudo)anillos.push([t,cur[0],cur[1],'c'])}else if(e.ver)anillos.push([t,cur[0],cur[1],'v']);
      } else if(t<e.t-1e-6)break;
      try{if(e.f)await e.f(p)}catch(x){console.log('FALLA escena',N,'t',e.t,String(x).split('\n')[0]);err.push('falla '+e.t)}
      if(e.cam){let q=e.cam===1?null:await h.rect(e.cam);cam.push([t,q,e.z||1])}
      k++;
    }
    if(S.escala&&f%5===0)await p.evaluate(v=>{window.sinDibujo=v},t<DE-.4||t>A);
    await p.clock.runFor(1000/FPS);
    if((f%PASO===0||k>k0&&PASO<9)&&t>=DE&&t<=A){const n=String(f).padStart(5,'0');await p.screenshot({path:`${dir}/${n}.jpg`,type:'jpeg',quality:93});ult=n}else await new Promise(r=>setTimeout(r,PASO<9?4:120)); // en ensayo, da tiempo real a que cargue el 3D
    mapa.push([+cur[0].toFixed(1),+cur[1].toFixed(1)]);
  }
  if(S.verifica)await S.verifica(h);
  fs.writeFileSync(`${dir}/datos.json`,JSON.stringify({escena:N,titulo:T.titulo,cuadros:F,cursor:mapa,anillos,cam,sinCursor:h.oculto||[]}));
  console.log('escena',N,F,'cuadros',((Date.now()-t0)/1000).toFixed(0)+'s','pendientes',L.length-k,err.length?err:'sin errores');await b.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
