/* Historial de programaciones (una por fecha y ciclo) e índice de búsqueda valor → ubicación */
import { state, persist } from './state.js';
import { snapshotIsl } from './programacion.model.js';
import { todoTxt } from './export.model.js';
import { fechaISO } from '../core/fechas.js';
import { emit } from '../core/bus.js';
import * as remote from '../services/remote.js';

let idx = new Map();

export function reindex() {
  idx = new Map();
  const put = (k, o) => { k = String(k).toUpperCase(); if (!idx.has(k)) idx.set(k, []); idx.get(k).push(o); };
  state.progs.forEach(h => (h.plan || []).forEach(p => (p.rutas || []).forEach((r, ri) => (r.cont || []).forEach(c => {
    const base = { fecha: h.fecha, isla: p.L, ruta: ri + 1, madre: r.madre, cont: c.n, cid: c.id };
    put(c.n, { ...base, que: 'Contenedor' }); put(c.id, { ...base, que: 'ID contenedor' });
    (c.sac || []).forEach(x => { const o = { ...base, tipo: x.t, num: x.n, sid: x.id }; put(x.n, { ...o, que: 'N.º ' + x.t }); put(x.id, { ...o, que: 'ID ' + x.t }); });
  }))));
}
export const lookup = q => idx.get(String(q).toUpperCase()) || [];

export function buscar(q) {
  q = q.trim().toUpperCase();
  return state.progs.map((h, i) => ({ h, i })).filter(({ h }) => !q || (h.txt || '').toUpperCase().includes(q));
}

export function totales(h) {
  if (h.tot) return h.tot;
  const c = (h.plan || []).flatMap(p => (p.rutas || []).flatMap(r => r.cont || [])), sa = c.flatMap(x => x.sac || []);
  return { rutas: (h.plan || []).reduce((a, p) => a + (p.rutas || []).length, 0), cont: c.length, nex: sa.filter(x => x.t === 'NEX').length, dc: sa.filter(x => x.t === 'DC').length };
}

export function setProgs(list) { state.progs = list; emit('changed', 'progs'); }

/* guarda la programación de hoy en el historial. Devuelve { ok, existed, error } */
export async function guardarHoy() {
  const v = state.cfg, plan = state.plan;
  const tc = plan.reduce((a, p) => a + p.nC, 0);
  if (!tc) return { ok: false, error: 'No hay contenedores que guardar' };
  const d = new Date(), f = fechaISO(d), id = f + '_' + String(v.cic).replace(/[^A-Za-z0-9_-]/g, '');
  const rec = {
    id, fiso: f, dia: +v.dia, cic: v.cic, sNum: +v.sNum, ts: d.getTime(),
    fecha: d.toLocaleDateString('es-CL') + ' ' + d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }),
    isl: JSON.parse(JSON.stringify(snapshotIsl())),
    plan: JSON.parse(JSON.stringify(plan)),
    tot: { rutas: plan.reduce((a, p) => a + p.rutas.length, 0), cont: tc, nex: plan.reduce((a, p) => a + p.nN, 0), dc: plan.reduce((a, p) => a + p.nD, 0) },
    txt: todoTxt(),
  };
  const existed = state.progs.some(h => h.id === id);
  try {
    if (remote.online()) await remote.set('programaciones/' + id, rec);
    else { state.progs = [rec, ...state.progs.filter(h => h.id !== id)]; persist.hist(); emit('changed', 'progs'); }
  } catch (e) {
    return { ok: false, error: e && e.code === 'quota_exceeded' ? 'La base de datos está llena' : 'No se pudo guardar. Intenta de nuevo.' };
  }
  return { ok: true, existed };
}
