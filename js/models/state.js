/* Estado central de la aplicación. Única fuente de verdad: las vistas leen de aquí,
   los modelos lo modifican y lo persisten. */
import { read, write } from '../core/storage.js';
import { CFG_FIELDS, CFG_DEFAULTS, DEFAULT_ISLAS } from '../config/constants.js';

const saved = read('', {});
const cfg = { ...CFG_DEFAULTS };
if (saved.cfg) CFG_FIELDS.forEach(f => { if (saved.cfg[f] != null) cfg[f] = String(saved.cfg[f]); });

export const state = {
  /* programación del día: [{ l:'G', r:[{ c, ini, mv, tn, td, ok, slots:[['N','D:515'],…] }] }] */
  isl: saved.isl || DEFAULT_ISLAS(),
  /* numeración (todos los valores como texto, igual que en los inputs) */
  cfg,
  /* catálogo de islas: { G: { L, base, step, cic, fac, ref, refId, ts } } */
  cat: read('cat', {}),
  /* series NEX: { NEX1: { serie, tipo, refNum, refId, nStep, idStep, ts } } */
  scat: read('scat', {}),
  /* DC registrados: { '515': { num, id, ts } } */
  dcs: read('dcs', {}),
  /* valores marcados/copiados en pantalla ('i:123', 'n:G5_AM1') */
  marks: new Set(read('marcas', [])),
  /* historial de programaciones guardadas */
  progs: read('hist', []),
  /* resultado calculado de la programación (ver programacion.model.computePlan) */
  plan: [],
};

export const persist = {
  prog: () => write('', { isl: state.isl, cfg: state.cfg }),
  cat: () => write('cat', state.cat),
  scat: () => write('scat', state.scat),
  dcs: () => write('dcs', state.dcs),
  marks: () => write('marcas', [...state.marks]),
  hist: () => write('hist', state.progs.slice(0, 100)),
};
