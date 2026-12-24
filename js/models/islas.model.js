/* Catálogo de islas: el ID de X1 y el salto bastan para conocer todos los contenedores.
   Cuando la etiqueta real no sigue esa enumeración, la isla guarda (todo confirmado a mano):
     tramos = [{ n, id }]  desde Xn el ID es id y sigue saltando de step hasta el siguiente tramo
                          (la serie "se corrió" desde ese punto)
     ovr    = { n: id }   excepciones sueltas: solo ese contenedor, el resto no se mueve
     vf     = { n: id }   contenedores verificados: el ID que se leyó de su etiqueta real.
                          Si después la isla cambia y ya no coincide, se ve como "leído distinto". */
import { state, persist } from './state.js';
import { num } from './config.model.js';
import { emit } from '../core/bus.js';
import * as remote from '../services/remote.js';

/* tramo vigente para el contenedor k (o null si sigue la base) */
const tramoDe = (o, k) => { let t = null; for (const x of o.tramos || []) if (x.n <= k) t = x; return t; };
/* ID por enumeración (base + tramos), sin excepciones sueltas */
export const contIdSerie = (o, k) => { const t = tramoDe(o, k); return t ? t.id + (k - t.n) * o.step : o.base + (k - 1) * o.step; };
export const esExcepcion = (o, k) => !!(o.ovr && o.ovr[k] != null);
export const contId = (o, k) => esExcepcion(o, k) ? +o.ovr[k] : contIdSerie(o, k);
export const contName = (o, k) => `${o.L}${k}_${o.cic}`;
export const normL = l => String(l).toUpperCase().trim();
/* n.º del contenedor de referencia ('G5_AM1' → 5) */
const refN = o => +((/^[A-Z]+(\d+)_/.exec(o.ref || '') || [])[1] || Math.round((o.refId - o.base) / o.step) + 1);

/* estado de un contenedor en el catálogo:
   origen: base | tramo | exc     ver: ok (leído y coincide) | mal (se leyó otro ID) | '' (solo calculado) */
export function estadoCont(o, k) {
  const id = contId(o, k), t = tramoDe(o, k), leido = o.vf && o.vf[k] != null ? +o.vf[k] : null;
  return { id, origen: esExcepcion(o, k) ? 'exc' : t ? 'tramo' : 'base', tramo: t, leido, ver: leido == null ? '' : leido === id ? 'ok' : 'mal' };
}

/* último contenedor verificado (0 si no hay): hasta aquí se listan los contenedores y se generan QR.
   Más allá los IDs son solo calculados y pueden ser de otra isla. Sube solo al verificar otro. */
export const maxVerificado = o => Math.max(0, ...Object.keys(o.vf || {}).map(Number).filter(n => +o.vf[n] === contId(o, n)));
/* ¿se leyó su etiqueta real y coincide? (si no, su ID es solo calculado) */
export const verificado = (o, k) => estadoCont(o, k).ver === 'ok';
/* ¿se puede generar el QR de este contenedor? (dentro de lo verificado y sin una lectura que lo contradiga) */
export function puedeQR(o, k) {
  const e = estadoCont(o, k);
  return k >= 1 && k <= maxVerificado(o) && e.id > 0 && e.ver !== 'mal';
}

/* deja la isla en su forma mínima: sin tramos que no cambian nada ni excepciones iguales a la serie */
function normalizar(o) {
  const tr = [...(o.tramos || [])].filter(t => t.n > 1).sort((a, b) => a.n - b.n), out = [];
  for (const t of tr) {
    if (out.length && out[out.length - 1].n === t.n) out.pop();
    if (contIdSerie({ ...o, tramos: out }, t.n) !== t.id) out.push(t);
  }
  if (out.length) o.tramos = out; else delete o.tramos;
  const ovr = {};
  for (const [n, id] of Object.entries(o.ovr || {})) if (+id !== contIdSerie(o, +n)) ovr[n] = +id;
  if (Object.keys(ovr).length) o.ovr = ovr; else delete o.ovr;
  if (o.vf && !Object.keys(o.vf).length) delete o.vf;
  /* la referencia mostrada debe seguir siendo cierta */
  const rn = refN(o);
  if (!(rn >= 1 && contId(o, rn) === o.refId)) { o.ref = `${o.L}1_${o.cic}`; o.refId = o.base; }
  return o;
}

const copia = L => { const o = state.cat[L]; return { ...o, tramos: [...(o.tramos || [])], ovr: { ...(o.ovr || {}) }, vf: { ...(o.vf || {}) }, ts: Date.now() }; };

/* registra la isla (o la recalcula entera) a partir de un contenedor: toda la isla vuelve a una sola serie.
   Las excepciones sueltas y lo verificado se conservan; los tramos se descartan. */
export function saveIsla(L, n, id, fac, cic) {
  const step = num('cStep', 7), c = cic || state.cfg.cic, prev = state.cat[L] || {};
  const ovr = { ...(prev.ovr || {}) }; delete ovr[n];
  const o = { L, base: id - (n - 1) * step, step, cic: c, fac: fac || '', ref: `${L}${n}_${c}`, refId: id, ovr, vf: { ...(prev.vf || {}), [n]: id }, ts: Date.now() };
  return guardar(normalizar(o));
}

/* SOLO este contenedor con un ID fuera de la enumeración; el resto de la isla no cambia.
   Si el ID coincide con el que tocaría por serie, la excepción se quita. */
