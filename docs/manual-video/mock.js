/* Supabase falso para grabar el manual: datos de ejemplo, sin red. */
(function(){
  function iso(n){var d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
  var U='u-admin';
  var profiles=[{id:U,full_name:'Vicente Cermeño',email:'admin@rinovaia.com',phone:'55 1234 5678',company:'RINOVAIA',job_title:'Dirección general',active:true},
    {id:'u-arq',full_name:'Lucía Méndez',email:'lucia@rinovaia.com',job_title:'Arquitecta',active:true},
    {id:'u-sup',full_name:'Jorge Ramírez',email:'jorge@rinovaia.com',job_title:'Supervisor de obra',active:true}];
  var projects=[
    {id:'p1',code:'RV-0142',name:'Residencia Lomas',client_name:'Familia Ortega',city:'Querétaro',status:'aprobado',stage:'obra',budget_total:6850000,area_m2:320,owner_id:'u-arq',created_at:iso(-40)+'T10:00:00Z',updated_at:iso(-1)+'T10:00:00Z'},
    {id:'p2',code:'RV-0143',name:'Casa Jardín Juriquilla',client_name:'Ana Torres',city:'Querétaro',status:'presentado',stage:'diseno',budget_total:3920000,area_m2:210,owner_id:'u-arq',created_at:iso(-5)+'T10:00:00Z',updated_at:iso(-2)+'T10:00:00Z'},
    {id:'p3',code:'RV-0144',name:'Edificio Deptos Centro',client_name:'Inmobiliaria Sol',city:'León',status:'contratado',stage:'ingenieria',budget_total:98400000,area_m2:2400,owner_id:U,created_at:iso(-60)+'T10:00:00Z',updated_at:iso(-3)+'T10:00:00Z'},
    {id:'p4',code:'RV-0145',name:'Gimnasio Solar',client_name:'Fit Bajío',city:'Celaya',status:'en_revision',stage:'licencias',budget_total:24300000,area_m2:850,owner_id:U,created_at:iso(-3)+'T10:00:00Z',updated_at:iso(-4)+'T10:00:00Z'},
    {id:'p5',code:'RV-0146',name:'Local Comercial Alameda',client_name:'Grupo Alameda',city:'Querétaro',status:'borrador',stage:'diseno',budget_total:14560000,area_m2:540,owner_id:'u-arq',created_at:iso(-20)+'T10:00:00Z',updated_at:iso(-6)+'T10:00:00Z'}];
  function et(id,o,name,s,e,p,st,r,k){return{id:id,obra_id:o,name:name,start_date:iso(s),end_date:iso(e),progress:p,status:st,responsible_id:r,sort_order:k,notes:''}}
  var obras=[
    {id:'o1',code:'OB-01',name:'Residencia Lomas',project_id:'p1',city:'Querétaro',color:'#C9A227',status:'en_curso',start_date:iso(-30),end_date:iso(70),responsible_id:'u-sup',obra_etapas:[
      et('e1','o1','Cimentación',-30,-8,100,'terminada','u-sup',1),et('e2','o1','Estructura y muros',-7,12,45,'en_proceso','u-sup',2),et('e3','o1','Instalaciones',8,35,0,'pendiente','u-sup',3),et('e4','o1','Acabados',30,70,0,'pendiente','u-arq',4)]},
    {id:'o2',code:'OB-02',name:'Edificio Deptos Centro',project_id:'p3',city:'León',color:'#2E7DD7',status:'en_curso',start_date:iso(-15),end_date:iso(160),responsible_id:U,obra_etapas:[
      et('e5','o2','Excavación',-15,-2,80,'en_proceso','u-sup',1),et('e6','o2','Cimentación profunda',0,30,5,'en_proceso','u-sup',2),et('e7','o2','Estructura',28,120,0,'pendiente',U,3)]},
    {id:'o3',code:'OB-03',name:'Gimnasio Solar',project_id:'p4',city:'Celaya',color:'#2FA36B',status:'planeada',start_date:iso(14),end_date:iso(110),responsible_id:'u-arq',obra_etapas:[
      et('e8','o3','Preliminares',14,24,0,'pendiente','u-sup',1),et('e9','o3','Nave y techumbre',25,80,0,'pendiente','u-sup',2),et('e10','o3','Paneles solares',75,110,0,'pendiente','u-arq',3)]}];
  var leads=[{id:1,name:'María López',phone:'442 555 0101',email:'maria@correo.com',kind:'Casa habitación',city:'Querétaro',message:'Quiero cotizar una casa de 2 niveles.',status:'nuevo',created_at:iso(-1)+'T15:00:00Z'},
    {id:2,name:'Roberto Díaz',phone:'477 555 0199',email:'rdiaz@correo.com',kind:'Local comercial',city:'León',message:'Remodelación de fachada.',status:'nuevo',created_at:iso(-2)+'T11:00:00Z'},
    {id:3,name:'Constructora Norte',phone:'461 555 0123',email:'contacto@norte.mx',kind:'Edificio',city:'Celaya',message:'Proyecto ejecutivo de 4 niveles.',status:'contactado',created_at:iso(-6)+'T09:00:00Z'}];
  var chatbot=[];
  var T={profiles:profiles,projects:projects,obras:obras,leads:leads,chatbot_leads:chatbot,asistente_settings:[{id:'sitio',knowledge:'Horario: lunes a viernes de 9 a 18 h.',enabled:true},{id:'interno',knowledge:'Procedimientos internos de RINOVAIA.',enabled:true}]};
  var RPC={my_access:{roles:['admin'],interno:true,is_admin:true,full_name:'Vicente Cermeño',email:'admin@rinovaia.com',job_title:'Dirección general'},
    portal_resumen:{proyectos_activos:5,proyectos_mes:2,obras_en_curso:2,obras:3,etapas_hoy:3,etapas_semana:1,etapas_atrasadas:1,prospectos_nuevos:3,cartera:148030000,usuarios_internos:3,usuarios:3,proyectos:5}};
  function Q(t){var self=this;this.t=t;this.one=false;}
  ['select','order','limit','eq','neq','in','gte','lte','lt','gt','is','ilike','like','or','range','match','filter','not','contains','upsert','returns'].forEach(function(m){Q.prototype[m]=function(){return this}});
  Q.prototype.single=Q.prototype.maybeSingle=function(){this.one=true;return this};
  Q.prototype.insert=Q.prototype.update=function(r){this.w=r;return this};
  Q.prototype.delete=function(){this.w={};return this};
  Q.prototype.then=function(a,b){var d=this.w?(Array.isArray(this.w)?this.w:Object.assign({id:'n'+Date.now()},this.t==='projects'?{code:'RV-0147',status:'borrador',stage:'diseno',updated_at:new Date().toISOString()}:{},this.w)):(T[this.t]||[]);if(this.w&&this.t==='projects'&&d.name)T.projects=[d].concat(projects);if(this.one&&Array.isArray(d))d=d[0]||null;return Promise.resolve({data:d,error:null,count:Array.isArray(d)?d.length:1}).then(a,b)};
  var user={id:U,email:'admin@rinovaia.com',user_metadata:{full_name:'Vicente Cermeño'}};
  var session={access_token:'demo',user:user};
  window.supabase={createClient:function(){return{
    from:function(t){return new Q(t)},
    rpc:function(n){return Promise.resolve({data:RPC[n]||[],error:null})},
    auth:{getSession:function(){return Promise.resolve({data:{session:session},error:null})},getUser:function(){return Promise.resolve({data:{user:user},error:null})},
      onAuthStateChange:function(){return{data:{subscription:{unsubscribe:function(){}}}}},signOut:function(){return Promise.resolve({error:null})},updateUser:function(){return Promise.resolve({data:{user:user},error:null})},
      signInWithPassword:function(){return Promise.resolve({data:{session:session,user:user},error:null})}},
    functions:{invoke:function(){return Promise.resolve({data:{},error:null})}},
    storage:{from:function(){return{upload:function(){return Promise.resolve({data:{},error:null})},getPublicUrl:function(){return{data:{publicUrl:''}}},createSignedUrl:function(){return Promise.resolve({data:{signedUrl:''},error:null})},list:function(){return Promise.resolve({data:[],error:null})}}}},
    channel:function(){var c={on:function(){return c},subscribe:function(){return c},unsubscribe:function(){}};return c},removeChannel:function(){}
  }}};
})();
