// Fondo 3D del comercial «Crear fraccionamiento»: el conjunto de ejemplo de la plataforma se arma por etapas.
// Uso: node toma-fraccionamiento.js 1080x1920 [desde hasta paso]   → cuadros/v3-1080x1920/00000.jpg …
const E=require('./escena.js'),fs=require('fs');const [W,H]=process.argv[2].split('x').map(Number),de=+(process.argv[3]||0),a=+(process.argv[4]||40.4),paso=+(process.argv[5]||1);
(async()=>{const {p,err,fin}=await E.abre(W,H,'/app.html#fraccionamiento');await p.waitForSelector('#dlgFracc[open]');
await p.evaluate(()=>document.querySelector('[data-paso=terreno]').click());await p.click('#teEx');await p.waitForFunction(()=>Fraccionamientos.doc.lotes.length>200);
await p.evaluate(async()=>{
  const D=JSON.parse(JSON.stringify(Fraccionamientos.doc)),F=FraccMotor,cl=o=>JSON.parse(JSON.stringify(o));Fraccionamientos.cerrar();
  const caja=document.createElement('div');document.body.append(caja);
  const abre=async d=>{Fracc3D.cerrar();await Fracc3D.abrir(caja,d,F.capasDe(d),()=>{});const c=caja.querySelector('.fr-lz');c.classList.add('__lz');await new Promise(r=>setTimeout(r,250));const r=CTL.R['fr-lz'];Fracc3D.vista({});r.raiz=r.esc.children.find(o=>o.type==='Group');return r};
  // Etapas del trazo: terreno · calles · lotes · casas
  const A=cl(D);A.clusters=[];A.vias=[];A.lotes=[];A.areas=[];A.pts=[];const C=cl(D);C.lotes.forEach(l=>delete l.m);
  const G=[];let agua;for(const d of[A,C]){const r=await abre(d);G.push(r.raiz.children[0].geometry.clone());}
  const r=await abre(D),R=r.raiz,T=THREE,S=R.children[0];
  // Etapa «calles»: el mismo trazo con los lotes todavía del color del terreno
  const calle=G[1].clone(),kc=calle.attributes.color,deja=['#5B6068','#C6C4BD','#E1DFD8','#E8E2C8','#93A56B'].map(h=>new T.Color(h)),pas=new T.Color('#A8B87C');
  for(let i=0;i<kc.count;i++)if(!deja.some(c=>Math.abs(c.r-kc.getX(i))+Math.abs(c.g-kc.getY(i))+Math.abs(c.b-kc.getZ(i))<.012))kc.setXYZ(i,pas.r,pas.g,pas.b);
  G.splice(1,0,calle);G.push(S.geometry);agua=R.children[1];window.V3={r,D};
  const zona=[0,0],mats=[],b=F.caja([D.terreno]),O=[(b[0]+b[2])/2,(b[1]+b[3])/2];
  const revela=(m)=>{const n=m.clone(),u={uA:{value:0},uB:{value:-1},uC:{value:new T.Vector2(...zona)}};n.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader='varying vec3 vW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vW=(modelMatrix*vec4(position,1.)).xyz;');s.fragmentShader='uniform float uA,uB;uniform vec2 uC;varying vec3 vW;\n'+s.fragmentShader.replace('void main() {','void main() { float dR=distance(vW.xz,uC); if(dR>uA||dR<uB) discard;').replace('#include <opaque_fragment>','outgoingLight+=vec3(1.6,1.05,.25)*(smoothstep(uA-7.,uA,dR)*step(uA,1e4)); \n#include <opaque_fragment>')};n.customProgramCacheKey=()=>'rev';n.u=u;return n},sombraDe=u=>{const m=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader='varying vec3 vW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vW=(modelMatrix*vec4(position,1.)).xyz;');s.fragmentShader='uniform float uA;uniform vec2 uC;varying vec3 vW;\n'+s.fragmentShader.replace('void main() {','void main() { if(distance(vW.xz,uC)>uA) discard;')};return m};
  const capas=G.map((g,i)=>{const m=revela(S.material),o=new T.Mesh(g,m);o.receiveShadow=true;o.castShadow=i===3;if(i===3)o.customDepthMaterial=sombraDe(m.u);R.add(o);return m});S.visible=false;const mA=revela(agua.material);agua.material=mA;
  // Casas, autos, árboles y faroles crecen por oleadas
  const inst=R.children.filter(o=>o.isInstancedMesh),casas=[],verde=[],mz=new T.Matrix4(),v=new T.Vector3();
  inst.forEach(o=>{const n=o.instanceMatrix.array.slice(),k=o.geometry.type;o.base=n;const t=o.material===inst.find(x=>x.geometry.type==='IcosahedronGeometry').material||o.geometry.type==='CylinderGeometry';o.tipo=t?'arbol':'casa';o.frustumCulled=false});
  const reb=x=>x<=0?0:x>=1?1:1+2.2*Math.pow(x-1,3)+1.2*Math.pow(x-1,2);
  const crece=(tipo,rad,ancho)=>inst.forEach(o=>{if(o.tipo!==tipo)return;const A=o.instanceMatrix.array,B=o.base;for(let i=0;i<o.count;i++){const j=i*16,d=Math.hypot(B[j+12]-zona[0],B[j+14]-zona[1]),k=Math.max(.0001,reb((rad-d)/ancho));for(let q=0;q<12;q++)A[j+q]=B[j+q]*(tipo==='casa'&&q>=4&&q<8||tipo==='arbol'?k:1);if(tipo==='casa'&&k<.01)for(let q=0;q<12;q++)A[j+q]=0;A[j+13]=B[j+13]*(tipo==='arbol'?k:1)}o.instanceMatrix.needsUpdate=true});
  // Contorno dorado del terreno
  const curva=new T.CurvePath();const Q=D.terreno.map(q=>new T.Vector3(q[0]-O[0],1.2,q[1]-O[1]));Q.push(Q[0]);for(let i=1;i<Q.length;i++)curva.add(new T.LineCurve3(Q[i-1],Q[i]));
  const oro=new T.MeshBasicMaterial({color:'#FFC93C',toneMapped:false}),tubo=new T.Mesh(new T.TubeGeometry(curva,1400,1.5,6,false),oro);tubo.frustumCulled=false;R.add(tubo);const nT=tubo.geometry.index.count;
  // Números de lote
  const at=document.createElement('canvas');at.width=at.height=2048;const g=at.getContext('2d');g.textAlign='center';g.textBaseline='middle';const cs=136,N=[];await document.fonts.load('800 50px Montserrat');
  const tx=new T.CanvasTexture(at);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=8;const mN=new T.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false,toneMapped:false});
  D.lotes.forEach((l,i)=>{const cx=i%15,cy=Math.floor(i/15),x=cx*cs+cs/2,y=cy*cs+cs/2;g.fillStyle='#0B0F17';g.beginPath();g.arc(x,y,62,0,7);g.fill();g.lineWidth=7;g.strokeStyle='#E6C65C';g.stroke();g.fillStyle='#fff';g.font='800 56px Montserrat';g.fillText(l.num,x,y+4);
    const q=new T.PlaneGeometry(1,1);const uv=q.attributes.uv;for(let k=0;k<4;k++)uv.setXY(k,(cx+uv.getX(k))*cs/2048,1-(cy+1-uv.getY(k))*cs/2048);q.rotateX(-Math.PI/2);const m=new T.Mesh(q,mN),c=F.interior(l.p).q;m.position.set(c[0]-O[0],2.5,c[1]-O[1]);m.d=Math.hypot(m.position.x,m.position.z);R.add(m);N.push(m)});
  // Calle para el recorrido a pie: la recta larga con más casas a los lados
  // Calle para bajar a pie: entra entre los lotes 42 y 43 y avanza hacia el lago
  const cen=n=>{const c=F.centro(D.lotes.find(l=>l.num===n).p);return[c[0]-O[0],c[1]-O[1]]},med=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],cA=med(cen(42),cen(43)),cB=med(cen(65),cen(64)),cL=F.dist(cA,cB),cd=[(cB[0]-cA[0])/cL,(cB[1]-cA[1])/cL],en=s=>[cA[0]+cd[0]*s,cA[1]+cd[1]*s];V3.cal=[cA,cB,cL];
  // Linderos de cada lote
  const lp=[],franja=(a,b,w)=>{const d=F.dist(a,b)||1,n=[-(b[1]-a[1])/d*w,(b[0]-a[0])/d*w];[[a,1],[b,1],[b,-1],[a,1],[b,-1],[a,-1]].forEach(([q,k])=>lp.push(q[0]-O[0]+n[0]*k,.24,q[1]-O[1]+n[1]*k))};D.lotes.forEach(l=>l.p.forEach((q,i)=>franja(q,l.p[(i+1)%l.p.length],.32)));
  const gl=new T.BufferGeometry();gl.setAttribute('position',new T.Float32BufferAttribute(lp,3));const mL=revela(new T.MeshBasicMaterial({color:'#7A5E1E',side:T.DoubleSide}));R.add(new T.Mesh(gl,mL));
  const cam=new T.PerspectiveCamera(58,innerWidth/innerHeight,.3,6000);const an=innerWidth>innerHeight,kr=an?.62:1;let hora='';
  const {s,fuera,mix}=CTL,INF=1e6;
  V3.cuadro=t=>{let h='dia',q,propia=null,rB=-1,rC=-1,rD=-1,lin=1,num=0,cs=-1,ar=-1;
    const e=(a,b)=>s(a,b,t);
    if(t<4.25){const k=t/4.25;q={r:mix(430,300,fuera(0,4.6,t)),el:mix(.13,.55,e(.4,4.2)),az:.2+.35*k,x:0,z:0};lin=e(1.3,3.7);h='tarde'}
    else if(t<7.42){const k=(t-4.25)/3.17;q={r:mix(430,350,k),el:mix(.95,.78,k),az:.5+.35*k,x:0,z:0};rB=mix(0,520,Math.pow(k,1.25)*1.12)}
    else if(t<10.03){const k=(t-7.42)/2.6;q={r:mix(300,235,k),el:mix(.8,.72,k),az:.85+.3*k,x:0,z:0};rB=INF;rC=520*Math.pow(k,1.1)*1.1;ar=rC-60;num=rC-25}
    else if(t<13.18){const k=(t-10.03)/3.15;q={r:mix(150,95,k),el:mix(.95,.7,k),az:1.3+.25*k,x:70,z:60};rB=rC=INF;ar=INF;num=INF}
    else if(t<16.4){const k=(t-13.18)/3.2;q={r:mix(150,260,k),el:mix(.34,.5,k),az:.35+.75*k,x:0,z:20*(1-k)};rB=rC=INF;ar=INF;rD=420*Math.pow(k,1.15)*1.05;cs=rD+10}
    else if(t<17.72){const k=(t-16.4)/1.32;q={r:mix(520,430,k),el:mix(.62,.52,k),az:.9+.25*k,x:-120,z:0}}
    else if(t<19.8){const k=(t-17.72)/2.08,b0=1-fuera(0,.6,k),s0=mix(-46,cL*.45,k),A=en(s0),B=en(s0+22),d0=F.dist(A,B)||1,d=[(B[0]-A[0])/d0,(B[1]-A[1])/d0];
      q={r:95,el:.6,az:.5,x:A[0]+d[0]*30,z:A[1]+d[1]*30};cam.position.set(A[0]-d[0]*50*b0,3.4+75*b0,A[1]-d[1]*50*b0);cam.lookAt(B[0],3.9,B[1]);propia=cam;h='tarde'}
    else if(t<22.95){const k=(t-19.8)/3.15;q={r:mix(150,215,k),el:mix(.24,.44,k),az:1.75+.4*k,x:0,z:10};h='noche'}
    else if(t<27.84){const k=(t-22.95)/4.9;q={r:300,el:.7,az:2.2+.25*k,x:0,z:0};h='tarde'}
    else if(t<31.76){const k=(t-27.84)/3.92,j=e(28.9,31);q={r:mix(330,250,k),el:.5,az:-.5+.55*k,x:0,z:0};rB=rC=520*j;ar=rC;rD=520*j;cs=rD}
    else{const k=(t-31.76)/8.7;q={r:mix(250,205,k),el:mix(.4,.48,k),az:.1+.5*k,x:0,z:0};h=t<34.27?'tarde':'noche'}
    const todo=t>=16.4&&(t<27.84||t>=31.76);if(todo){rB=rC=rD=cs=ar=INF;}
    capas[0].u.uA.value=INF;capas[0].u.uB.value=rB;capas[1].u.uA.value=rB;capas[1].u.uB.value=rC;capas[2].u.uA.value=rC;capas[2].u.uB.value=rD;capas[3].u.uA.value=rD;mA.u.uA.value=Math.max(rB,rC,rD);mL.u.uA.value=rC;mL.u.uB.value=rD;
    crece('casa',cs,45);crece('arbol',ar,40);tubo.visible=t<13.18||(!todo&&t>27);tubo.geometry.setDrawRange(0,Math.floor(nT*lin/18)*18);
    N.forEach(m=>{const k=reb((num-m.d)/40)*(t>=10.03&&t<13.18?.62:1);m.visible=k>0;m.scale.setScalar(Math.max(.001,k*13));m.rotation.y=q.az});
    r.esc.traverse(o=>{if(o.isDirectionalLight&&!todo)o.shadow.needsUpdate=true});if(h!==hora){q.hora=hora=h}
    q.r*=kr;CTL.manual&&(CTL.real=false);Fracc3D.vista(q);const lz=r.esc.children.find(o=>o.isDirectionalLight),ci=r.esc.children.find(o=>o.isHemisphereLight);if(q.hora){lz.b=lz.intensity;ci.b=ci.intensity}const K={dia:[1,1,1.12],tarde:[1.7,2.1,1.35],noche:[1.35,1.2,1.4]}[hora];lz.intensity=lz.b*K[0];ci.intensity=ci.b*K[1];r.toneMappingExposure=K[2];r.esc.fog.near=propia?80:q.r*1.5;r.esc.fog.far=propia?900:q.r*6.5;return propia};
  await CTL.toma()});
console.log('listo',JSON.stringify(await p.evaluate(()=>V3.cal)));const t0=Date.now(),dir='v3-'+W+'x'+H;let n=0;
for(let i=Math.round(de*30);i<a*30;i+=paso){await p.evaluate(async([i,u])=>{const c=V3.cuadro(i/30);await CTL.foto(V3.r,c,u)},[i,dir+'/'+String(i).padStart(5,'0')+'.jpg']);n++;if(n%100===0)console.log(i,Date.now()-t0)}
console.log(n,'cuadros',Date.now()-t0,'ms',err.slice(0,3));await fin()})().catch(e=>{console.error(e);process.exit(1)});