export function saveExcepcion(L, n, id) {
  const o = copia(L); o.ovr[n] = id; o.vf[n] = id;
  return guardar(normalizar(o));
}

/* desde Xn en adelante (hasta el siguiente tramo) la serie se corre: Xn = id, Xn+1 = id + step… */
export function saveTramo(L, n, id) {
  const o = copia(L);
  delete o.ovr[n]; o.vf[n] = id;
  if (n === 1) {
    /* corrido desde X1: es la base de la isla; los tramos posteriores se mantienen */
    o.base = id;
  } else o.tramos = [...o.tramos.filter(t => t.n !== n), { n, id }];
  return guardar(normalizar(o));
}

export function quitarExcepcion(L, n) { const o = copia(L); delete o.ovr[n]; return guardar(normalizar(o)); }
export function quitarTramo(L, n) { const o = copia(L); o.tramos = o.tramos.filter(t => t.n !== +n); return guardar(normalizar(o)); }
export function quitarVerificados(L) { const o = copia(L); o.vf = {}; return guardar(normalizar(o)); }

/* se leyó la etiqueta real y coincide con el catálogo: queda verificada (solo escribe si es nuevo) */
export function marcarVerificado(L, n, id) {
  const o = state.cat[L]; if (!o || contId(o, n) !== id || (o.vf && +o.vf[n] === id)) return;
  const c = copia(L); c.vf[n] = id; guardar(normalizar(c));
}

/* Verificación: reescribe X1…Xhasta con los IDs deseados (deseado[n]) usando la menor cantidad de
   tramos y excepciones. Lo que está después de "hasta" sigue el último tramo (y se conservan los
   tramos/excepciones que ya hubiera más allá). leidos = { n: id } escaneados → quedan verificados. */
export function reconstruir(L, hasta, deseado, leidos) {
  const o0 = state.cat[L], s = o0.step, runs = [];
  for (let n = 1; n <= hasta; n++) {
    const v = deseado[n], r = runs[runs.length - 1];
    if (r && v === r.id + (n - r.a) * s) r.b = n; else runs.push({ a: n, b: n, id: v });
  }
  const segs = [], ovr = {}, proj = (g, n) => g.id + (n - g.a) * s;
  for (let i = 0; i < runs.length; i++) {
    const r = runs[i], nx = runs[i + 1], pv = segs[segs.length - 1];
    /* un contenedor suelto entre dos partes de la misma serie es una excepción, no dos tramos */
    if (r.a === r.b && nx && pv && proj(pv, nx.a) === nx.id) { ovr[r.a] = r.id; i++; continue; }
    /* X1 suelto y desde X2 otra serie: X1 es la excepción */
    if (r.a === r.b && nx && !pv) { segs.push({ a: 1, id: nx.id - (nx.a - 1) * s }); ovr[r.a] = r.id; i++; continue; }
    segs.push({ a: r.a, id: r.id });
  }
  const o = copia(L);
  o.base = segs[0].id;
  o.tramos = [...segs.slice(1).map(g => ({ n: g.a, id: g.id })), ...o.tramos.filter(t => t.n > hasta)];
  o.ovr = { ...Object.fromEntries(Object.entries(o.ovr).filter(([n]) => +n > hasta)), ...ovr };
  Object.entries(leidos).forEach(([n, id]) => { o.vf[n] = +id; });
  return guardar(normalizar(o));
}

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

/* ¿a qué isla/contenedor corresponde este ID? Primero entre lo verificado de todas las islas: un ID
   calculado más allá puede coincidir con uno real de otra isla (A23 calculado = B10 verificado). */
export function findById(id) {
  for (const o of Object.values(state.cat))
    for (let n = maxVerificado(o); n >= 1; n--) if (contId(o, n) === +id && puedeQR(o, n)) return { o, n };
  return findCalculado(id);
}
/* excepciones primero, luego cada tramo de la serie */
function findCalculado(id) {
  for (const o of Object.values(state.cat))
    for (const [n, x] of Object.entries(o.ovr || {})) if (+x === +id) return { o, n: +n };
  for (const o of Object.values(state.cat)) {
    const lim = Math.max(60, largoCatalogo(o)), tr = o.tramos || [];
    const segs = [{ a: 1, id: o.base }, ...tr.map(t => ({ a: t.n, id: t.id }))];
    for (let i = 0; i < segs.length; i++) {
      const g = segs[i], fin = Math.min(lim, i + 1 < segs.length ? segs[i + 1].a - 1 : lim), d = id - g.id;
      if (d < 0 || d % o.step) continue;
      const n = g.a + d / o.step;
      if (n <= fin && !esExcepcion(o, n)) return { o, n };
    }
  }
  return null;
}

/* contenedores usados hoy por la isla L en la programación */
export function usados(L) {
  const i = state.isl.find(x => normL(x.l) === L);
  return i ? i.r.reduce((a, r) => a + (+r.c || 0), 0) : 0;
}
/* cuántos contenedores mostrar en el catálogo */
export const largoCatalogo = o => Math.max(usados(o.L), refN(o),
  ...Object.keys(o.ovr || {}).map(Number), ...Object.keys(o.vf || {}).map(Number), ...(o.tramos || []).map(t => t.n));

export const listaTxt = (o, n) => Array.from({ length: n }, (_, k) => `${contName(o, k + 1)}\t${contId(o, k + 1)}`).join('\n');
