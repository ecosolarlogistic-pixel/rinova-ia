// Manual de uso RINOVAIA: cada acción en el segundo en que la voz la nombra (tiempos.json → palabras).
const ESTILO='html{scroll-padding-top:96px}.vz-lz,#toast{display:none!important}';
async function estilo(h){await h.pg.waitForLoadState('domcontentloaded');await h.pg.addStyleTag({content:ESTILO}).catch(()=>{})}
const nav=s=>`.pt-nv[data-sec="${s}"]`;
module.exports={
  async preparar(h){await h.pg.addStyleTag({content:ESTILO});await h.pg.waitForTimeout(500)},
  escenas:[
    async h=>{ // 1 Mi panel (24.64)
      await h.go(2.4,'.hello h2');
      await h.go(7.52,nav('panel'));
      await h.go(11.08,'#myMailBtn');
      await h.go(12.24,'.hello-acts a.ha');
      await h.go(13.44,'#helloChat');
      await h.go(16.8,'#kpis .kpi:nth-child(1)');
      await h.go(18.08,'#kpis .kpi:nth-child(2)');
      await h.go(19.24,'#kpis .kpi:nth-child(4)');
      await h.go(20.68,'#kpis .kpi:nth-child(6)');
      await h.go(22.88,'#kpis .kpi:nth-child(5)');
    },
    async h=>{ // 2 Calendario (18.64)
      await h.scroll(0.3,'#cal','start');
      await h.go(1.4,'#cal h3');
      await h.go(6.68,'.seg button[data-v="dia"]',true);
      await h.go(7.4,'.seg button[data-v="semana"]',true);
      await h.go(8.2,'.seg button[data-v="anio"]',true);
      await h.go(8.9,'.seg button[data-v="mes"]',true);
      await h.go(10.08,'#fObra');
      await h.go(11.0,'#fStat');
      await h.go(11.68,'#fResp');
      await h.go(13.6,'#calNewObra',true);
      await h.at(17.6);await h.pg.keyboard.press('Escape');
    },
    async h=>{ // 3 Proyectos y obras (15.84)
      await h.go(1.56,nav('proyectos'),true);
      await h.typ(6.72,'#projQ','Lomas',70);
      await h.at(8.6);await h.pg.fill('#projQ','');await h.pg.locator('#projQ').dispatchEvent('input');
      await h.go(9.28,nav('obras'),true);
      await h.go(12.44,'#obrasList .obra-e .erow:nth-child(2) .prog');
      await h.go(14.16,'#obrasList .obra-e .erow:nth-child(2) small.meta');
    },
    async h=>{ // 4 Prospectos, usuarios, asistentes (15.2)
      await h.go(0.28,nav('prospectos'),true);
      await h.go(1.48,'#leadRows tr:nth-child(1) td:nth-child(2)');
      await h.sel(5.52,'#leadRows tr:nth-child(1) select','contactado');
      await h.go(8.44,nav('usuarios'),true);
      await h.go(10.4,'#userRows tr:nth-child(2) .tag');
      await h.go(11.44,nav('asistentes'),true);
      await h.go(13.48,'section[data-s="asistentes"] textarea');
    },
    async h=>{ // 5 Crear proyecto · ficha (20.96)
      await h.go(2.0,'.pt-top .acts a.btn-gold',true);
      await estilo(h);await h.pg.waitForSelector('#dlgFicha[open]',{timeout:5000}).catch(()=>console.log('ficha no abrió'));
      await h.go(4.0,'#fiTitle');
      await h.typ(5.68,'#fiName','Casa Valle Oriente',35);
      await h.go(7.76,'#fiNext',true);
      await h.go(9.36,'#fiCity');
      await h.go(10.4,'#fiNext',true);
      await h.typ(12.32,'#fiFront','12',90);
      await h.typ(13.2,'#fiDepth','25',90);
      await h.typ(14.0,'#fiFloors','2',90);
      await h.go(14.9,'#fiNext',true);
      await h.go(16.48,'#fiNoFac',true,12);
      await h.go(17.3,'#fiNext',true);
      await h.go(18.0,'#fiNoPl',true,12);
      await h.go(19.6,'#fiTFront');
    },
    async h=>{ // 6 Generar boceto y pestañas (18.72)
      await h.go(0.3,'#fiNext',true);
      await h.go(1.36,'#fiSum');
      await h.go(2.64,'#fiGo',true);
      await h.go(5.64,'#kArea');
      await h.go(6.88,'#kCost');
      await h.go(7.92,'#kStruct');
      await h.go(8.92,'#kElec');
      await h.go(11.84,'#t-estructura',true);
      await h.go(12.96,'#t-planos',true);
      await h.go(14.44,'#t-costos',true);
      await h.go(16.4,'#t-analisis',true);
    },
    async h=>{ // 7 Fachada, 3D, recorrido (16.16)
      await h.go(0.8,'#studioBar .quick');
      await h.go(3.04,'[data-pv-jump="fachada"]',true);
      await h.go(6.4,'[data-pv-jump="r3d"]',true);
      await h.go(8.6,'#studioBar ~ * canvas:visible, canvas:visible');
      await h.go(12.16,'[data-pv-jump="rv"]',true);
    },
    async h=>{ // 8 Obra, IA, guardar, presentar, volver (18.96)
      await h.go(0.24,'.nv[data-view="obra"]',true);
      await h.go(1.28,'#btnAdvance');
      await h.go(2.08,'#logList');
      await h.go(3.04,'#btnIssue');
      await h.go(4.16,'.nv[data-ai-open]',true);
      await h.go(8.3,'#aiClose',true);
      await h.go(8.95,'.nv[data-view="studio"]',true);
      await h.go(9.68,'#btnSave');
      await h.go(11.84,'#studioBar [data-present]');
      await h.at(14.2);await h.pg.goto('http://127.0.0.1:8765/interno.html').catch(()=>{});await estilo(h);
      await h.go(16.96,'#manualBtn');
    },
  ]
};
