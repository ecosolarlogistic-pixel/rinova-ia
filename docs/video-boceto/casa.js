// Casa estilo Mexicana: todo gira alrededor del patio central (x 3.8–7.2, y 6.9–11), a doble altura. Coordenadas en metros, Y hacia arriba, frente (calle) en y=0.
const M=(k,q,x,y,o)=>['m',k,q,x,y,o||{}];
const P=(n,w,d,f,x,y,o)=>['propio',n,w,d,f,x,y,o||{}];

exports.nombre='Casa estilo Mexicana';
const patio=[[3.8,6.9],[7.2,6.9],[7.2,11],[3.8,11],[3.8,6.9]];
exports.patio=patio;
exports.pb={cu:[[0,0,10,17]],
 // cochera, vestíbulo, escalera (2), recámara (2), baño, cocina, lavado, patio, sala
 mu:[[[0,5.5],[5.7,5.5]],[[5.7,0],[5.7,5.5]],[[7.2,0],[7.2,6.9]],[[7.2,1.8],[10,1.8]],[[7.2,5.5],[10,5.5]],[[7.2,9],[10,9]],[[7.2,11],[10,11]],[[0,13.9],[10,13.9]],[[7,13.9],[7,17]],patio,[[3.8,5.5],[3.8,6.9]]],
 // tipo, ancho, x, y (el punto cae del lado hacia donde abre)
 p:[['po',5,2.85,.05],['ab',1.1,6.45,.05],['ab',.9,5.65,4.7],['co',1.8,3.8,9],['va',4.2,2.9,13.9],['ab',.8,7.25,.9],['va',.9,7.2,2.35],['co',2.6,5.5,11],['co',2.4,5.5,6.9],['ab',.9,7.25,6.2],['ab',.8,8.1,9.05],['va',1.1,3.8,6.2],['ab',.9,8.2,13.95],['co',2.4,2.9,17]],
 v:[[2.6,0,8.2],[1.8,0,12.4],[1.5,0,15.4],[1.6,10,7.4],[.6,10,.9],[.6,10,10],[1.8,10,12.4],[1.2,10,15.6],[.9,10,3.7],[1.6,7.2,8]],
 m:[M('sofa','sofá',.6,8.3),M('tapete','tapete',1.75,8.3,{v:1,r:1}),M('centro','mesa de centro',1.7,8.3,{r:1}),M('muebletv','tv',1.9,5.75,{v:1}),M('reclinable','reclinable',2.9,9.9,{r:3}),M('comedor8','comedor 8',5.5,12.4),
  M('refrid','refri',.4,16.5),M('tarja','tarja',.35,15.4),M('parrilla','parrilla',.35,14.4),M('isla','isla',3.6,15.4),M('bufet','bufetero',9.7,12.4),
  M('auto','auto',1.5,2.8,{n:2,sep:.9,cx:2.85}),
  M('escalerau','escalera',8.6,4.09,{w:2.65,d:2.7}),
  M('arbol','árbol',6.2,9.9,{w:1.7,d:1.7}),P('Espejo de agua',2.6,1.2,'r',5.5,7.9),
  M('wc','inodoro',9.6,.9),M('lavabo','lavabo',8.6,1.55),
  M('regaderar','cancel',9.4,10.4),M('lavabo','lavabo',7.6,10.7),M('wc','inodoro',8.4,10.6),
  M('cama','cama',9.1,7.3,{v:0}),M('buro','buró',9.7,8.45),M('ropero','ropero',9.2,5.85),
  M('lavadora','lavadora',7.5,16.6),M('secadora','secadora',8.25,16.6),M('lavadero','lavadero',9.4,16.6),
  M('consola','consola',7,4.4),M('maceta','maceta',3.45,5.9,{v:0}),M('jardinera','jardinera',4.7,10.6),
  M('alberca','alberca',3.6,20.4,{v:1}),],
 jardin:[M('camastro','camastro',8.1,20.4,{n:2,sep:.4}),M('arbol','árbol',9.2,23),M('arbol','árbol',7,23)],
 color:[[[.2,18],[.2,23.4],[5.6,23.4]]],
 e:[['Cochera',3,3.1],['Vestíbulo',6.4,3.2],['Medio baño',8.6,.6],['Escalera',8.6,2.45],['Patio central',5.5,9],['Baño',8.6,9.7],['Recámara',8.3,8.2],['Sala · comedor',2.4,11.9],['Cocina',5.4,14.6],['Cuarto de lavado',8.5,15]]};
