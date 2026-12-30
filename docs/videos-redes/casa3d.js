// Dentro de la página: la casa de muestra en los tres motores de la plataforma (render, plantas 3D y recorrido) más el trazo del boceto en el espacio.
window.CASA=(function(){
  const T=THREE,W=innerWidth,H=innerHeight,an=W>H,{mix,s:suave,fuera}=CTL,NAVY='#0B0F17',ORO='#E6C65C';
  const lz=document.createElement('canvas');lz.width=W;lz.height=H;const g=lz.getContext('2d',{alpha:false});
  const cam=new T.PerspectiveCamera(50,W/H,.1,900);
  const espera=ms=>new Promise(r=>setTimeout(r,ms));
  const real=(r,c)=>{CTL.real=true;r.render(r.esc,c);CTL.real=false;return r.domElement};
  const pon=(el,a)=>{g.globalAlpha=a==null?1:a;g.drawImage(el,0,0,W,H);g.globalAlpha=1};
  const tam=r=>{if(r.listo!==W){r.setPixelRatio(1);r.setSize(W,H,false);r.listo=W}};
  const cinta=(P,a,b,w)=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])||1,u=[(b[0]-a[0])/d,(b[1]-a[1])/d,(b[2]-a[2])/d];for(const n of Math.abs(u[1])>.9?[[1,0,0],[0,0,1]]:[[-u[2],0,u[0]],[0,1,0]]){const q=n.map(v=>v*w);[[a,1],[b,1],[b,-1],[a,1],[b,-1],[a,-1]].forEach(([p,k])=>P.push(p[0]+q[0]*k,p[1]+q[1]*k,p[2]+q[2]*k))}};
  /* ---- Exterior ---- */
  const X={hora:''};
  async function hora(h){if(X.hora===h)return;X.hora=h;CTL.r3d.setHora(h);await espera(30);
    const r=CTL.R.r3dCanvas,R=r.esc.children.find(o=>o.type==='Group');X.r=r;X.R=R;X.P=X.P||new T.Plane(new T.Vector3(0,-1,0),99);r.localClippingEnabled=true;X.suelo=[];X.masa=[];const P=[],b=new T.Box3(),e=new T.Vector3();
    R.updateMatrixWorld(true);R.children.slice().forEach(o=>{if(!o.isMesh)return;b.setFromObject(o);b.getSize(e);const chico=e.x<13&&e.z<20;if(o.geometry.type==='PlaneGeometry'||b.max.y<.3||!chico||e.x>25){X.suelo.push(o);return}
      const fuera=b.min.z>9.6||Math.abs((b.min.x+b.max.x)/2)>5.4;if(fuera){X.suelo.push(o);return}
      X.masa.push(o);[].concat(o.material).forEach(m=>{m.clippingPlanes=[X.P];m.needsUpdate=true});
      if(o.geometry.type==='BoxGeometry'){const E=new T.EdgesGeometry(o.geometry),a=E.attributes.position,v=new T.Vector3(),q=[];for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);q.push([v.x,v.y,v.z])}for(let i=0;i<q.length;i+=2)cinta(P,q[i],q[i+1],.014)}});
    const G=new T.BufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(P,3));if(X.L)r.esc.remove(X.L,X.G,X.B);
    X.L=new T.Mesh(G,new T.MeshBasicMaterial({color:'#F2C94C',side:T.DoubleSide,transparent:true,toneMapped:false,blending:T.AdditiveBlending,depthWrite:false,fog:false}));
    X.G=new T.GridHelper(80,80,'#6b5a24','#1d2738');X.G.position.y=.01;X.G.material.fog=true;X.B=new T.Mesh(new T.PlaneGeometry(10.8,17.8),new T.MeshBasicMaterial({color:'#FFD25A',transparent:true,opacity:.22,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));X.B.rotation.x=-Math.PI/2;r.esc.add(X.L,X.G,X.B);X.fondo=r.esc.background;X.fog=r.esc.fog;X.nF=new T.Fog(NAVY,26,70);X.nC=new T.Color(NAVY)}
  // o: {az,el,r,c,fov} o {pos,mira}; alto = altura ya construida; luz 0..1 = del plano oscuro al mundo real; lin = brillo de las aristas; sx = ancho
  function ext(o){const r=X.r;tam(r);cam.fov=o.fov||(an?38:52);cam.near=.2;cam.far=900;cam.updateProjectionMatrix();if(o.pos){cam.position.set(...o.pos);cam.lookAt(...o.mira)}else CTL.orb(cam,o.c||[0,3.6,0],o.az,o.el,o.r*(an?.86:1));
    const luz=o.luz==null?1:o.luz,lin=o.lin||0;X.P.constant=o.alto==null?99:o.alto;X.R.scale.x=o.sx||1;X.L.scale.x=o.sx||1;X.L.visible=lin>.01;X.L.material.opacity=lin;X.B.visible=o.alto!=null&&o.alto>.05&&o.alto<9.9;X.B.position.y=o.alto||0;
    g.fillStyle=NAVY;g.fillRect(0,0,W,H);if(luz<1){X.suelo.forEach(m=>m.visible=false);X.G.visible=true;r.esc.background=X.nC;r.esc.fog=X.nF;pon(real(r,cam))}
    if(luz>0){X.suelo.forEach(m=>m.visible=true);X.G.visible=false;r.esc.background=X.fondo;r.esc.fog=X.fog;pon(real(r,cam),luz)}return cam}
  /* ---- Trazo del boceto como líneas en el espacio (coordenadas de las plantas 3D) ---- */
  const Q={};
  function trazo(doc){const M=BocetoMotor,col=new T.Color(),grupo=new T.Group();
    const tx=(s,h,c)=>{const k=document.createElement('canvas'),q=k.getContext('2d');q.font='700 64px Montserrat';const w=Math.ceil(q.measureText(s).width)+20;k.width=w;k.height=84;q.font='700 64px Montserrat';q.fillStyle=c;q.textBaseline='middle';q.textAlign='center';q.fillText(s,w/2,44);const t=new T.CanvasTexture(k);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;const m=new T.Mesh(new T.PlaneGeometry(h*w/84,h),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,toneMapped:false,fog:false}));m.rotation.x=-Math.PI/2;return m};
    for(const lv of[0,1]){const N=Q[lv]={g:new T.Group(),p:{}};grupo.add(N.g);const E=M.deNivel(doc,lv).filter(e=>!/INST|ELEC|HIDRO|IT/.test(e.l||'')),tipo={muros:e=>e.t==='wall',vanos:e=>e.t==='door'||e.t==='win',muebles:e=>e.t==='sym',cotas:e=>e.t==='dim',textos:e=>e.t==='room'};
      for(const k in tipo){let L=E.filter(tipo[k]);const P=[],C=[],F=[],txt=[];
        if(k==='vanos'||k==='muebles')L.sort((a,b)=>b.y-a.y);
        const prim=k==='muros'?M.primitivas(doc,E.filter(e=>e.t==='wall'||tipo.vanos(e)),{luz:false,todos:E}).filter((p,i,A)=>p.k==='p'):M.primitivas(doc,L,{luz:false,todos:E});
        const muroSolo=k==='muros'?M.primitivas(doc,E.filter(e=>e.t==='wall'||tipo.vanos(e)),{luz:false,todos:E}).slice(0,-M.primitivas(doc,E.filter(tipo.vanos),{luz:false,todos:E}).length||undefined):prim;
        if(k==='muros')muroSolo.sort((a,b)=>{const o=p=>p.k==='p'?Math.hypot(p.d[0][1]*.6,p.d[0][2]):99;return o(a)-o(b)});
        muroSolo.forEach(p=>{if(p.k==='t'){const m=tx(p.s,p.h*(k==='textos'?1.35:1.5),k==='textos'?(/m²/.test(p.s)?'#C0C6D4':'#FFFFFF'):'#8FD3FF');const u=[p.x+.075,17.075+p.y];m.position.set(u[0],.04,u[1]);m.rotation.z=-(p.rot||0);txt.push(m);return}
          let pts=[];if(p.k==='c')for(let i=0;i<=20;i++)pts.push([p.x+p.r*Math.cos(i*Math.PI/10),p.y+p.r*Math.sin(i*Math.PI/10)]);else{let u;p.d.forEach(c=>{if(c[0]==='Z')pts.push(pts[0]);else if(c[0]==='C'){for(let i=1;i<=8;i++){const t=i/8,z=1-t;pts.push([z*z*z*u[0]+3*z*z*t*c[1]+3*z*t*t*c[3]+t*t*t*c[5],z*z*z*u[1]+3*z*z*t*c[2]+3*z*t*t*c[4]+t*t*t*c[6]])}}else pts.push([c[1],c[2]]);u=pts[pts.length-1]})}
          if(!p.s&&p.f){const q=pts.map(a=>[a[0]+.075,.015,17.075+a[1]]);for(let i=1;i<q.length-2;i++)F.push(...q[0],...q[i],...q[i+1]);return}
          col.set(k==='muros'?'#FFFFFF':p.s||'#fff');const w=k==='muros'?.035:k==='vanos'?.028:.017;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<1e-4)continue;const n=Math.max(1,Math.ceil(d/.3));for(let j=0;j<n;j++){const x=[a[0]+(b[0]-a[0])*j/n+.075,.03,17.075+a[1]+(b[1]-a[1])*j/n],y=[a[0]+(b[0]-a[0])*(j+1)/n+.075,.03,17.075+a[1]+(b[1]-a[1])*(j+1)/n];const q=[-(y[2]-x[2]),0,y[0]-x[0]],l=Math.hypot(q[0],q[2]);const z=[q[0]/l*w,0,q[2]/l*w];[[x,1],[y,1],[y,-1],[x,1],[y,-1],[x,-1]].forEach(([v,s])=>{P.push(v[0]+z[0]*s,.03,v[2]+z[2]*s);C.push(col.r,col.g,col.b)})}}});
        const G=new T.BufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(P,3));G.setAttribute('color',new T.Float32BufferAttribute(C,3));const m=new T.Mesh(G,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,toneMapped:false,depthWrite:false,fog:false}));m.frustumCulled=false;N.g.add(m);txt.forEach(x=>N.g.add(x));let f=null;
        if(F.length){const Y=new T.BufferGeometry();Y.setAttribute('position',new T.Float32BufferAttribute(F,3));f=new T.Mesh(Y,new T.MeshBasicMaterial({color:'#3A465C',side:T.DoubleSide,transparent:true,toneMapped:false,depthWrite:false,fog:false}));N.g.add(f);f.renderOrder=-1}
        N.p[k]={m,f,txt,n:P.length/3}}}
    return grupo}
  // avance 0..1 de cada parte de un nivel
  function avance(lv,o,y,op){const N=Q[lv];N.g.visible=!!o;if(!o)return;N.g.position.y=y||0;op=op==null?1:op;for(const k in N.p){const p=N.p[k],v=Math.max(0,Math.min(1,o[k]||0));p.m.visible=v>0;p.m.geometry.setDrawRange(0,Math.floor(p.n*v/6)*6);p.m.material.opacity=op;if(p.f){p.f.visible=v>0;p.f.material.opacity=suave(.75,1,v)*.9*op}p.txt.forEach((t,i)=>{const k2=suave(i/p.txt.length*.7,i/p.txt.length*.7+.3,v);t.visible=k2>0;t.material.opacity=k2*op})}}
  /* ---- Plantas 3D ---- */
  const Z={lv:-1};
  function iniMaq(doc){const r=CTL.R.r3pCanvas;Z.r=r;r.localClippingEnabled=true;Z.P=new T.Plane(new T.Vector3(0,-1,0),99);r.clippingPlanes=[];Z.trazo=trazo(doc);r.esc.add(Z.trazo);Z.G=new T.GridHelper(80,80,'#4a4022','#1b2536');Z.G.position.set(5.07,-.02,8.6);r.esc.add(Z.G);
    Z.nF=new T.Fog(NAVY,30,75);Z.nC=new T.Color(NAVY);Z.fondo=r.esc.background;Z.fog=r.esc.fog;
    const losa=new T.Group(),mc=new T.MeshStandardMaterial({color:'#CFC8BC',roughness:.9}),mp=new T.MeshStandardMaterial({color:'#0E1B3A',roughness:.25,metalness:.4}),cj=(w,h,d,x,y,z,m)=>{const q=new T.Mesh(new T.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=true;losa.add(q)};cj(10.4,.3,17.4,5.07,.15,8.57,mc);cj(10.4,.55,.18,5.07,.55,.05,mc);cj(10.4,.55,.18,5.07,.55,17.1,mc);cj(.18,.55,17.4,-.05,.55,8.57,mc);cj(.18,.55,17.4,10.2,.55,8.57,mc);cj(2.9,2.6,3.8,8.6,1.6,13.4,mc);for(let i=0;i<8;i++)for(let j=0;j<2;j++)cj(1.05,.06,2,1+i*1.15,1.5,2+j*2.15,mp);Z.losa=losa;r.esc.add(losa)}
  function nivel(l){if(Z.lv===l)return;Z.lv=l;RinovaPlanta3D.level(l);const r=Z.r,L=RinovaPlanta3D.ctl().maqueta().L;r.clippingPlanes=[];Z.base=L.base;Z.vivos=r.esc.children.filter(o=>o.isGroup&&o!==Z.trazo&&o!==Z.losa);Z.fuera=Z.vivos[0];Z.vivos.forEach(G=>G.traverse(o=>{if(o.material)[].concat(o.material).forEach(m=>{if(!m.clippingPlanes||m.clippingPlanes[0]!==Z.P){m.clippingPlanes=[Z.P];m.needsUpdate=true}})}));r.shadowMap.needsUpdate=true}
  // o: {lv,az,el,r,c,alto,luz,casa,losa}; el trazo se controla antes con avance()
  function maq(o){const r=Z.r;tam(r);nivel(o.lv||0);cam.fov=o.fov||(an?38:52);cam.near=.2;cam.far=400;cam.updateProjectionMatrix();if(o.pos){cam.position.set(...o.pos);cam.up.set(0,1,0);cam.lookAt(...o.mira)}else{const c=o.c||[5.07,Z.base+.5,8.6];CTL.orb(cam,c,o.az,Math.min(o.el,1.5695),o.r*(an?(o.el>1.1?1.12:.8):1))}
    const luz=o.luz==null?1:o.luz;Z.P.constant=Z.base+(o.alto==null?2.4:o.alto);Z.losa.visible=o.losa!=null;if(o.losa!=null)Z.losa.position.set(0,Z.base+2.42+o.losa,0);Z.losa.rotation.z=(o.losa||0)*.012;
    Z.trazo.visible=!!o.trazo;Z.vivos.forEach(G=>G.visible=o.casa!==false);g.fillStyle=NAVY;g.fillRect(0,0,W,H);
    if(luz<1){Z.fuera.visible=false;Z.G.visible=true;r.esc.background=Z.nC;r.esc.fog=Z.nF;pon(real(r,cam))}
    if(luz>0){Z.fuera.visible=o.casa!==false;Z.G.visible=false;r.esc.background=Z.fondo;r.esc.fog=Z.fog;pon(real(r,cam),luz)}return cam}
  /* ---- Recorrido ---- */
  const V={h:'',lv:0};
  function inte(o){const c=RinovaRecorridoUI.ctl(),r=CTL.R.rvCanvas;if(V.w!==W){c.resize();V.w=W}if(o.lv!=null&&o.lv!==V.lv){c.level(o.lv);V.lv=o.lv;V.calienta=1}
    const una=h=>{if(V.h!==h){c.setHora(h);V.h=h}if(o.entra!=null)c.enterAt(o.entra);c.view(o.x,o.z,o.yaw,o.pitch||0);for(let i=0;i<(o.ini?30:1);i++)CTL.tic(33);if(o.fov){r.cam.fov=o.fov;r.cam.updateProjectionMatrix()}return real(r,r.cam)};
    pon(una(o.h));if(o.h2&&o.k>0)pon(una(o.h2),o.k)}
  const px=(p,c)=>{const v=new T.Vector3(...p).project(c||cam);return[(v.x+1)/2*W,(1-v.y)/2*H,v.z<1]};
  const guarda=u=>new Promise((k,x)=>lz.toBlob(b=>fetch('/__c/'+u,{method:'POST',body:b}).then(k,x),'image/jpeg',.94));
  return{hora,ext,iniMaq,maq,avance,inte,guarda,px,cam,Z,X,Q,an}
})();
