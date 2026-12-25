/* Sacas: series NEX (un ID de referencia por día) y DC registrados uno a uno */
import { state, persist } from './state.js';
import { num } from './config.model.js';
import { DIAS, DCOL, DCGRIS, NEX_MIN, NEX_MAX } from '../config/constants.js';
import { emit } from '../core/bus.js';
import * as remote from '../services/remote.js';

/* en los slots de una ruta: 'N' = NEX, 'D' = DC automático, 'D:515' = DC elegido */
export const isD = x => String(x)[0] === 'D';
export const serieNex = n => 'NEX' + Math.floor(n / 10000);
export const diaNex = n => DIAS[+n / 10000 | 0] || '';
export const esNex = n => n >= NEX_MIN && n < NEX_MAX;
export const sacaCol = sc => sc.t === 'DC' ? DCGRIS : DCOL[+sc.n / 10000 | 0] || '#555';
export const sacaTag = sc => sc.t === 'DC' ? 'DC' : 'NEX';

/* cada n.º de saca (10.000, 10.001…) suma sStep al ID: 10.000=1 → 10.001=8 → 10.100=701 */
export const skId = (rf, n) => rf.refId + (n - rf.refNum) * num('sStep', 7);

export const dcKeys = () => Object.keys(state.dcs).sort((a, b) => a - b);

export function saveDc(n, id) {
  const k = String(n), prev = state.dcs[k];
  state.dcs = { ...state.dcs, [k]: { num: n, id, ts: Date.now() } };
  persist.dcs();
  remote.set('dcs/' + k, state.dcs[k]).catch(() => emit('toast', 'No se pudo guardar el DC en la base'));
  emit('changed', 'dcs');
  return { k, prev };
}

export function saveSerieNex(n, id) {
  const serie = serieNex(n), prev = state.scat[serie];
  const vf = prev && prev.vf ? { vf: { ...prev.vf, [n]: id } } : {};   /* lo ya leído se conserva */
  const o = { serie, tipo: 'NEX', refNum: n, refId: id, nStep: num('sNStep', 1), idStep: num('sStep', 7), ...vf, ts: Date.now() };
  return { o: guardarSerie(o), prev };
}

/* lecturas de etiquetas reales (vf = { n: id }); no cambian los IDs calculados */
export function guardarLecturas(serie, vf) {
  const { vf: _, ...o } = state.scat[serie];
  return guardarSerie({ ...o, ...(Object.keys(vf).length ? { vf } : {}), ts: Date.now() });
}

function guardarSerie(o) {
  state.scat = { ...state.scat, [o.serie]: o };
  persist.scat();
  remote.set('sacas/' + o.serie, o).catch(() => emit('toast', 'No se pudo guardar la saca en la base'));
  emit('changed', 'scat');
  return o;
}

export function deleteDc(k) {
  const c = { ...state.dcs }; delete c[k]; state.dcs = c;
  persist.dcs(); remote.del('dcs/' + k).catch(() => {});
  emit('changed', 'dcs');
}

export function deleteSerie(k) {
  const c = { ...state.scat }; delete c[k]; state.scat = c;
  persist.scat(); remote.del('sacas/' + k).catch(() => {});
  emit('changed', 'scat');
}