exports.pa={cu:[[0,0,10,17]],
 // recámara principal (2), vestidor y baño (3), recámaras (3), patio, escalera, terraza, escalera
 mu:[[[0,5.5],[5.7,5.5]],[[5.7,0],[5.7,5.5]],[[3.8,5.5],[3.8,12.3]],[[0,7.1],[3.8,7.1]],[[0,9.5],[3.8,9.5]],[[0,12.3],[10,12.3]],[[5,12.3],[5,17]],[[6.8,12.3],[6.8,17]],patio,[[5.7,1.8],[10,1.8]],[[7.2,1.8],[7.2,5.5],[10,5.5]]],
 p:[['ab',.9,5.65,4.7],['va',.9,3.1,5.5],['ab',.8,3.2,7.15],['co',1.2,6.45,1.8],['va',.9,7.2,2.35],['ab',.9,3.75,11.75],['ab',.8,4.35,12.35],['ab',.8,5.9,12.35],['ab',.9,7.5,12.35]],
 v:[[4,2.85,0],[2.4,7.8,0],[.6,0,8.6],[.9,0,6.3],[1.8,0,11],[2.4,2.5,17],[.6,5.9,17],[2,8.4,17],[2,10,8.2],[.9,10,3.7],[2.4,5.5,6.9],[3,7.2,9],[2.6,5.5,11],[1.1,3.8,10.2]],
 m:[M('camaburos','king',.9,2.7),M('piecama','pie de cama',2.6,2.7,{r:1}),M('muebletv','tv',5.5,2.5,{v:1}),M('ocasional','ocasional',4.9,.7,{r:2}),
  M('ropero','ropero',1.2,6.8,{v:2}),M('lavabodoble','lavabo doble',1.9,9.2),M('wcsusp','suspendido',3.5,8.8),M('regaderar','cancel',.6,7.7),M('tinalibre','tina',1.95,7.6),
  M('ejecutivo','ejecutivo',1.6,10.7),M('librero','librero',1.1,12.1,{n:2}),
  M('camaburos','king',2.5,16),M('ropero','ropero',.4,13.6),
  M('regaderar','cancel',6.2,16.4),M('lavabo','lavabo',5.3,13.9),M('wc','inodoro',5.3,15.1),
  M('camai','individual',8.4,16,{n:2,sep:.7}),M('ropero','ropero',9.7,13.4),
  M('sofa','sofá',9.6,8.6),M('centror','centro redonda',8.4,8.6),M('sillon','sillón',8.4,10.5),M('maceta','maceta',9.6,11.8,{v:0}),
  M('escalerau','escalera',8.6,4.09,{w:2.65,d:2.7}),M('sillon','sillón',8.6,1.2,{n:2,sep:.3}),M('maceta','maceta',6.1,.5,{v:0}),P('Celosía',3.6,.12,'r',7.9,.35)],
 e:[['Recámara principal',4,4.6],['Vestidor',2.4,6],['Baño',2.7,8.4],['Estudio',2.8,10],['Recámara 2',2.6,13.4],['Baño',5.9,13.2],['Recámara 3',8.3,13.5],['Estancia familiar',8.6,6.5],['Escalera',8.6,2.45],['Patio central',5.5,9],['Terraza',6.6,1]]};
exports.az={cu:[[0,0,10,17],[7.2,1.8,2.8,3.7],[4.7,1.8,2.5,3.7],[3.8,6.9,3.4,4.1]],mu:[],
 p:[['ab',.9,8.2,1.75],['ab',.9,4.65,2.6]],v:[],
 m:[M('pergola','pérgola',5,14.15,{w:9.5,d:4.9}),M('panel','panel',5,15.3,{n:8,sep:.02}),M('panel','panel',5,13,{n:8,sep:.02}),
  M('gabbat','batería',5.5,5.3,{n:2,sep:.1}),M('inversor','inversor',6.97,4.5,{r:1}),M('protecciones','protecciones',7,3.6),
  M('escalerau','escalera',8.6,4.09,{w:2.65,d:2.7}),M('tinaco','tinaco',1,.9,{n:2,sep:.2,cx:1.5}),M('jardin4','sombrilla',2.4,14.15),M('jardin4','sombrilla',7.3,14.15),M('camastro','camastro',1.9,8.6,{n:2,sep:.4}),M('jardinera','jardinera',.4,8.4,{n:2,sep:.2})],
 e:[['Escalera',8.6,2.5],['Cuarto eléctrico',5.9,2.5],['Roof garden',2.3,9.6],['Patio central',5.5,9]]};

exports.inst=[M('luz','luminaria',1.5,2.8),M('luz','luminaria',4.2,2.8),M('luz','luminaria',1.9,8.3),M('luz','luminaria',5.5,12.4),M('luz','luminaria',3.6,15.4),M('luz','luminaria',8.3,7.4),
 M('contacto','contacto',.2,6.4),M('contacto','contacto',3.6,10.4),M('contacto','contacto',.2,13.5),M('tablero','centro de carga',5.5,.6,{r:1}),
 M('agua','toma',.35,15.4),M('agua','toma',7.75,10.8),M('coladera','coladera',9.2,9.9),M('coladera','coladera',8.8,15.6),
 M('wifi','wifi',3.2,11.6),M('wifi','wifi',8.3,6.4),M('camara','cámara',.5,.6),M('camara','cámara',9.4,16.2),M('nodo','nodo',2.4,6.4),
 M('cargadorev','cargador',.1,4.6)];
