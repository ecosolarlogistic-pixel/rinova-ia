// Qué hace el cursor en cada escena. Los segundos salen de la voz: w('palabra') = instante en que se dice.
const CUADRO='S 83°53\'04" E 14.08\nS 81°37\'55" E 17.18\nS 11°00\'13" W 18.34\nS 12°24\'27" W 25.60\nN 78°41\'24" W 30.59\nN 06°42\'35" E 17.12\nN 13°07\'34" E 15.40\nN 15°31\'27" E 9.34';
// Estado del trazo al empezar una escena: 1 terreno · 2 tres clústers · 3 tres clústers lotificados · 4 con casas
const estado=e=>{const F=FraccMotor,d=F.nuevo();if(e){d.terreno=[[0,0],[300,0],[300,180],[0,180]]}
  if(e>1){F.reparte(d,3,14,1.5);const o=d.clusters.map(c=>c.op);if(e>2){Object.assign(o[0],{tipo:'anillo',f:12,d:22,calle:7,perim:true});Object.assign(o[1],{tipo:'malla',f:10,d:20,perim:false});Object.assign(o[2],{tipo:'malla',f:10,d:20,verde:25,perim:true});d.clusters.forEach(c=>F.lotifica(d,c));F.mete(d,'pts',{k:'acceso',x:98.5,y:174})}}
  if(e>3){[{n:'Casa Encino',w:9,d:14,niv:2,rec:3,ban:2,est:2},{n:'Casa Laurel',w:8,d:12,niv:2,rec:3,ban:2,est:1},{n:'Casa Fresno',w:10,d:13,niv:1,rec:2,ban:2,est:2}].forEach(m=>F.creaModelo(d,F.casaRapida(m)));F.asigna(d,'mezcla')}
  return d};
exports.estado=estado;
exports.ayudas=({p,corre,T,TMP})=>{
  const h={p,L:[],T,corre,TMP};let n=0;
  h.w=(pal,vez=1)=>{const q=T.palabras.filter(x=>x[0].replace(/[.,:;¿?]/g,'')===pal)[vez-1];if(!q)throw Error('No se dice '+pal+' ('+vez+') en la escena '+T.escena);return q[1]};
  const pon=o=>{o.n=n++;h.L.push(o)};
  h.fn=(t,f)=>pon({t,f});h.go=(t,d,f,m)=>pon({t,d,clic:1,f,m});h.ver=(t,d,f,m)=>pon({t,d,ver:1,f,m});h.mueve=(t,d,f,m)=>pon({t,d,f,m});
  h.zoom=(t,cam,z)=>pon({t,cam:cam||1,z});
  h.op=(t,sel,v,m)=>h.go(t,sel,async()=>{await p.fill(sel,String(v));await p.dispatchEvent(sel,'change')},m||.45);
  h.elige=(t,sel,v)=>h.ver(t,sel,()=>p.selectOption(sel,v),.5);
  h.rueda=(t0,t1,n,dy)=>{for(let i=0;i<n;i++)h.fn(t0+(t1-t0)*i/n,()=>p.mouse.wheel(0,dy))};
  h.mundo=(x,y)=>p.evaluate(([x,y])=>{const r=frSt.getBoundingClientRect(),m=frW.getCTM();return[r.x+m.e+x*10*m.a,r.y+m.f+y*10*m.a]},[x,y]);
  h.lote=(k,dx=0,dy=0)=>async()=>h.mundo(...await p.evaluate(([k,dx,dy])=>{const d=Fraccionamientos.doc,l=d.lotes.find(l=>l.num===k),b=FraccMotor.caja([l.p]);return[(b[0]+b[2])/2+dx*(b[2]-b[0])/2,(b[1]+b[3])/2+dy*(b[3]-b[1])/2]},[k,dx,dy]));
  h.punto=async d=>{if(d.w)return h.mundo(...d.w);if(d.px)return d.px;if(typeof d==='function')return d();const l=p.locator(d).filter({visible:true}).first();if(!await l.count())throw Error('no está '+d);await l.scrollIntoViewIfNeeded();const b=await l.boundingBox();return[b.x+b.width/2,b.y+b.height/2]};
  h.rect=async d=>{if(Array.isArray(d))return d;const b=await p.locator(d).filter({visible:true}).first().boundingBox();return[b.x,b.y,b.width,b.height]};
  h.espera=async(sel,max=60)=>{for(let i=0;i<max;i++){if(await p.locator(sel).count()&&await p.locator(sel).first().isVisible())return;await p.clock.runFor(100).catch(()=>{});await new Promise(r=>setTimeout(r,40))}throw Error('no llegó '+sel)};
  h.editor=async(e,paso)=>{await h.espera('#dlgFracc[open]');if(e==null)return;await p.evaluate(`(()=>{const d=(${estado})(${e});document.querySelector('#dlgFracc').close();const E=RinovaEstudio;E.apply({name:'Residencial Los Encinos'});E.project().fracc=d;document.querySelector('.fr-acc').click()})()`);await h.espera('#dlgFracc[open]');await corre(400);if(paso)await p.click(`[data-paso=${paso}]`);await p.evaluate(()=>document.querySelector('#frAv').classList.remove('on'));await corre(200)};
  h.casas=()=>p.evaluate(()=>{const c=(id,n,o)=>({id,code:'RV-02'+n,name:o.name,status:'borrador',stage:'diseno',updated_at:new Date().toISOString(),data:Object.assign({ficha:{ok:true},floors:2,beds:3,baths:2,parking:2,front:10,depth:20},o)});localStorage.setItem('mockdb',JSON.stringify([c('11111111-1111-4111-8111-111111111111',1,{name:'Casa Encino'}),c('22222222-2222-4222-8222-222222222222',2,{name:'Casa Fresno',front:12,depth:22,beds:4,baths:3})]))});
  h.pop=t=>h.fn(t,()=>p.evaluate(()=>document.querySelector('#frAv').classList.remove('on')));
  return h};
