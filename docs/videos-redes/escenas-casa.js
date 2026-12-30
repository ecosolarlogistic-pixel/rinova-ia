// Cámara de cada segundo. t en segundos del comercial; devuelve puntos en pantalla que usa la composición.
window.ESCENAS=(function(){
  const {mix,s,fuera}=CTL,C=CASA,an=C.an;let ult='';const nueva=k=>{const n=ult!==k;ult=k;return n};
  const mz=(a,b,k)=>a.map((v,i)=>mix(v,b[i],k));
  async function v1(t,suelta){const e=(a,b)=>s(a,b,t);let k;
    if(t<4.64){await C.hora('tarde');const az=mix(1.05,.2,e(-.5,4.2)),el=mix(.3,.09,e(0,4)),r=mix(31,25,e(0,3.4)),c=[0,3.6,0],q=[c[0]+Math.sin(az)*Math.cos(el)*r,c[1]+Math.sin(el)*r,Math.cos(az)*Math.cos(el)*r];k=Math.pow(e(3.1,4.75),1.6);
      C.ext({pos:mz(q,[1.35,1.75,13.2],k),mira:mz(c,[1.35,1.7,8],k),alto:t<1.35?0:mix(0,10.4,e(1.35,2.9)),luz:e(2.45,3.35),lin:Math.min(1,t*2.2+.25)*(1-e(2.5,3.4))});return}
    if(t<5.4){k=(t-4.64)/.76;C.inte({x:6.45,z:mix(19.6,14.2,k*k*(1.6-.6*k)),yaw:0,pitch:0,h:'tarde',entra:.63,ini:nueva('puerta')||suelta});return}
    if(t<6.38){k=(t-5.4)/.98;C.inte({x:mix(9.75,7.6,k),z:mix(4.75,4.55,k),yaw:mix(1.35,1.5,k),pitch:-.1,h:'tarde',ini:nueva('sala')||suelta});return}
    if(t<7.44){k=(t-6.38)/1.06;C.inte({x:mix(5.9,4.1,k),z:mix(2.2,1.9,k),yaw:mix(1.35,1.52,k),pitch:-.06,h:'tarde',ini:nueva('cocina')||suelta});return}
    if(t<9.73){k=(t-7.44)/2.29;const n=nueva('luz')||suelta;const w=t<8.45?['dia','tarde',e(7.85,8.4)]:['tarde','noche',e(8.75,9.35)];C.inte({x:mix(1.1,2.1,k),z:4.6,yaw:-1.5,pitch:-.05,h:w[0],h2:w[1],k:w[2],ini:n});return}
    if(t<11.52){await C.hora('tarde');k=fuera(9.73,11.7,t);C.ext({az:mix(-.1,.75,k),el:mix(.05,.42,k),r:mix(11,33,k),c:[mix(1.3,0,k),mix(2,3.8,k),mix(6,0,k)]});return}
    if(t<13.44){await C.hora('noche');k=(t-11.52)/1.92;C.ext({az:mix(.75,.45,k),el:mix(.1,.07,k),r:mix(27,24.5,k),c:[0,4,0]});return}
    if(t<14.03){k=(t-13.44)/.59;C.avance(0,{muros:1,vanos:1,cotas:1},2.44,1);C.avance(1,null);C.maq({lv:0,az:0,el:1.569,r:mix(27,25,k),trazo:true,luz:.0,casa:true});return}
    if(t<14.84){await C.hora('dia');k=(t-14.03)/.81;C.ext({az:mix(.05,-.03,k),el:.02,r:an?mix(66,62,k):mix(58,54,k),fov:an?15:17,c:[0,4.6,0]});return}
    if(t<15.8){await C.hora('tarde');k=(t-14.84)/.96;C.ext({az:mix(.95,.55,k),el:.16,r:mix(27,25,k),c:[0,4,0]});return}
    if(t<16.92){k=(t-15.8)/1.12;C.inte({x:mix(9.4,6.2,k),z:4.6,yaw:1.52,pitch:-.05,h:'noche',ini:nueva('rec')||suelta});return}
    if(t<17.92){await C.hora('dia');k=(t-16.92);C.ext({az:mix(2.5,2.95,k),el:mix(.62,.5,k),r:mix(24,20,k),c:[0,7,-3]});return}
    if(t<19.72){await C.hora('tarde');k=(t-17.92)/1.8;C.ext({az:mix(.9,.7,k),el:.22,r:27,c:[0,4,0]});return}
    if(t<22.39){await C.hora('dia');k=(t-19.72)/2.67;const w=e(20.15,21.35);C.ext({az:mix(.42,.28,k),el:mix(.2,.16,k),r:mix(27,29,k),c:[0,4,0],sx:1+.18*w,lin:.55*(e(20,20.3)-e(21.6,22.1))});return{a:C.px([-5.07*(1+.18*w),.05,9.4]),b:C.px([5.07*(1+.18*w),.05,9.4]),m:10.15*(1+.18*w)}}
    if(t<26.6){await C.hora('tarde');k=(t-22.39)/4.21;C.ext({az:mix(-.42,.55,s(0,1,k)),el:mix(.62,.1,s(0,1,k)),r:mix(35,24,k),c:[0,4,0]});return}
    if(t<31){await C.hora('noche');k=(t-26.6)/4.4;C.ext({az:mix(.3,.75,k),el:.11,r:mix(31,28,k),c:[0,an?4:3.4,0]});return}
    if(t<32.7){k=(t-31)/1.7;C.avance(0,null);C.avance(1,null);C.maq({lv:1,az:mix(.25,.95,k),el:mix(.75,.62,k),r:mix(30,26,k)});return}
    await C.hora('noche');k=(t-32.7)/3.7;C.ext({az:mix(.1,.5,k),el:mix(.34,.24,k),r:mix(34,30,k),c:[0,an?4:3.2,0]})}
  /* ---- Boceto ---- */
  const todo={muros:1,vanos:1,muebles:1,textos:1},cota={muros:1,vanos:1,muebles:1,textos:1,cotas:1};
  async function v2(t){const e=(a,b)=>s(a,b,t);let k;const M=5.07;
    // Las primeras líneas se trazan a mano: se dibujan en la composición a partir de estos puntos
    const P=(x,z)=>C.px([x,.03,z]);
    if(t<4.24){k=e(2.1,4.1);C.avance(0,null);C.avance(1,null);C.maq({az:mix(-.12,.05,k),el:mix(1.25,1.32,k),r:mix(12.5,17.5,k),c:[2.95,0,mix(16.6,14.2,e(1.8,3.6))],casa:false,trazo:true,luz:0});return{q:[P(.075,17.075),P(5.775,17.075),P(5.775,11.575),P(.075,11.575)],f:[P(10.075,17.075)]}}
    if(t<8.8){k=fuera(4.24,6.6,t);const j=e(6.7,8.8);C.avance(0,{muros:e(4.15,5.35),vanos:e(4.8,5.8),muebles:e(5.1,6.5),textos:e(5.8,6.8)});C.avance(1,null);C.maq({az:mix(.05,.5,j)+.05*k,el:mix(1.32,1.35,k)-.5*j,r:mix(17.5,an?27:25,k),c:[mix(2.95,M,k),0,mix(14.2,8.6,k)],casa:false,trazo:true,luz:0});return}
    if(t<14.24){const c1=[mix(3.2,6.2,e(8.8,11.2)),0,mix(13.6,9.5,e(8.8,11.2))],c2=[8,0,9.5],c3=[3.6,0,6.6];let c=mz(c1,c2,e(11,11.7));c=mz(c,c3,e(12.4,13.3));C.avance(0,{muros:e(8.7,10.7),cotas:e(9.6,11.2),vanos:t<11.2?0:e(11.2,12.6),muebles:t<12.6?0:e(12.6,14.0),textos:0});C.avance(1,null);
      C.maq({az:mix(.12,-.12,e(8.8,14.2)),el:mix(1.3,1.12,e(8.8,14.2)),r:mix(16.5,14.5,e(8.8,12.6))+mix(0,2,e(12.6,14.2)),c,casa:false,trazo:true,luz:0});return}
    if(t<18.96){const j=e(17.3,18.96),y=3.3*fuera(14.3,15.3,t);C.avance(0,todo,0,mix(1,.38,e(14.3,15.2)));C.avance(1,t<14.35?null:{muros:e(14.9,16.1),vanos:e(15.5,16.6),muebles:e(15.8,17.2),textos:e(16.4,17.4)},y);
      C.maq({az:mix(.35,1.0,e(14.24,18.96)),el:mix(.85,.42,e(14.24,17))+.05*j,r:mix(27,25,e(14.2,17))-3*j,c:[M,mix(0,1.8,e(14.3,16)),8.6],casa:false,trazo:true,luz:0});return}
    if(t<21.0){k=e(18.96,21.2);const u=e(19.35,20.75);C.avance(0,todo,0,1-e(19.6,20.6));C.avance(1,t<19.5?todo:null,3.3+6*e(18.96,19.5),1-e(18.96,19.4));C.maq({lv:0,az:mix(1.0,.62,k),el:mix(.47,.6,Math.sin(k*3.1)*.6+k*.4),r:mix(22,27,k),c:[M,1,8.6],alto:u*2.4,casa:true,trazo:true,luz:e(20.1,20.95)});return}
    if(t<23.15){await C.hora('dia');const g=e(22.1,23.3);C.ext({az:mix(.62,-1.0,Math.pow(e(21.4,23.4),1)),el:mix(.42,.3,e(21,22.4)),r:mix(29,27,e(21,23)),c:[0,3.4,0],alto:mix(2.4,10.4,e(20.95,22.0)),lin:.7*(1-e(21.7,22.3))});return}
    if(t<24.32){k=e(23.15,23.95);C.avance(0,null);C.avance(1,null);C.maq({lv:1,az:mix(-1.0,-.55,e(23.1,24.4)),el:mix(.42,.78,k),r:mix(27,25,k),losa:Math.pow(k,1.6)*16});return}
    if(t<25.68){k=(t-24.32)/1.36;C.inte({x:mix(9.7,6.0,k),z:mix(4.75,4.5,k),yaw:mix(1.36,1.54,k),pitch:-.08,h:'tarde',ini:nueva('b1')||arguments[1]});return}
    if(t<29.88){k=(t-25.68)/4.2;C.avance(0,cota);C.avance(1,null);C.maq({az:mix(.2,-.1,k),el:1.3,r:24,c:[M,0,8.6],casa:false,trazo:true,luz:0});return}
    if(t<31.64){k=e(29.88,31.6);C.avance(0,{muros:e(29.8,30.9),vanos:e(30.4,31.2),muebles:e(30.6,31.6)});C.avance(1,null);C.maq({az:mix(-.5,.2,k),el:mix(.95,.6,k),r:mix(20,24,k),c:[M,0,8.6],alto:2.4*e(31.0,31.6),casa:t>31,trazo:true,luz:0});return}
    if(t<33.2){await C.hora('tarde');k=(t-31.64)/1.56;C.ext({az:mix(.15,.62,k),el:mix(.34,.14,k),r:mix(29,24.5,k),c:[0,4,0],alto:mix(2.4,10.4,e(31.6,32.4)),lin:.8*(1-e(32.1,32.8)),luz:e(31.7,32.5)});return}
    if(t<35.33){await C.hora('noche');k=(t-33.2)/2.13;C.ext({az:mix(.4,.75,k),el:.11,r:mix(31,29,k),c:[0,an?4:3.4,0]});return}
    if(t<37.5){k=(t-35.33)/2.17;C.avance(0,null);C.avance(1,null);C.maq({lv:0,az:mix(-.2,.6,k),el:mix(.8,.6,k),r:mix(30,26,k)});return}
    await C.hora('noche');k=(t-37.5)/5.3;C.ext({az:mix(.1,.55,k),el:mix(.34,.22,k),r:mix(34,30,k),c:[0,an?4:3.2,0]})}
  return{v1,v2}
})();
