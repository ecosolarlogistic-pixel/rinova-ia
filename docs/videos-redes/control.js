// Dentro de la página: registra los motores three.js que crea la plataforma y les pone un reloj propio.
(function(){
  var T=window.THREE,O=T.WebGLRenderer,raf=window.requestAnimationFrame.bind(window),cola=null,t0=performance.now();
  var C=window.CTL={R:{},manual:false};
  T.WebGLRenderer=function(o){var r=new O(o),f=r.render;r.render=function(s,c){if(!r.getRenderTarget()){r.esc=s;r.cam=c;if(C.manual&&!C.real)return}f.call(r,s,c)};C.R[(o.canvas&&(o.canvas.id||o.canvas.className.split(' ')[0]))||'x']=r;return r};
  window.requestAnimationFrame=function(f){if(!C.manual)return raf(f);cola.push(f);return cola.length+1e6};
  var R3=window.RinovaRender3D;if(R3){var cr=R3.create;R3.create=function(){var c=cr.apply(this,arguments);C.r3d=C.r3d||c;return c}}
  var ca=window.cancelAnimationFrame.bind(window);window.cancelAnimationFrame=function(i){if(i>1e6&&cola)cola[i-1e6-1]=null;else ca(i)};
  C.toma=function(){if(C.manual)return;C.t=performance.now();cola=[];C.manual=true;return new Promise(function(k){raf(function(){raf(k)})})};
  C.tic=function(ms){C.t+=ms;var q=cola;cola=[];q.forEach(function(f){if(f)f(C.t)})};
  C.foto=function(r,cam,url,calidad){C.real=true;r.render(r.esc,cam||r.cam);C.real=false;return new Promise(function(k,x){r.domElement.toBlob(function(b){fetch('/__c/'+url,{method:'POST',body:b}).then(k,x)},'image/jpeg',calidad||.93)})};
  var s=document.createElement('style');s.textContent='.__lz{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;z-index:2147483647!important;border-radius:0!important;visibility:visible!important}';document.head.appendChild(s);
  // Utilidades de cámara y ritmo
  C.s=function(a,b,t){t=Math.max(0,Math.min(1,(t-a)/(b-a)));return t*t*(3-2*t)};
  C.fuera=function(a,b,t){t=Math.max(0,Math.min(1,(t-a)/(b-a)));return 1-Math.pow(1-t,4)};
  C.mix=function(a,b,k){return a+(b-a)*k};
  C.orb=function(cam,c,az,el,r){cam.position.set(c[0]+Math.sin(az)*Math.cos(el)*r,c[1]+Math.sin(el)*r,c[2]+Math.cos(az)*Math.cos(el)*r);cam.lookAt(c[0],c[1],c[2])};
})();