const PN=[1080,40,360,770];
exports.escenas={
2:{liga:'#nuevo',cursor:[760,560],prepara:async h=>{const{p}=h;await h.corre(1200);await p.evaluate(()=>{const d=document.querySelector('#dlgFicha');if(d.open)d.close()});await h.corre(200)},linea(h){const{w,p}=h;
  h.ver(w('proyecto')+.5,'#pName');h.zoom(w('junto'),[250,60,560,130],1.7);h.go(w('fraccionamiento')+.35,'.fr-acc',async()=>{await h.espera('#dlgFracc[open]')},.8);h.zoom(w('A')-.3);
  h.ver(w('herramientas'),'#dlgFracc [data-t=terreno]');h.ver(w('trazar')+.2,'#dlgFracc [data-t=cluster]',null,.4);h.ver(w('editar')+.2,'#dlgFracc [data-t=dividir]',null,.4);
  h.zoom(w('cinco')-.2,[1000,60,440,180],1.6);['terreno','clústers','lotes','casas','resumen'].forEach((q,i)=>h.ver(w(q)+.15,`[data-paso=${['terreno','clusters','lotes','casas','resumen'][i]}]`,null,.35));h.zoom(w('Abajo')+.2);
  h.ver(w('línea')+.2,'#frCmd');h.ver(w('3D')+.1,'#fr3d');h.ver(w('láminas')+.2,'#frLam',null,.4);h.ver(w('guardar')+.1,'#frSave',null,.45)}},
3:{cursor:[800,420],prepara:async h=>{await h.editor();await h.p.evaluate(()=>{frTit.value='Residencial Los Encinos';frTit.dispatchEvent(new Event('change',{bubbles:true}))})},linea(h){const{w,p,TMP}=h;
  h.ver(w('terreno')+.3,'[data-paso=terreno]');h.zoom(w('Si')+.4,PN,1.55);h.ver(w('cuadro')+.3,'#teC');h.go(w('pégalo')+.3,'#teC',()=>p.fill('#teC',CUADRO));h.zoom(w('Trazar')-.3);h.go(w('Trazar')+.45,'#teT');
  h.mueve(w('polígono')+.2,{px:[600,400]});h.ver(w('superficie')+.3,'.fr-dl dd',null,.5);h.ver(w('cierra')+.2,'#frAv',null,.6);
  h.go(w('Sube')+.35,'#teUp',async()=>{await p.evaluate(()=>{Fraccionamientos.doc.terreno=[]});await p.setInputFiles('#frFile',TMP+'/croquis.png');for(let i=0;i<30&&!await p.evaluate(()=>!!Fraccionamientos.doc.fondo);i++){await p.clock.runFor(50);await new Promise(r=>setTimeout(r,60))}});
  h.pt=k=>async()=>{const f=await p.evaluate(()=>{const f=Fraccionamientos.doc.fondo;return[f.x,f.y,f.w,f.h]});return h.mundo(f[0]+f[2]*k[0],f[1]+f[3]*k[1])};
  h.go(w('PDF')+.1,h.pt([200/1200,140/800]),null,.5);h.go(w('calca')-.05,h.pt([1000/1200,140/800]),null,.4);h.go(w('encima')+.05,'#caM',()=>p.fill('#caM','80'),.3);h.go(w('escala')-.02,'#caO',null,.35);
  h.fn(w('O')-.1,()=>p.evaluate(()=>{document.querySelector('#dlgFracc [data-t=sel]').click();teQ.click();document.querySelector('#frAv').classList.remove('on')}));h.op(w('trescientos')+.2,'#teF',300);h.op(w('ciento')+.25,'#teD',180,.35);h.go(w('rectángulo')+.05,'#teR')},cola:1},
4:{cursor:[640,420],prepara:h=>h.editor(1,'terreno'),linea(h){const{w,p}=h;
  h.go(w('dos')+.1,'[data-paso=clusters]');h.op(w('clúster',2)+.1,'#clN',1);h.go(w('terreno')+.15,'#clR');h.zoom(w('acomodo')-.3,[1080,60,360,700],1.35);h.go(w('anillos')+.35,'[data-tipo=anillo]');h.go(w('privada')+.35,'[data-tipo=privada]');h.go(w('manzanas')+.35,'[data-tipo=malla]',async()=>{if(!await p.isChecked('#cP'))await p.evaluate(()=>cP.click())});
  h.op(w('doce')+.2,'#cF',12);h.op(w('veinticinco')+.3,'#cD',25);h.op(w('arroyo')+.2,'#cC',8);h.op(w('banqueta')+.1,'#cB',1.5);h.op(w('área')+.05,'#cV',12);h.zoom(w('Generar')-.5);h.go(w('Generar')+.3,'#cG');
  h.mueve(w('numerado')+.1,h.lote(16),null,.8);h.mueve(w('medido')+.3,h.lote(30));h.zoom(w('listo')+.3,[130,120,500,280],1.9);h.zoom(w('calle',3)+.3)}},
5:{cursor:[900,420],prepara:async h=>{await h.editor(1,'clusters');await h.p.fill('#clN','1');await h.p.click('#clR');await h.p.evaluate(()=>{const c=Fraccionamientos.doc.clusters[0];Object.assign(c.op,{tipo:'malla',f:12,d:25,calle:8,verde:12,perim:true})});await h.p.click('#cG');await h.corre(5000);await h.p.evaluate(()=>document.querySelector('#frAv').classList.remove('on'))},linea(h){const{w,p}=h;
  h.op(w('tres')+.1,'#clN',3);h.op(w('avenida')+.2,'#clA',14);h.go(w('repartir')+.2,'#clR');h.mueve(w('iguales'),{w:[45,90]});h.mueve(w('avenidas')+.3,{w:[98,90]},null,.5);h.mueve(w('ellas')+.1,{w:[201,90]},null,.5);
  const cl=(t,i,f)=>h.go(t,`.fr-li li:nth-child(${i}) button`,f,.45),aj=o=>()=>p.evaluate(o=>{const pn=(id,v)=>{const e=document.getElementById(id);if(!e)return;if(e.type==='checkbox'){if(e.checked!==v)e.click();return}e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))};for(const k in o)pn(k,o[k])},o);
  cl(w('primero')+.1,1);h.go(w('anillos')+.15,'[data-tipo=anillo]',aj({cF:12,cD:22,cC:7}));cl(w('segundo')+.1,2);h.go(w('manzanas')+.2,'[data-tipo=malla]',aj({cP:false}));h.op(w('diez')+.05,'#cF',10,.35);h.op(w('veinte')+.1,'#cD',20,.3);cl(w('tercero')+.15,3,aj({cF:10,cD:20}));h.op(w('verde')+.1,'#cV',25,.4);h.go(w('todos')+.05,'#cT',null,.6);
  h.fn(w('También')-.1,()=>p.evaluate(()=>document.querySelector('#frAv').classList.remove('on')));h.mueve(w('También')+.7,{w:[250,70]});h.ver(w('mano')+.1,'#dlgFracc [data-t=cluster]');
  h.go(w('punto',1)+.5,'#dlgFracc [data-t=cluster]',null,.2);h.mueve(w('la',2)+.1,{w:[10,165]},()=>p.evaluate(()=>0),.5);h.fn(w('herramienta')+.9,()=>p.keyboard.press('Escape'))},cola:.8},
