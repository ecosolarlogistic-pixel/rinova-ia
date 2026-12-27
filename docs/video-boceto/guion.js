// Qué hace el cursor en cada escena. Los segundos salen de la voz: w('palabra') = instante en que se dice.
const fs=require('fs'),C=require('./casa.js');
exports.ayudas=({p,corre,T,TMP,W,H})=>{
  const h={p,L:[],T,corre},usadas={};let n=0;
  h.w=(pal,vez=1)=>{const q=T.palabras.filter(x=>x[0].replace(/[.,:;¿?]/g,'')===pal)[vez-1];if(!q)throw Error('No se dice '+pal+' ('+vez+') en la escena '+T.escena);return q[1]};
  const pon=o=>{o.n=n++;h.L.push(o)};
  h.fn=(t,f)=>pon({t,f});h.go=(t,d,f,m)=>pon({t,d,clic:1,f,m});h.ver=(t,d,f,m)=>pon({t,d,ver:1,f,m});h.mueve=(t,d,f,m)=>pon({t,d,f,m});h.rapido=(t,d,m,f)=>pon({t,d,clic:1,mudo:1,m,f});
  h.zoom=(t,cam,z)=>pon({t,cam:cam||1,z});
  h.cad=(t,s,dur)=>{[...s].forEach((k,i)=>pon({t:t+i*(dur||s.length*.07)/s.length,f:()=>p.keyboard.type(k)}))};
  h.tecla=(t,k)=>pon({t,f:()=>p.keyboard.press(k)});
  h.cmd=(t,s,dur)=>{h.cad(t,s,dur);h.tecla(t+(dur||s.length*.07)+.08,'Enter')};
  h.op=(t,sel,v)=>{h.go(t,sel,async()=>{await p.fill(sel,String(v));await p.dispatchEvent(sel,'change')},.45)};
  h.elige=(t,sel,v)=>{h.ver(t,sel,async()=>{await p.selectOption(sel,v)},.5)};
  h.texto=(t,sel,s,dur)=>{h.go(t,sel,()=>p.fill(sel,''),.45);h.cad(t+.12,s,dur)};
  h.mundo=(x,y)=>p.evaluate(([x,y])=>{const r=boSt.getBoundingClientRect(),m=boW.getCTM();return[r.x+m.e+x*100*m.a,r.y+m.f-y*100*m.a]},[x,y]);
  h.punto=async d=>{if(d.w)return h.mundo(...d.w);if(d.px)return d.px;if(typeof d==='function')return d();const l=p.locator(d).filter({visible:true}).first();if(!await l.count())throw Error('no está '+d);await l.scrollIntoViewIfNeeded();const b=await l.boundingBox();return[b.x+Math.min(b.width/2,d.startsWith('#mbQ')||/^#(bo|pr|op|fi)/.test(d)?b.width/2:b.width/2),b.y+b.height/2]};
  h.rect=async d=>{if(Array.isArray(d))return d;if(d.w){const a=await h.mundo(d.w[0],d.w[1]);return[a[0],a[1],1,1]}const b=await p.locator(d).filter({visible:true}).first().boundingBox();return[b.x,b.y,b.width,b.height]};
  h.doc=k=>JSON.parse(fs.readFileSync(`${TMP}/d-${k}.json`));
  // Abre el editor con el dibujo en el punto en que quedó la escena anterior
  h.editor=async(k,lv)=>{await p.fill('#fiName','Casa estilo Mexicana');if(k)await p.evaluate(d=>{RinovaEstudio.project().boceto=d},h.doc(k));await p.click('#fiBoceto');await corre(400);if(lv){await p.selectOption('#boNivel',String(lv));await corre(200)}await p.focus('#boSt')};
  // Muro: el cursor va a cada punto y la coordenada entra exacta por la línea de comandos; Enter lo termina
  h.muro=(t0,t1,q)=>{q.forEach((c,i)=>h.mueve(t0+(t1-t0)*i/(q.length-1||1),{w:c},async()=>{await p.keyboard.type('#'+c.join(','));await p.keyboard.press('Enter')},.28));const f=q[q.length-1];if(f[0]!==q[0][0]||f[1]!==q[0][1])h.tecla(t1+.06,'Enter')}; // cerrado: termina solo
  // Puerta o ventana completa en poco tiempo
  const ajusta=async(sel,v)=>{await p.evaluate(([s,v])=>{const e=document.querySelector(s);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))},[sel,String(v)])};
  h.ajusta=ajusta;
  h.vano=(t,d,dt)=>{const pu=typeof d[0]==='string';h.fn(t-dt*.7,async()=>{await p.evaluate(k=>document.querySelector(`#dlgBoceto [data-t=${k}]`).click(),pu?'puerta':'ventana');if(pu){await ajusta('#opDk',d[0]);await ajusta('#opDw',d[1])}else await ajusta('#opWw',d[0])});h.rapido(t,{w:pu?[d[2],d[3]]:[d[1],d[2]]},dt*.6)};
  h.serieVanos=(t0,t1,L)=>{const dt=(t1-t0)/L.length;L.forEach((d,i)=>h.vano(t0+dt*(i+1),d,dt))};
  // Mueble: buscar, elegir la ficha y colocar
  h.pone=(t,m,o={})=>{const dt=o.dt||1.6;
    if(m[0]==='propio'){const[,nm,a,d,f,x,y]=m;h.fn(t-dt*.7,async()=>{await p.evaluate(()=>document.querySelector('[data-p=bloq]').click());await p.fill('#mbQ','');if(!await p.locator('#mbN').count())await p.evaluate(()=>mbNv.click());await p.fill('#mbN',nm);await p.fill('#mbW',String(a));await p.fill('#mbD',String(d));await p.selectOption('#mbF',f);await p.evaluate(()=>mbOk.click())});h.rapido(t,{w:[x,y]},dt*.5);return}
    const[,k,q,x,y,c]=m;
    h.fn(t-dt*.92,async()=>{await p.evaluate(()=>document.querySelector('[data-p=bloq]').click());await p.fill('#mbQ',q)});
    h[dt>1?'go':'rapido'](t-dt*.5,`#mbL [data-b=${k}]`,...(dt>1?[async()=>{await opc(c)},dt*.38]:[dt*.36,async()=>{await opc(c)}]));
    async function opc(c){if(c.v!=null)await p.selectOption('#opMv',String(c.v));if(c.w)await ajusta('#opSw',c.w);if(c.d)await ajusta('#opSd',c.d);if(c.n&&!o.sinFila){await ajusta('#opNu',c.n);if(c.sep)await ajusta('#opSe',c.sep)}for(let i=0;i<(c.r||0);i++)await p.evaluate(()=>opRt.click())}
    h.rapido(t,{w:[c.cx||x,y]},dt*.42);if(dt>1)h.L[h.L.length-1].mudo=0};
  h.serie=(t0,t1,L)=>{const dt=(t1-t0)/L.length;L.forEach((m,i)=>h.pone(t0+dt*(i+1),m,{dt}))};
  h.serieEsp=(t0,t1,L)=>{const dt=(t1-t0)/L.length;L.forEach((e,i)=>{h.fn(t0+dt*(i+.3),async()=>{await p.evaluate(()=>document.querySelector('[data-t=espacio]').click());await p.fill('#opRo',e[0])});h.rapido(t0+dt*(i+1),{w:[e[1],e[2]]},dt*.6)})};
  h.ajustar=t=>h.fn(t,()=>p.evaluate(()=>document.querySelector('#dlgBoceto [data-z="0"]').click()));
  h.herr=(t,k,m)=>h.go(t,`#dlgBoceto [data-t=${k}]`,null,m);
  // Proyecto completo, ya generado (escenas de fachada y cierre)
  h.proyecto=async()=>{await h.editor(11);await p.click('#boUse');await corre(1200);for(let i=0;i<5;i++){if(await p.locator('#fiFront').isVisible()){await p.fill('#fiFront','12');await p.fill('#fiDepth','26')}if(await p.locator('#fiNoFac').isVisible())await p.check('#fiNoFac');await p.click('#fiNext');await corre(200)}await p.click('#fiGo');await corre(5000)};
  h.fachada=async()=>{await p.click('[data-pv-jump=fachada]');await corre(800);await p.locator('#fxStyles button',{hasText:'Contemporáneo'}).click();await p.selectOption('#fxMat','concreto');await p.selectOption('#fxAcc','cantera');for(const t of['Celosía','Pérgola','Jardineras']){const c=p.locator('#fxOpts label',{hasText:t}).locator('input');if(!await c.isChecked())await c.check()}await corre(800)};
  return h};
const M=C.pb.m,dif=(L,...k)=>L.filter(m=>!k.includes(m)),q=(L,k,i=0)=>L.filter(m=>m[1]===k)[i];
const capa=i=>`.bo-cp li[data-c="${i}"]`;
exports.escenas={
2:{cola:.6,cursor:[1050,520],prepara:async h=>{await h.p.fill('#fiName','')},linea(h){const{w}=h;
  h.go(w('escribe'),'#fiName');h.cad(w('nombre'),'Casa estilo Mexicana',.9);h.go(w('Crear'),'#fiBoceto');
  h.zoom(w('izquierda'),[0,56,430,754],1.45);[['Dibujo','dibujar'],['Construir','construir'],['Anotar','anotar'],['Editar','editar']].forEach(g=>h.ver(w(g[1])+.05,`.bo-g[aria-label=${g[0]}]`,null,.45));
  h.zoom(w('Arriba'),[640,0,800,300],1.45);h.ver(w('nivel'),'#boNivel',null,.45);h.ver(w('escala'),'#boEsc',null,.45);h.ver(w('exportar'),'#boLam');h.ver(w('guardar')+.15,'#boSave',null,.4);
  h.zoom(w('derecha'),[1000,56,440,700],1.45);h.ver(w('capas'),'[data-p=capas]');[[0,'muros'],[8,'instalaciones'],[10,'red'],[11,'solar']].forEach(c=>h.ver(w(c[1])+.1,capa(c[0])+' .bo-cn',null,.4));h.ver(w('color'),capa(11)+' input[type=color]',null,.3);
  h.zoom(w('Abajo'),[130,520,760,290],1.45);h.go(w('comandos'),'#boCmd');h.cad(w('medidas'),'10,17',.7)}},
3:{cola:1,prepara:h=>h.editor(),linea(h){const{w}=h,m=C.pb.mu;
  h.herr(w('Cuarto'),'cuarto');h.mueve(w('escribe'),'#boCmd');h.zoom(w('escribe')-.2,[130,400,900,410],1.4);h.cmd(w('cero')-.1,'#0,0',1.15);h.cmd(w('diez'),'10,17',1.2);h.zoom(w('Listo'));h.ajustar(w('Listo')+.35);h.mueve(w('diez',2),{w:[5,-.4]});h.mueve(w('fondo'),{w:[10.5,8]},null,1.1);
  h.herr(w('Muro'),'muro');h.go(w('doce'),'[data-e="0.12"]');
  h.muro(w('marca'),w('punto'),m[0]);h.muro(w('Así')+.1,w('cochera')+.3,m[1]);h.muro(w('vestíbulo')-.1,w('vestíbulo')+.4,m[2]);h.muro(w('escalera')-.2,w('escalera')+.05,m[3]);h.muro(w('escalera')+.3,w('escalera')+.55,m[4]);
  h.muro(w('recámara')-.05,w('recámara')+.2,m[5]);h.muro(w('visitas')+0,w('visitas')+.3,m[6]);h.muro(w('cocina')-.1,w('cocina')+.15,m[7]);h.muro(w('cocina')+.42,w('cocina')+.68,m[8]);h.muro(w('corazón')-.3,w('casa')+.3,m[9]);h.muro(w('patio')-.1,w('patio')+.15,m[10]);
  h.zoom(w('patio')+.2,{w:[5,9.5]},1.5);h.ver(w('central')+.1,{w:[5.5,9]},null,.35);h.ver(w('sala')+.2,{w:[1.9,8.4]});h.ver(w('comedor')+.2,{w:[5,12.4]},null,.45);h.ver(w('recámara',2)+.2,{w:[8.6,7.4]},null,.5)}},
4:{cola:3,prepara:h=>h.editor(3),linea(h){const{w}=h,P=C.pb.p,V=C.pb.v;
  h.herr(w('Puerta'),'puerta');h.ver(w('ancho'),'#opDw');h.ver(w('tipo'),'#opDk',null,.45);h.elige(w('Portón'),'#opDk','po');h.op(w('cinco'),'#opDw',5);h.go(w('muro'),{w:[2.85,.05]});
  h.elige(w('abatible'),'#opDk','ab');h.op(w('metro'),'#opDw',1.1);h.go(w('diez')+.25,{w:[6.45,.05]});h.elige(w('Vano'),'#opDk','va');h.op(w('unes'),'#opDw',4.2);h.go(w('cocina')+.1,{w:[2.9,13.9]});
  h.elige(w('Corrediza'),'#opDk','co');h.op(w('abre'),'#opDw',2.6);h.go(w('patio')+.1,{w:[5.5,11]});h.herr(w('Ventana'),'ventana');h.op(w('ancho',2),'#opWw',2.6);h.go(w('muro',2),{w:[0,8.2]});
  h.serieVanos(w('Así'),w('luz')+2.6,P.filter(d=>![P[0],P[1],P[4],P[7]].includes(d)).concat(V.slice(1)))}},
5:{cola:8,prepara:h=>h.editor(4),linea(h){const{w,p}=h,cc=q(M,'comedor8'),tv=q(M,'muebletv'),au=q(M,'auto'),ag=q(M,'Espejo de agua'),ar=q(M,'arbol');
  h.go(w('Muebles'),'[data-p=bloq]');h.mueve(w('más'),'#mbL [data-b=sofa]');for(let i=0;i<34;i++)h.fn(w('más')+.1+i*.08,()=>p.mouse.wheel(0,95));h.zoom(w('Hay'),[1000,40,440,700],1.4);
  h.go(w('Escribe')+.3,'#mbQ');h.cad(w('comedor'),'comedor',.5);h.go(w('ocho'),'#mbL [data-b=comedor8]');h.zoom(w('lugares'));h.go(w('colócalo')+.2,{w:[cc[3],cc[4]]});
  h.pone(w('pegan')+.3,tv,{dt:1.5});h.zoom(w('pegan')-.2,{w:[3,8]},1.35);h.zoom(w('Para'));
  h.go(w('cochera')+.1,'#mbQ',()=>p.fill('#mbQ',''),.4);h.cad(w('busca')+.1,'auto',.35);h.go(w('auto')+.4,'#mbL [data-b=auto]',null,.35);h.op(w('dos')+.1,'#opNu',2);h.op(w('fila')+.1,'#opSe',.9);h.go(w('clic'),{w:[2.85,2.8]},null,.5);
  h.fn(w('mueble'),()=>p.fill('#mbQ',''));h.go(w('Mueble'),'#mbNv');h.texto(w('mi')+.35,'#mbN','Espejo de agua',.7);h.op(w('creamos')-.05,'#mbW',2.6);h.op(w('espejo')-.05,'#mbD',1.2);h.go(w('agua'),'#mbOk',null,.35);h.go(w('patio')+.35,{w:[ag[5],ag[6]]},null,.5);
  h.pone(w('homenaje')+.4,ar,{dt:1.4});h.zoom(w('homenaje')-.4,{w:[5.5,9]},1.7);h.zoom(w('Repite'));
  const R=dif(M,cc,tv,au,ag,ar),al=q(M,'alberca'),r2=dif(R,al);h.serie(w('Repite')+.3,33.6,r2);h.fn(33.75,async()=>{const a=await h.mundo(5,0);await p.mouse.move(...a);for(let i=0;i<5;i++)await p.mouse.wheel(0,60)});h.pone(34.6,al,{dt:.8});h.ajustar(34.9)}},
6:{cola:2,prepara:h=>h.editor(5),linea(h){const{w,p}=h,J=C.pb.jardin,co=C.pb.color[0];
  h.zoom(w('crear'),[1000,40,440,700],1.4);h.go(w('Nueva')+.2,'#boCMas');h.fn(w('Nueva')+.35,async()=>{});h.cad(w('Muros'),'Muros de color',1);h.tecla(w('Muros')+1.1,'Enter');h.go(w('rosa'),'.bo-cp li:last-child input[type=color]',()=>p.evaluate(()=>{const i=[...document.querySelectorAll('.bo-cp li')].pop().querySelector('[data-k=c]');i.value='#e4007c';i.dispatchEvent(new Event('change',{bubbles:true}))}));
  p.on('dialog',d=>d.dismiss());h.zoom(w('Dibuja'));h.herr(w('muro'),'muro');h.go(w('libre')+.15,'[data-e="0.2"]',null,.35);h.muro(w('que')+.25,w('alberca')+.3,co);
  h.herr(w('en'),'sel',.45);h.go(w('Propiedades')+.25,{w:[.2,21]},null,.45);h.elige(w('nueva'),'#prL','MUROS-DE-COLOR');
  h.pone(w('camastros')+.5,J[0],{dt:1.2});h.pone(w('árboles')+.45,J[1],{dt:.7});h.pone(w('completar')+.4,J[2],{dt:.7});h.tecla(w('jardín'),'Escape');
  h.go(w('capa',3),'[data-p=capas]');h.zoom(w('capa',3),[1000,40,440,700],1.3);h.go(w('apagar'),capa(3)+' [data-k=on]');h.go(w('apagar')+.55,capa(3)+' [data-k=on]',null,.2);h.go(w('bloquear')+.2,capa(0)+' [data-k=lock]',null,.4);h.go(w('bloquear')+.75,capa(0)+' [data-k=lock]',null,.2);
  h.zoom(w('exportar'));h.ver(w('exportar')+.2,'#boLam',null,.45);h.go(w('nombre'),'.bo-cp li:last-child input[type=radio]');h.ver(w('AutoCAD')+.2,'.bo-ed small',null,.4)}},
7:{cola:3,prepara:h=>h.editor(6),linea(h){const{w,p}=h,m=C.pa.mu,mm=(a,b,i)=>h.muro(a,b,m[i]);
  h.go(w('signo')+.3,'#boNivMas');h.go(w('escribe')+.1,'#boNn',()=>p.fill('#boNn',''));h.cad(w('Planta')-.05,'Planta alta',.9);h.tecla(w('alta')+.5,'Enter');h.fn(w('alta')+.6,()=>p.focus('#boSt'));
  h.mueve(w('muros'),{w:[3,9]});h.ver(w('escalera'),{w:[8.6,4]});h.ver(w('patio'),{w:[5.5,9]});
  h.herr(w('Traza')+.1,'cuarto',.4);h.fn(w('Traza')+.2,()=>p.evaluate(()=>document.querySelector('[data-e="0.15"]').click()));h.cmd(w('contorno')-.1,'#0,0',.2);h.cmd(w('contorno')+.25,'10,17',.3);h.ajustar(w('contorno')+.75);h.herr(w('divisiones'),'muro',.4);h.go(w('divisiones')+.4,'[data-e="0.12"]',null,.35);
  mm(w('recámara')+.1,w('recámara')+.45,0);mm(w('principal')+.15,w('principal')+.45,1);mm(w('vestidor')+0,w('vestidor')+.35,2);mm(w('baño')-.1,w('baño')+.12,3);mm(w('baño')+.32,w('baño')+.55,4);mm(w('recámaras')+0,w('recámaras')+.35,5);mm(w('más',2)-.1,w('más',2)+.2,6);mm(w('compartido')+0,w('compartido')+.4,7);mm(w('familiar')-.35,w('familiar')+.35,8);mm(w('estudio')+0,w('estudio')+.35,10);mm(w('terraza')+0,w('terraza')+.3,9);
  h.serieVanos(w('Coloca'),29.4,C.pa.p.concat(C.pa.v));h.fn(29.5,()=>p.keyboard.press('Escape'));h.ver(30,{w:[5.5,9]},null,.45)}},
8:{cola:8,prepara:h=>h.editor(7,1),linea(h){const{w,p}=h,L=C.pa.m,a=q(L,'camaburos'),b=q(L,'lavabodoble'),c=q(L,'tinalibre'),d=q(L,'regaderar'),e=q(L,'camai'),f=q(L,'Celosía');
  h.go(w('Ahora')+.7,'[data-p=bloq]');h.pone(w('burós')+.2,a,{dt:1.3});h.pone(w('doble')+.25,b,{dt:1.1});h.pone(w('exenta')+.2,c,{dt:1.1});h.pone(w('cancel')+.3,d,{dt:1.2});h.zoom(w('una')-.1,{w:[2.8,5]},1.5);h.zoom(w('En'));
  h.go(w('recámara')-.05,'#mbQ',()=>p.fill('#mbQ',''),.35);h.cad(w('recámara')+.1,'cama ind',.5);h.go(w('pide')-.05,'#mbL [data-b=camai]',null,.4);h.op(w('dos')+.2,'#opNu',2);h.op(w('separación')-.3,'#opSe',.7);h.go(w('separación')+.6,{w:[e[3],e[4]]},null,.6);
  h.fn(w('terraza')-.2,()=>p.fill('#mbQ',''));h.go(w('creamos')-.05,'#mbNv',null,.5);h.texto(w('Celosía')-.15,'#mbN','Celosía',.4);h.op(w('medida')-.1,'#mbW',3.6);h.op(w('medida')+.35,'#mbD',.12);h.go(w('inspirada')+.15,'#mbOk',null,.35);h.go(w('patio')+.15,{w:[f[5],f[6]]});h.zoom(w('Museo'),{w:[8,1]},1.7);h.zoom(w('si')-.1);
  h.herr(w('quedó')-.1,'sel');h.go(w('tócala'),{w:[1.95,7.6]});h.ver(w('Propiedades')+.1,'[data-p=props]',null,.4);h.op(w('medidas')+.1,'#prSw',1.8);h.ver(w('giras')+.1,'[data-pr=g90]',null,.4);h.go(w('volteas')+.1,'[data-pr=fx]',null,.4);h.tecla(w('volteas')+.6,'Escape');
  h.serie(24.8,32.2,dif(L,a,b,c,d,e,f))}},
9:{cola:1.2,prepara:h=>h.editor(8,1),linea(h){const{w,p}=h,E=C.pa.e;
  h.herr(w('Espacio'),'espacio');h.go(w('escribes')+.2,'#opRo',()=>p.fill('#opRo',''),.45);h.cad(w('Recámara'),'Recámara principal',1.2);h.go(w('dentro')+.2,{w:[E[0][1],E[0][2]]},null,.7);h.zoom(w('aparece')-.3,{w:[3.6,4]},1.6);h.ver(w('área'),{w:[E[0][1],E[0][2]-.4]},null,.3);h.zoom(w('exacta')+.4);
  h.serieEsp(w('exacta')+.5,w('tienes')+.1,E.slice(1));h.go(w('la'),'[data-p=props]',null,.3);h.zoom(w('lista'),[1000,40,440,700],1.4);h.mueve(w('metros'),'.bo-dl dd:nth-of-type(3)');h.mueve(w('espacio')+.2,'.bo-dl dd:last-of-type',null,1);
  h.zoom(w('Después'));h.herr(w('presiona'),'sel');h.go(w('Acotar')+.2,'#opAu');h.fn(w('Acotar')+.35,()=>p.evaluate(()=>document.querySelector('#dlgBoceto [data-z="0"]').click()));h.mueve(w('cotas'),{w:[5,17.8]});h.mueve(w('ejes'),{w:[-1.3,8]},null,.9);
  h.herr(w('Medir'),'medir');h.go(w('cualquier')+.1,{w:[3.86,9.6]});h.go(w('distancia')+.3,{w:[7.14,9.6]},null,.7);h.zoom(w('distancia'),{w:[5.5,9.4]},1.6)}},
10:{cola:4.5,prepara:h=>h.editor(9,1),linea(h){const{w,p}=h,L=C.az.m,g=q(L,'gabbat'),iv=q(L,'inversor'),pr=q(L,'protecciones'),pe=q(L,'pergola'),es=q(L,'escalerau'),pa=q(L,'panel'),pb=q(L,'panel',1),el=w('eléctrico'),fin=w('protecciones')+1.2;
  h.go(w('nivel')+.1,'#boNivMas');h.go(w('llámalo')+.05,'#boNn',()=>p.fill('#boNn',''),.5);h.cad(w('Azotea'),'Azotea',.45);h.tecla(w('Azotea')+.55,'Enter');h.fn(w('Azotea')+.6,()=>p.focus('#boSt'));
  h.herr(w('pretil')+.05,'cuarto',.4);h.cmd(w('es')-.05,'#0,0',.25);h.cmd(w('otro')+.15,'10,17',.35);h.ajustar(w('contorno')+.7);h.cmd(w('cubo')-.1,'#7.2,1.8',.3);h.cmd(w('escalera')-.05,'2.8,3.7',.25);h.pone(w('sube')+.15,es,{dt:.7});
  h.fn(w('cuarto')-.35,async()=>{await p.evaluate(()=>document.querySelector('#dlgBoceto [data-t=cuarto]').click());await p.focus('#boSt')});h.cmd(w('cuarto')-.1,'#4.7,1.8',.25);h.cmd(el-.1,'2.5,3.7',.3);h.cmd(el+.4,'#3.8,6.9',.15);h.cmd(el+.66,'3.4,4.1',.12);
  h.zoom(w('cada')-.3,{w:[6.5,4]},1.6);h.serieVanos(w('uno')-.3,w('puerta')+.45,C.az.p);h.zoom(w('Traza')-.1);
  h.go(w('Traza')+.05,'#boPn [data-p=bloq]',()=>p.fill('#mbQ',''),.3);h.pone(w('pérgola')+.5,pe,{dt:1.1});h.pone(w('León')+.15,q(L,'jardin4'),{dt:.7});h.pone(w('León')+.55,q(L,'jardin4',1),{dt:.35});
  h.go(w('busca')-.1,'#mbQ',()=>p.fill('#mbQ',''),.25);h.cad(w('panel')-.1,'panel',.25);h.go(w('panel')+.4,'#mbL [data-b=panel]',null,.25);h.op(w('ocho')+.05,'#opNu',8);h.op(w('fila')+.05,'#opSe',.02);h.go(w('dos')-.05,{w:[5,pa[4]]},null,.45);h.go(w('encima')+.1,{w:[5,pb[4]]},null,.45);h.zoom(w('dieciséis')-.1,{w:[5,14]},1.5);h.zoom(w('casi')+.3);
  h.pone(w('gabinetes')+.4,g,{dt:1.4});h.zoom(w('gabinetes')+.6,{w:[5.9,4]},1.7);h.pone(w('inversor')+.35,iv,{dt:1.0});h.pone(w('protecciones')+.5,pr,{dt:.9});h.zoom(fin);
  h.serie(fin,fin+1.6,L.filter(m=>['tinaco','camastro','jardinera'].includes(m[1])));h.serieEsp(fin+1.6,fin+2.8,C.az.e);h.tecla(fin+3,'Escape');h.mueve(fin+3.6,{w:[5,8.8]},null,.5)}},
11:{cola:1.5,prepara:async h=>{await h.editor(10);await h.p.click('[data-p=bloq]')},linea(h){const{w,p}=h,I=C.inst,k=s=>I.filter(m=>m[1]===s);
  const gr=(t,g)=>h.elige(t,'#mbG',g),ficha=(t,b,f)=>h.go(t,`#mbL [data-b=${b}]`,f,.4),pon=(t0,dt,L)=>L.forEach((m,i)=>h.rapido(t0+dt*i,{w:[m[3],m[4]]},dt*.8));
  h.fn(.2,()=>p.fill('#mbQ',''));h.mueve(w('trabaja'),'[data-p=bloq]');gr(w('Eléctrica'),'Eléctrica');ficha(w('colocas')+.1,'luz');pon(w('luminarias')-.1,.13,k('luz'));ficha(w('contactos')-.05,'contacto');pon(w('contactos')+.3,.14,k('contacto'));ficha(w('centro')+.1,'tablero',()=>p.evaluate(()=>opRt.click()));pon(w('carga')+.1,.3,k('tablero'));
  gr(w('Hidrosanitaria'),'Hidrosanitaria');ficha(w('tomas'),'agua');pon(w('agua')+.05,.2,k('agua'));ficha(w('coladeras')+.1,'coladera');pon(w('coladeras')+.5,.2,k('coladera'));
  gr(w('capa',2),'IT y seguridad');ficha(w('puntos')+.05,'wifi');pon(w('WiFi')-.1,.2,k('wifi'));ficha(w('cámaras')-.05,'camara');pon(w('cámaras')+.3,.2,k('camara'));h.fn(w('cámaras')+.72,()=>p.evaluate(()=>document.querySelector('[data-b=nodo]').click()));pon(w('cámaras')+.85,.2,k('nodo'));
  gr(w('cochera')+.05,'Solar');ficha(w('cargador')+0,'cargadorev');h.go(w('auto'),{w:[.1,4.6]},null,.5);h.zoom(w('auto')+.1,{w:[2.5,4]},1.6);h.zoom(w('Apaga'));
  h.go(w('Apaga')+.1,'[data-p=capas]',null,.35);[3,4,5,0].forEach((c,i)=>{if(i<3)h.go(w('capas')+.1+i*.38,capa(c)+' [data-k=on]',null,.28)});h.go(w('necesites')+.5,capa(9)+' [data-k=on]',null,.4);h.go(w('entrega')+.4,capa(8)+' [data-k=on]',null,.4);h.ver(w('equipo'),{w:[4,9]},null,.4);[8,9,3,4,5].forEach((c,i)=>h.rapido(w('suyo')+.35+i*.22,capa(c)+' [data-k=on]',.16))}},
12:{cola:1.5,prepara:h=>h.editor(11),linea(h){const{w,p}=h;
  h.go(w('Lámina')+.1,'#boLam');h.elige(w('hoja')+.1,'#laH','a3');h.elige(w('escala')+.1,'#laE','50');h.ver(w('cabe')+.1,'#laA',null,.5);h.go(w('usar')+.05,'#laI');
  h.zoom(w('Llena'),[880,40,560,620],1.35);h.ver(w('proyecto'),'[data-m=proyecto]');h.texto(w('plano')-.05,'[data-m=titulo]','Planta arquitectónica',.45);h.texto(w('cliente')+.05,'[data-m=cliente]','Familia Ortega',.45);h.texto(w('quién')+.1,'[data-m=dibujo]','Arq. Lucía Méndez',.6);h.zoom(w('descarga')+.3);
  h.go(w('PDF')+.15,'[data-x=pdf]');h.go(w('DXF')+.15,'[data-x=dxf]');h.ver(w('imagen')+.1,'[data-x=png]');h.ver(w('PDF',2)+.2,'[data-x=pdf]');h.mueve(w('todos')+.4,'[data-x=pdf] small',null,.4);h.zoom(w('incluye'),[880,330,560,470],1.4)}},
13:{cola:5,escala:1.6,prepara:h=>h.editor(11),linea(h){const{w,p}=h;
  h.go(w('Usar')+.1,'#boUse');h.go(w('La')+.2,'#fiNext',null,.4);h.go(w('técnica')+.3,'#fiNext',null,.3);h.zoom(w('se'),[340,40,760,470],1.3);[['niveles','Floors'],['recámaras','Beds'],['baños','Baths'],['baño','Half'],['estacionamiento','Parking']].forEach(c=>h.ver(w(c[0])+.1,'#fi'+c[1]));
  h.go(w('Elige')-.25,'#fiPrev',null,.4);h.go(w('Elige')+.1,'#fiPrev',null,.15);h.elige(w('Premium'),'#fiFinish','pre');h.go(w('confirma')-.1,'#fiNext',null,.4);h.go(w('confirma')+.2,'#fiNext',null,.15);h.op(w('medidas')+.15,'#fiFront',12);h.op(w('terreno')+.05,'#fiDepth',26);h.zoom(w('avanza')-.1);
  h.go(w('avanza')+.2,'#fiNext',null,.4);h.go(w('hasta')+.05,'#fiNoFac',null,.3);h.go(w('hasta')+.32,'#fiNext',null,.25);h.go(w('Generar')+.25,'#fiNext',null,.15);h.go(w('boceto')+.1,'#fiGo',null,.4);
  h.go(w('estructura')+.15,'#t-estructura');h.go(w('instalaciones')+.4,'#t-planos');h.go(w('presupuesto')+.2,'#t-costos');h.ver(w('paneles')+.1,'#pPanels',null,.7);h.ver(w('baterías')+.2,'#pBattery',null,.4);h.go(24.6,'#t-planos',null,.7);h.elige(25.5,'#planSheet','A-04');h.fn(25.9,()=>p.evaluate(()=>planOut.scrollIntoView({block:'center'})));h.zoom(26,'#planOut',1.3)}},
14:{cola:6.5,escala:4/3,prepara:async h=>{await h.proyecto()},linea(h){const{w,p}=h,ch=t=>async()=>{const l=p.locator('#fxOpts label',{hasText:t}).first();await l.scrollIntoViewIfNeeded();const b=await l.locator('input').boundingBox();return[b.x+b.width/2,b.y+b.height/2]},pide=(t,s)=>h.ver(t,ch(s),async()=>{const c=p.locator('#fxOpts label',{hasText:s}).locator('input').first();if(!await c.isChecked())await c.check()},.4);
  h.go(w('Mejorar')+.3,'[data-pv-jump=fachada]');h.go(w('Contemporáneo')+.1,'#fxStyles button:has-text("Contemporáneo")');h.elige(w('concreto')+.1,'#fxMat','concreto');h.elige(w('cantera')+.1,'#fxAcc','cantera');pide(w('celosía')+.05,'Celosía');pide(w('pérgola')+.05,'Pérgola');pide(w('jardineras')-.05,'Jardineras');h.fn(w('jardineras')+.3,()=>p.evaluate(()=>fxStage.scrollIntoView({block:'center'})));
  h.go(w('Render')+.35,'[data-pv-jump=r3d]',null,.5);h.go(w('deja')+.1,'#r3dFull');h.go(w('día')+.1,'#r3dHora [data-v=dia]',null,.6);h.go(w('atardecer')+.1,'#r3dHora [data-v=tarde]',null,.4);h.go(w('noche'),'#r3dHora [data-v=noche]',null,.4);h.go(w('con',2)+.1,'#r3dHora [data-v=dia]',null,.3);h.go(w('paneles')-.05,'#r3dViews [data-v=aerea]',null,.3);h.go(w('techando')+.1,'.vf-tog',null,.3);h.go(w('En',2)-.1,'#r3dFull',null,.35);
  h.go(w('Plantas')+.2,'[data-pv=r3p]',null,.35);h.go(w('ves')+.1,'#r3pLevels button:nth-child(1)',null,.4);h.go(w('piso')+.35,'#r3pLevels button:nth-child(2)',null,.4);h.go(w('Recorrido')+.2,'[data-pv-jump=rv]',null,.45);h.go(w('virtual')+.2,'#rvFull',null,.4);
  const ir=(t,r)=>h.ver(t,'#rvRoom',()=>p.evaluate(r=>{const o=[...rvRoom.options].find(o=>o.text.includes(r));if(!o)throw Error('sin '+r);rvRoom.value=o.value;rvRoom.dispatchEvent(new Event('change',{bubbles:true}))},r),.3);
  const nivel=(t,n)=>h.go(t,`#rvLevels button:nth-child(${n})`,null,.4);
  ir(w('caminas')+.1,'Sala');ir(w('cocina')-.1,'Cocina');h.fn(w('subes')-.25,()=>p.evaluate(()=>document.querySelector('#rvLevels button:nth-child(2)').click()));h.fn(w('subes')-.2,()=>p.evaluate(()=>{const r=[...rvRoom.options].find(o=>o.text.includes('Escalera'));rvRoom.value=r.value;rvRoom.dispatchEvent(new Event('change',{bubbles:true}))}));h.go(w('subes')+.1,'#rvStairs [data-dir="1"]',null,.3);
  nivel(w('azotea')+.1,3);ir(w('cuarto')+.1,'Cuarto eléctrico');h.go(30.2,'#rvLevels button:nth-child(3)',null,.6);h.go(30.75,'.vf-tog',null,.35);h.mueve(31.3,{px:[620,560]},null,.45);h.fn(31.35,()=>p.mouse.down());h.mueve(33.6,{px:[800,560]},null,2.4);h.fn(33.65,()=>p.mouse.up())}},
15:{cola:.6,escala:4/3,prepara:async h=>{await h.proyecto();await h.fachada();await h.p.evaluate(()=>scrollTo(0,0));await h.corre(300)},linea(h){const{w,p}=h;
  h.go(w('Guardar')+.1,'#btnSave');h.go(w('Presentar')+.1,'.btn[data-present]');h.go(w('residencia'),'[data-pp=fachada]');h.go(w('medidas')+.1,'[data-pp=laminas]');h.go(w('muebles')+.1,'[data-pp=r3p]',null,.5);h.go(w('planos')+.1,'[data-pp=laminas]',null,.6);
  h.go(w('Recuerda')+.4,'#ppHome');h.fn(w('antes'),async()=>{await p.evaluate(()=>RinovaBoceto.abrir())});h.ver(w('botón')+.4,'#boVid');h.zoom(w('Este')+.4,[130,0,760,360],1.6);h.ver(w('capacitación')+.3,'#boVid',null,.1);h.zoom(w('dentro')+.6)}}
};
