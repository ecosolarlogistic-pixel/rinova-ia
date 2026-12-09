// Escena 8 aparte: el recorrido virtual satura el navegador sin GPU; aquí se prepara el proyecto fuera de cámara.
const g=require('./guion.js');
module.exports={async preparar(h){const pg=h.pg;
  await pg.goto('http://127.0.0.1:8765/app.html#nuevo');await pg.waitForSelector('#dlgFicha[open]');
  await pg.fill('#fiName','Casa Valle Oriente');await pg.click('#fiNext');await pg.click('#fiNext');
  await pg.fill('#fiFront','12');await pg.fill('#fiDepth','25');await pg.fill('#fiFloors','2');await pg.click('#fiNext');
  await pg.check('#fiNoFac');await pg.click('#fiNext');await pg.check('#fiNoPl');await pg.click('#fiNext');await pg.click('#fiGo');
  await pg.waitForTimeout(4000);await pg.addStyleTag({content:'html{scroll-padding-top:96px}.vz-lz,#toast{display:none!important}'});
  await pg.click('#t-planos');await pg.evaluate(()=>scrollTo(0,0));await pg.waitForTimeout(1500)},
 escenas:[g.escenas[7]]};