6:{cursor:[900,420],prepara:h=>h.editor(3,'lotes'),linea(h){const{w,p}=h;const Z=(t,z)=>h.zoom(t,z?[380,300,500,250]:null,z||1);
  h.go(w('uno')+.2,h.lote(45),null,.8);h.ver(w('frente',1)+.1,'.fr-dl dd:nth-of-type(1)',null,.5);h.ver(w('fondo',1)+.15,'.fr-dl dd:nth-of-type(2)',null,.3);h.ver(w('superficie')+.2,'.fr-dl dd:nth-of-type(3)',null,.3);
  h.fn(w('eliges')-.4,()=>p.keyboard.down('Shift'));h.go(w('dos')+.05,h.lote(46),()=>p.keyboard.up('Shift'),.7);h.go(w('unes')+.35,'#loU',null,.6);h.go(w('Dividir')+.1,'#dlgFracc [data-t=dividir]',null,.6);h.go(w('trazas')+.25,h.lote(31,0,-1.02),null,.35);h.go(w('línea')+.35,h.lote(31,0,1.02),null,.35);
  h.go(w('lo')+.0,'#dlgFracc [data-t=sel]',null,.5);h.go(w('jardín')+.05,h.lote(36),null,.6);h.go(w('área')+.1,'#loV',null,.6);
  h.ver(w('Calle')+.1,'#dlgFracc [data-t=via]',null,.5);h.ver(w('Área')+.05,'#dlgFracc [data-t=area]',null,.3);h.go(w('agregas')+.1,'#dlgFracc [data-t=acceso]',null,.3);h.go(w('donaciones')+.3,{w:[201.5,174]},null,.8);h.go(w('amenidades')+.3,'#dlgFracc [data-t=sel]',null,.6);
  h.ver(w('restricciones')+.3,'#reF',null,.8);h.zoom(w('restricciones')+.1,PN,1.5);h.op(w('frente',2)+.1,'#reF',4);h.op(w('lados')+.1,'#reL',0);h.op(w('fondo',2)+.1,'#reB',2);h.zoom(w('casa')+.3)},cola:.6},
