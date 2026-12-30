// Abre la plataforma con un proyecto listo y deja sus motores 3D bajo control cuadro por cuadro.
// Carpeta de trabajo: TMP_VIDEO (por omisión, «trabajo» junto al repositorio).
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path');
const RAIZ=path.join(__dirname,'../..'),SITIO=RAIZ+'/sitio',TMP=exports.TMP=process.env.TMP_VIDEO||path.join(RAIZ,'../trabajo');
const mock=fs.readFileSync(RAIZ+'/docs/manual-video/mock.js','utf8')+fs.readFileSync(RAIZ+'/docs/video-fraccionamiento/cuenta.js','utf8');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg'};
exports.abre=async(W,H,ruta,recibe)=>{
  // El servidor local sirve el sitio y recibe los cuadros (POST /__c/clip/0001.jpg)
  const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);
    if(q.method==='POST'&&p==='/__x'&&recibe){const t=[];q.on('data',d=>t.push(d));q.on('end',()=>recibe(Buffer.concat(t)).then(()=>r.end('ok')));return}
    if(q.method==='POST'&&p.startsWith('/__c/')&&!p.includes('..')){const f=path.join(TMP,'cuadros',p.slice(5));fs.mkdirSync(path.dirname(f),{recursive:true});const o=fs.createWriteStream(f);q.pipe(o);o.on('finish',()=>r.end('ok'));return}
    try{if(p==='/sw.js')throw 0;const b=fs.readFileSync(p.startsWith('/__t/')?path.join(TMP,p.slice(5)):p.startsWith('/__v/')?path.join(__dirname,p.slice(5)):path.join(SITIO,p));r.writeHead(200,{'content-type':mime[path.extname(p)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
  await new Promise(k=>srv.listen(0,k));const url='http://localhost:'+srv.address().port;
  const b=await chromium.launch({args:['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu','--force-color-profile=srgb']});
  const c=await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:1,serviceWorkers:'block'});
  await c.route(u=>!u.href.startsWith(url)&&!/^(data|blob)/.test(u.protocol),r=>r.abort());await c.route('**/supabase-2.58.0.min.js*',r=>r.fulfill({contentType:'text/javascript',body:mock}));
  const p=await c.newPage(),err=[];p.on('pageerror',e=>err.push(e.stack));p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|404/.test(m.text()))err.push(m.text())});p.setDefaultTimeout(20000);
  await p.goto(url+(ruta||'/app.html#nuevo'));if(recibe)return{p,url,err,fin:async()=>{await b.close();srv.close()}};await p.waitForTimeout(1300);
  await p.addScriptTag({url:url+'/assets/js/vendor/three.min.js?v=0.160.1'});await p.addScriptTag({path:__dirname+'/control.js'});
  return{p,url,err,fin:async()=>{await b.close();srv.close()}}};
// La casa de muestra: el boceto guardado (docs/video-boceto/prepara.js) pasa a planos y recibe su fachada
exports.casa=async p=>{
  await p.fill('#fiName','Casa estilo Mexicana');await p.evaluate(d=>{RinovaEstudio.project().boceto=d},JSON.parse(fs.readFileSync(TMP+'/v/doc.json')));await p.click('#fiBoceto');await p.waitForTimeout(300);await p.click('#boUse');await p.waitForTimeout(800);
  for(let i=0;i<5;i++){if(await p.locator('#fiFinish').isVisible())await p.selectOption('#fiFinish','pre');if(await p.locator('#fiFront').isVisible()){await p.fill('#fiFront','12');await p.fill('#fiDepth','26')}if(await p.locator('#fiNoFac').isVisible())await p.check('#fiNoFac');await p.click('#fiNext');await p.waitForTimeout(200)}
  await p.click('#fiGo');await p.waitForTimeout(4000);await p.evaluate(async()=>{const q=s=>document.querySelector(s),e=ms=>new Promise(r=>setTimeout(r,ms)),pon=(s,v)=>{q(s).value=v;q(s).dispatchEvent(new Event('change',{bubbles:true}))};
    q('[data-pv-jump=fachada]').click();await e(700);[...document.querySelectorAll('#fxStyles button')].find(b=>/Contemporáneo/.test(b.textContent)).click();pon('#fxMat','concreto');pon('#fxAcc','cantera');
    for(const t of['Celosía','Pérgola','Jardineras']){const c=[...document.querySelectorAll('#fxOpts label')].find(l=>l.textContent.includes(t)).querySelector('input');if(!c.checked)c.click()}await e(600)});
};
// Muestra un canvas a pantalla completa y toma el control de su reloj
exports.toma=async(p,sel)=>{await p.evaluate(s=>{const c=document.querySelector(s);document.querySelectorAll('.__lz').forEach(x=>{x.classList.remove('__lz')});c.classList.add('__lz')},sel);await p.waitForTimeout(500)};
