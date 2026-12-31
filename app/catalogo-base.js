/* Genera sitio/assets/datos/catalogo-base.json: catálogo de referencia que trae la aplicación para trabajar sin cuenta ni internet.
   Sale de las migraciones del repositorio (precios de referencia, ningún dato de clientes). Los ids son los mismos del servidor. */
'use strict';
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
const sql = ['20261123180100_catalogo_base.sql', '20261124120000_catalogo_energia.sql'].map((f) => fs.readFileSync(path.join(R, 'supabase/migrations', f), 'utf8')).join('\n');
const q = "'((?:[^']|'')*)'", un = (s) => s.replace(/''/g, "'"), T = '2026-11-23T18:01:00Z';
const todas = (re) => [...sql.matchAll(re)];
const partidas = todas(new RegExp(`\\('(\\d\\d)',${q},(\\d+)\\)`, 'g')).map((m) => ({ id: +m[3], clave: m[1], nombre: un(m[2]), orden: +m[3], created_at: T }));
const insumos = todas(new RegExp(`\\('([A-Z]+-\\d{3})','(material|mano_obra|equipo)',${q},${q},([\\d.]+),null\\)`, 'g')).map((m, i) => ({ id: i + 1, clave: m[1], tipo: m[2], descripcion: un(m[3]), unidad: un(m[4]), costo: +m[5], activo: true, updated_by: null, created_at: T, updated_at: T }));
const cs = todas(new RegExp(`\\('([A-Z]+-\\d{3})','(\\d\\d)',${q},${q}\\)`, 'g')).map((m) => ({ clave: m[1], partida: m[2], descripcion: un(m[3]), unidad: un(m[4]) }));
// El servidor numeró el catálogo base por partida, de la última clave a la primera; el de energía, en orden
const orden = cs.slice().sort((a, b) => a.partida < b.partida ? -1 : a.partida > b.partida ? 1 : (a.partida === '14' ? 1 : -1) * (a.clave < b.clave ? -1 : 1));
const comp = {}; todas(/\('([A-Z]+-\d{3})','((?:[A-Z]+-\d{3}:[\d.]+ ?)+)'\)/g).forEach((m) => { comp[m[1]] = m[2].trim().split(' ').map((x) => x.split(':')); });
const ins = Object.fromEntries(insumos.map((i) => [i.clave, i])), r2 = (n) => Math.round((n + 1e-9) * 100) / 100, ci = [];
const conceptos = orden.map((c, i) => {
  const s = { material: 0, mano_obra: 0, equipo: 0 };
  (comp[c.clave] || []).forEach(([k, n]) => { if (!ins[k]) throw new Error('Insumo ' + k); s[ins[k].tipo] += n * ins[k].costo; ci.push({ concepto_id: i + 1, insumo_id: ins[k].id, cantidad: +n }); });
  const m = r2(s.material), o = r2(s.mano_obra), e = r2(s.equipo);
  return { id: i + 1, clave: c.clave, partida_id: +c.partida, descripcion: c.descripcion, unidad: c.unidad, costo_material: m, costo_mano_obra: o, costo_equipo: e, costo_directo: r2(m + o + e), activo: true, updated_by: null, created_at: T, updated_at: T };
});
const out = { cat_partidas: partidas, cat_insumos: insumos, cat_conceptos: conceptos, cat_concepto_insumos: ci, cat_parametros: [{ id: true, indirectos_pct: 12, financiamiento_pct: 1.5, utilidad_pct: 10, vigencia: 'Precios de referencia nov 2026, centro de México', updated_at: T }] };
if (partidas.length !== 14 || conceptos.some((c) => !c.costo_directo)) throw new Error('El catálogo salió incompleto');
fs.writeFileSync(path.join(R, 'sitio/assets/datos/catalogo-base.json'), JSON.stringify(out));
console.log(Object.entries(out).map(([k, v]) => k + ' ' + v.length).join(', '));