7:{cursor:[800,420],prepara:h=>h.editor(3,'lotes'),linea(h){const{w,p}=h;
  h.ver(w('agrupa')+.1,'.fr-ti li:nth-child(1) button');h.zoom(w('herramienta')+.2,PN,1.45);h.ver(w('tamaño'),'.fr-ti li:nth-child(3) button',null,.5);h.zoom(w('Diseñar')+.1);
  h.go(w('Diseñar')+.4,'[data-dis="1"]',async()=>{for(let i=0;i<80&&!/#nuevo/.test(p.url());i++){await p.clock.runFor(100).catch(()=>{});await new Promise(r=>setTimeout(r,60))}await h.espera('#dlgFicha[open]')},.7);
  h.go(w('nuevo')+.1,'#fiNext',null,.5);h.go(w('con',1)+.12,'#fiNext',null,.2);h.zoom(w('con',1)+.1,[340,150,760,430],1.35);h.ver(w('frente')+.2,'#fiFront',null,.4);h.ver(w('fondo')+.15,'#fiDepth',null,.3);h.zoom(w('Ahí'));h.ver(w('ficha')+.3,'#fiSteps');h.ver(w('Crear')+.3,'#fiBoceto');h.ver(w('planos')+.2,'#fiSteps li:nth-child(5)');
  h.fn(w('Cuando')-.15,async()=>{await p.evaluate(()=>{const E=RinovaEstudio;E.apply({ficha:{ok:true},floors:2,beds:3,baths:2,halfBaths:1,parking:2});dlgFicha.close();E.refresh();scrollTo(0,0)});await h.corre(600)});
  h.go(w('Enviar')+.4,'.fr-ban [data-fracc-enviar]',()=>h.espera('#dlgFrEnv[open]'),.9);h.go(w('cuál')+.1,'#dlgFrEnv li button',async()=>{for(let i=0;i<80&&!/casa=/.test(p.url());i++){await p.clock.runFor(100).catch(()=>{});await new Promise(r=>setTimeout(r,60))}await h.espera('#dlgFracc[open]');await h.espera('.fr-mo li')},.6);
  h.ver(w('modelo')+.2,'.fr-mt',null,.6);h.mueve(w('colocada')+.2,h.lote(66),null,.6);h.zoom(w('colocada')+.1,[800,170,290,300],1.7)},cola:1.6},
8:{cursor:[700,420],prepara:async h=>{await h.casas();await h.editor(3,'lotes')},linea(h){const{w,p}=h;
  h.go(w('cuatro')+.05,'[data-paso=casas]');h.go(w('mis')+.15,'#caL',async()=>{for(let i=0;i<40&&!await p.locator('[data-pr]').count();i++){await p.clock.runFor(50);await new Promise(r=>setTimeout(r,30))}});h.ver(w('proyectos')+.2,'.fr-pr li:nth-child(1)');
  const tr=n=>async()=>{for(let i=0;i<60&&await p.locator('.fr-mo li').count()<n;i++){await p.clock.runFor(50);await new Promise(r=>setTimeout(r,40))}};
  h.go(w('Traer')+.15,'.fr-pr li:nth-child(1) button',tr(1));h.go(w('agregan')+.1,'.fr-pr li:nth-child(2) button',tr(2),.4);
  h.ver(w('Casa')+.2,'#raN',null,.6);h.zoom(w('Casa')+.1,PN,1.4);h.op(w('nombre')+.1,'#raN','Casa Laurel');h.op(w('frente')+.1,'#raW',9);h.op(w('fondo')+.05,'#raD',12,.4);h.op(w('niveles')+.1,'#raV',1);h.go(w('Dale')-.25,'#raG',null,.4);h.zoom(w('Dale')+.2);
  h.ver(w('color')+.3,'.fr-mo li:nth-child(1) input[type=color]',()=>p.evaluate(()=>{const e=document.querySelector('.fr-mo li:nth-child(1) input[type=color]');e.value='#c96f4a';e.dispatchEvent(new Event('change',{bubbles:true}))}));
  h.go(w('mezcla')+.05,'.fr-mo li:nth-child(1) [data-mp]',async()=>{await p.fill('.fr-mo li:nth-child(1) [data-mp]','60');await p.dispatchEvent('.fr-mo li:nth-child(1) [data-mp]','change')});h.go(w('Repartir')+.3,'#caR');h.fn(w('Repartir')+.4,()=>p.selectOption('#opCo','modelo'));
  h.mueve(w('alternan')-.1,h.lote(28));h.mueve(w('ninguno')+.4,h.lote(20));h.zoom(w('Los')+.2,[620,120,470,420],1.5);h.zoom(w('cabe')+.1)},cola:.8},
9:{escala:4/3,cursor:[620,420],prepara:h=>h.editor(4,'casas'),linea(h){const{w,p}=h;
  h.go(w('Vista')+.35,'#fr3d',async()=>{for(let i=0;i<200&&!await p.evaluate(()=>window.Fracc3D&&!!document.querySelector('.fr-lz')&&!!Fracc3D.vista({}));i++){await p.clock.runFor(50);await new Promise(r=>setTimeout(r,60))}await h.corre(200)},.8);
  h.mueve(w('calles',1)+.2,{px:[520,440]});h.mueve(w('parques'),{px:[950,360]});h.mueve(w('casa')+.2,{px:[700,330]});h.go(w('Gira')+.15,'[data-a=giro]',null,.5);h.mueve(w('acércate')-.4,{px:[720,400]});h.rueda(w('acércate')-.3,w('acércate')+1.1,30,-32);
  h.go(w('atardecer')+.3,'[data-h=tarde]');h.go(w('noche')+.2,'[data-h=noche]');h.go(w('Con')+.05,'[data-h=dia]',null,.5);h.go(w('calles',2)+.1,'[data-a=pasa]',null,.5);h.ver(w('descargar')+.3,'[data-a=foto]',null,.7)},cola:.3},
10:{cursor:[620,420],prepara:h=>h.editor(4,'casas'),linea(h){const{w,p}=h;
  h.go(w('cinco')+.1,'[data-paso=resumen]');h.zoom(w('hace')+.2,PN,1.45);['vendible','vialidad','banquetas','verdes'].forEach((q,i)=>h.ver(w(q)+.15,`.fr-tb tbody tr:nth-child(${[1,3,4,2][i]}) td`,null,.4));h.ver(w('modelo')-.1,'.bo-ed:nth-of-type(4) .fr-tb td',null,.5);h.zoom(w('En')-.1);
  h.go(w('Lámina')+.25,'#frLam',null,.6);h.mueve(w('escala')-.2,{px:[520,430]});h.zoom(w('escala'),[690,60,400,300],1.8);h.mueve(w('cuadro')+.2,{px:[1000,240]});h.zoom(w('Descárgalo')+.1);
  h.ver(w('PDF')+.2,'[data-x=pdf]');h.ver(w('AutoCAD')-.1,'[data-x=dxf]');h.ver(w('Excel')+.2,'[data-x=xlsx]');h.ver(w('imagen')+.2,'[data-x=png]',null,.5)},cola:.6},
11:{cursor:[620,420],prepara:h=>h.editor(),linea(h){const{w,p}=h;
  h.ver(w('uno',2)+.1,'[data-paso=terreno]');h.go(w('ejemplo')+.15,'#teEx',async()=>{for(let i=0;i<60&&!await p.evaluate(()=>Fraccionamientos.doc.lotes.length>200);i++){await p.clock.runFor(50);await new Promise(r=>setTimeout(r,50))}},.6);h.mueve(w('real')+.2,{w:[330,120]});h.rueda(w('doscientos'),w('explorarlo')+.4,24,-34);h.mueve(w('modificarlo')+.4,{w:[380,130]});h.fn(w('Cuando')+.1,()=>p.evaluate(()=>document.querySelector('#dlgFracc [data-z="0"]').click()));
  h.go(w('Guardar')+.25,'#frSave');h.mueve(w('municipio'),{px:[560,330]});h.ver(w('botón')+.4,'#frVid');h.zoom(w('Este')+.3,[620,0,820,300],1.6);h.zoom(w('capacitación')+.6)},cola:1.6}
};
