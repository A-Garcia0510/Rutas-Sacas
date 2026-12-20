/* Catálogo de islas: el ID de X1 y el salto bastan para conocer todos los contenedores */
import { state, persist } from './state.js';
import { num } from './config.model.js';
import { emit } from '../core/bus.js';
import * as remote from '../services/remote.js';

export const contId = (o, k) => o.base + (k - 1) * o.step;
export const contName = (o, k) => `${o.L}${k}_${o.cic}`;
export const normL = l => String(l).toUpperCase().trim();

export function saveIsla(L, n, id, fac, cic) {
  const step = num('cStep', 7), c = cic || state.cfg.cic;
  const o = { L, base: id - (n - 1) * step, step, cic: c, fac: fac || '', ref: `${L}${n}_${c}`, refId: id, ts: Date.now() };
  state.cat = { ...state.cat, [L]: o };
  persist.cat();
  remote.set('islas/' + L, o).catch(() => emit('toast', 'No se pudo guardar la isla en la base'));
  emit('changed', 'cat');
  return o;
}

export function deleteIsla(L) {
  const c = { ...state.cat }; delete c[L]; state.cat = c;
  persist.cat(); remote.del('islas/' + L).catch(() => {});
  emit('changed', 'cat');
}

/* ¿a qué isla/contenedor corresponde este ID? */
export function findById(id) {
  for (const o of Object.values(state.cat)) {
    const d = id - o.base;
    if (d >= 0 && d % o.step === 0 && d / o.step < 60) return { o, n: d / o.step + 1 };
  }
  return null;
}

/* contenedores usados hoy por la isla L en la programación */
export function usados(L) {
  const i = state.isl.find(x => normL(x.l) === L);
  return i ? i.r.reduce((a, r) => a + (+r.c || 0), 0) : 0;
}
/* cuántos contenedores mostrar en el catálogo */
export const largoCatalogo = o => Math.max(usados(o.L), Math.round((o.refId - o.base) / o.step) + 1);

export const listaTxt = (o, n) => Array.from({ length: n }, (_, k) => `${contName(o, k + 1)}\t${contId(o, k + 1)}`).join('\n');
