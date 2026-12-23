const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path');
const R=path.join(__dirname,'../../sitio'),mock=fs.readFileSync(path.join(__dirname,'../manual-video/mock.js'),'utf8');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'};
exports.start=async(opt)=>{const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/sw.js'){r.writeHead(404);return r.end()}try{const b=fs.readFileSync(path.join(R,p));r.writeHead(200,{'content-type':mime[path.extname(p)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});await new Promise(k=>srv.listen(0,k));
const b=await chromium.launch(),c=await b.newContext(Object.assign({acceptDownloads:true,serviceWorkers:'block'},opt));const url='http://localhost:'+srv.address().port;
await c.route(u=>!u.href.startsWith(url)&&!/^(data|blob)/.test(u.protocol),r=>r.abort());await c.route('**/supabase-2.58.0.min.js*',r=>r.fulfill({contentType:'text/javascript',body:mock}));
const p=await c.newPage(),err=[];p.on('pageerror',e=>err.push(e.stack));p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|404/.test(m.text()))err.push(m.text())});return{b,p,c,url,err,end:async()=>{await b.close();srv.close()}}};
