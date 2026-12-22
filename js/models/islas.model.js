/* Catálogo de islas: el ID de X1 y el salto bastan para conocer todos los contenedores.
   ovr = { n: id } guarda excepciones: contenedores cuyo ID real no sigue la enumeración
   (el usuario las confirma a mano; no mueven al resto de la isla). */
import { state, persist } from './state.js';
import { num } from './config.model.js';
import { emit } from '../core/bus.js';
import * as remote from '../services/remote.js';

export const contIdSerie = (o, k) => o.base + (k - 1) * o.step;
export const esExcepcion = (o, k) => !!(o.ovr && o.ovr[k] != null);
export const contId = (o, k) => esExcepcion(o, k) ? +o.ovr[k] : contIdSerie(o, k);
export const contName = (o, k) => `${o.L}${k}_${o.cic}`;
export const normL = l => String(l).toUpperCase().trim();

export function saveIsla(L, n, id, fac, cic) {
  const step = num('cStep', 7), c = cic || state.cfg.cic;
  /* las excepciones confirmadas se conservan al recalcular la isla (menos la del contenedor de referencia) */
  const ovr = { ...((state.cat[L] || {}).ovr || {}) }; delete ovr[n];
  const o = { L, base: id - (n - 1) * step, step, cic: c, fac: fac || '', ref: `${L}${n}_${c}`, refId: id, ts: Date.now() };
  if (Object.keys(ovr).length) o.ovr = ovr;
  return guardar(o);
}

/* guarda SOLO este contenedor con un ID fuera de la enumeración; el resto de la isla no cambia.
   Si el ID coincide con el que tocaría por serie, la excepción se quita. */
export function saveExcepcion(L, n, id) {
  const o = { ...state.cat[L], ts: Date.now() }, ovr = { ...(o.ovr || {}) };
  if (id === contIdSerie(o, n)) delete ovr[n]; else ovr[n] = id;
  if (Object.keys(ovr).length) o.ovr = ovr; else delete o.ovr;
  return guardar(o);
}
export const quitarExcepcion = (L, n) => saveExcepcion(L, +n, contIdSerie(state.cat[L], +n));

function guardar(o) {
  state.cat = { ...state.cat, [o.L]: o };
  persist.cat();
  remote.set('islas/' + o.L, o).catch(() => emit('toast', 'No se pudo guardar la isla en la base'));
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
  for (const o of Object.values(state.cat))
    for (const [n, x] of Object.entries(o.ovr || {})) if (+x === +id) return { o, n: +n };
  for (const o of Object.values(state.cat)) {
    const d = id - o.base;
    if (d >= 0 && d % o.step === 0 && d / o.step < 60 && !esExcepcion(o, d / o.step + 1)) return { o, n: d / o.step + 1 };
  }
  return null;
}

/* contenedores usados hoy por la isla L en la programación */
export function usados(L) {
  const i = state.isl.find(x => normL(x.l) === L);
  return i ? i.r.reduce((a, r) => a + (+r.c || 0), 0) : 0;
}
/* cuántos contenedores mostrar en el catálogo */
export const largoCatalogo = o => Math.max(usados(o.L), Math.round((o.refId - o.base) / o.step) + 1, ...Object.keys(o.ovr || {}).map(Number));

export const listaTxt = (o, n) => Array.from({ length: n }, (_, k) => `${contName(o, k + 1)}\t${contId(o, k + 1)}`).join('\n');
