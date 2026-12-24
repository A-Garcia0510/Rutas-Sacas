/* Verificación de una serie NEX leyendo una saca de cada 5 (10.000, 10.500, 11.000…; o de cada 10).
   Solo compara la etiqueta real con el ID calculado: nunca cambia los IDs de la serie.
   Si entre dos lecturas cambia la diferencia, se pide la del medio hasta ubicar dónde empieza el cambio.
   Las lecturas se guardan en la serie (vf = { n: id }); aquí solo queda qué serie se está revisando. */
import { state } from './state.js';
import { read, write, remove } from '../core/storage.js';
import { skId, serieNex, guardarLecturas } from './sacas.model.js';
import { num } from './config.model.js';
import { emit } from '../core/bus.js';

export const CADA = [5, 10];
let ver = read('verifSk', null);
const guardar = () => { write('verifSk', ver); emit('changed', 'verSk'); };

/* { serie, cada, hasta } (solo si la serie sigue registrada) */
export const activa = () => (ver && state.scat[ver.serie] ? ver : null);
const baseDe = serie => +serie.slice(3) * 10000;
const saltoDe = o => +o.nStep || num('sNStep', 100);
const ajustar = (serie, cada, n) => {
  const b = baseDe(serie), p = cada * saltoDe(state.scat[serie]);
  return b + Math.min(Math.floor(9999 / p), Math.max(1, Math.ceil(((+n || 0) - b) / p))) * p;
};

export function iniciar(serie) {
  const leidos = Object.keys(state.scat[serie].vf || {}).map(Number), b = baseDe(serie);
  ver = { serie, cada: 5, hasta: ajustar(serie, 5, Math.max(b + 25 * saltoDe(state.scat[serie]), ...leidos)) };
  guardar();
}
export function terminar() { ver = null; remove('verifSk'); emit('changed', 'verSk'); }
export function setHasta(n) { if (activa()) { ver = { ...ver, hasta: ajustar(ver.serie, ver.cada, n) }; guardar(); } }
export function setCada(c) { if (activa() && CADA.includes(+c)) { ver = { ...ver, cada: +c, hasta: ajustar(ver.serie, +c, ver.hasta) }; guardar(); } }

/* anota una lectura; false si la saca no es de la serie en revisión */
export function leer(n, id) {
  const v = activa(); if (!v || serieNex(n) !== v.serie) return false;
  guardarLecturas(v.serie, { ...(state.scat[v.serie].vf || {}), [n]: id });
  return true;
}
export function borrarLectura(n) {
  const v = activa(); if (!v) return;
  const vf = { ...(state.scat[v.serie].vf || {}) }; delete vf[n];
  guardarLecturas(v.serie, vf);
}

/* filas:   { n, calc, id (leído o null), dif }
   cambios: { a, b, dif, exacto } entre las lecturas a y b cambia la diferencia; exacto = son sacas seguidas
   pend:    n.º por leer; primero los que ubican un cambio */
export function analizar(v = activa()) {
  const o = state.scat[v.serie], salto = saltoDe(o), vf = o.vf || {}, b0 = baseDe(v.serie);
  const lect = Object.keys(vf).map(Number).sort((a, b) => a - b), dif = n => +vf[n] - skId(o, n);
  const puntos = [], medios = [], cambios = [];
  for (let n = b0; n <= v.hasta; n += v.cada * salto) puntos.push(n);
  for (let i = 1; i < lect.length; i++) {
    const a = lect[i - 1], b = lect[i];
    if (dif(a) === dif(b)) continue;
    const exacto = b - a <= salto;
    cambios.push({ a, b, dif: dif(b), exacto });
    if (!exacto) medios.push(a + Math.max(1, Math.floor((b - a) / salto / 2)) * salto);
  }
  const falta = n => vf[n] == null;
  const pend = [...new Set([...medios, ...puntos])].filter(falta);
  const filas = [...new Set([...puntos, ...medios, ...lect])].sort((a, b) => a - b)
    .map(n => ({ n, calc: skId(o, n), id: falta(n) ? null : +vf[n], dif: falta(n) ? 0 : dif(n) }));
  return { o, filas, cambios, pend, leidos: lect.length, malos: lect.filter(n => dif(n)).length };
}
