/* Respaldo (descarga/restauración JSON) y borrado de registros guardados */
import { state, persist } from './state.js';
import { saveCfg } from './config.model.js';
import { normalizeIsl, snapshotIsl, store } from './programacion.model.js';
import { setMarks } from './marks.model.js';
import { CFG_FIELDS, BACKUP_APP } from '../config/constants.js';
import { readRaw, writeRaw } from '../core/storage.js';
import { emit } from '../core/bus.js';
import * as remote from '../services/remote.js';

export const ultimoRespaldo = () => +readRaw('bk') || 0;
export const marcarRespaldo = () => writeRaw('bk', String(Date.now()));

/* «Más tarde»: el recordatorio vuelve al día siguiente */
export const posponerAviso = () => writeRaw('bkp', String(Date.now()));
export const avisoPospuesto = () => Date.now() - (+readRaw('bkp') || 0) < 864e5;

/* mapa n.º → ID (excepciones ovr, verificados vf): solo enteros positivos */
function mapaOk(campo, v) {
  if (!v || typeof v !== 'object') return {};
  const m = {};
  for (const [n, id] of Object.entries(v)) if (/^\d+$/.test(n) && +n > 0 && Number.isInteger(+id) && +id > 0) m[n] = +id;
  return Object.keys(m).length ? { [campo]: m } : {};
}
/* tramos de una isla: [{ n > 1, id }] ordenados y sin repetir n.º */
function tramosOk(v) {
  if (!Array.isArray(v)) return {};
  const t = v.filter(x => x && Number.isInteger(+x.n) && +x.n > 1 && Number.isInteger(+x.id) && +x.id > 0)
    .map(x => ({ n: +x.n, id: +x.id })).sort((a, b) => a.n - b.n).filter((x, i, a) => !i || a[i - 1].n !== x.n);
  return t.length ? { tramos: t } : {};
}

export function buildBackup() {
  return {
    app: BACKUP_APP, version: 2, fecha: new Date().toISOString(),
    islas: state.cat, sacas: state.scat, dcs: state.dcs, config: { ...state.cfg },
    programacion: { isl: snapshotIsl(), dia: state.cfg.dia },
    historial: state.progs, marcas: [...state.marks],
  };
}

/* valida y limpia un respaldo. Devuelve { error } o el respaldo limpio */
export function parseBackup(o) {
  const ok = o && o.app === BACKUP_APP && typeof o.islas === 'object' && typeof o.sacas === 'object' && typeof o.dcs === 'object';
  if (!ok) return { error: 'Ese archivo no es un respaldo de esta plataforma.' };
  const clean = { fecha: String(o.fecha || '').slice(0, 10), islas: {}, sacas: {}, dcs: {} };
  Object.values(o.islas).forEach(x => { if (x && /^[A-Z]{1,3}$/.test(x.L) && isFinite(x.base) && isFinite(x.step)) clean.islas[x.L] = { L: x.L, base: +x.base, step: +x.step, cic: String(x.cic || 'AM1'), fac: String(x.fac || ''), ref: String(x.ref || ''), refId: +x.refId || +x.base, ...tramosOk(x.tramos), ...mapaOk('ovr', x.ovr), ...mapaOk('vf', x.vf), ts: Date.now() }; });
  Object.values(o.sacas).forEach(x => { if (x && /^NEX[1-6]$/.test(x.serie) && isFinite(x.refNum) && isFinite(x.refId)) clean.sacas[x.serie] = { serie: x.serie, tipo: 'NEX', refNum: +x.refNum, refId: +x.refId, nStep: +x.nStep || 100, idStep: +x.idStep || 7, ...mapaOk('vf', x.vf), ts: Date.now() }; });
  Object.values(o.dcs).forEach(x => { if (x && isFinite(x.num) && isFinite(x.id)) clean.dcs[String(+x.num)] = { num: +x.num, id: +x.id, ts: Date.now() }; });
  const pr = o.programacion; if (pr && Array.isArray(pr.isl) && pr.isl.every(i => i && Array.isArray(i.r))) clean.prog = pr;
  if (Array.isArray(o.historial)) clean.hist = o.historial.filter(h => h && typeof h.id === 'string' && isFinite(h.ts));
  if (Array.isArray(o.marcas)) clean.marcas = o.marcas.filter(x => typeof x === 'string');
  if (o.config && typeof o.config === 'object') clean.cfg = o.config;
  return clean;
}

/* aplica un respaldo limpio. rep=true reemplaza todo; si no, suma catálogos e historial */
export async function applyBackup(p, rep) {
  const writes = [], dels = [];
  for (const [k, v] of Object.entries(p.islas)) writes.push(['islas/' + k, v]);
  for (const [k, v] of Object.entries(p.sacas)) writes.push(['sacas/' + k, v]);
  for (const [k, v] of Object.entries(p.dcs)) writes.push(['dcs/' + k, v]);
  if (rep) {
    Object.keys(state.cat).forEach(k => { if (!p.islas[k]) dels.push('islas/' + k); });
    Object.keys(state.scat).forEach(k => { if (!p.sacas[k]) dels.push('sacas/' + k); });
    Object.keys(state.dcs).forEach(k => { if (!p.dcs[k]) dels.push('dcs/' + k); });
  }
  state.cat = rep ? { ...p.islas } : { ...state.cat, ...p.islas };
  state.scat = rep ? { ...p.sacas } : { ...state.scat, ...p.sacas };
  state.dcs = rep ? { ...p.dcs } : { ...state.dcs, ...p.dcs };
  persist.cat(); persist.scat(); persist.dcs();
  let fail = 0;
  if (remote.online()) {
    for (const [pth, v] of writes) { try { await remote.set(pth, v); } catch (_) { fail++; } }
    for (const pth of dels) { try { await remote.del(pth); } catch (_) { fail++; } }
  }
  if (p.hist && p.hist.length) {
    const m = new Map(state.progs.map(h => [h.id, h]));
    p.hist.forEach(h => { if (rep || !m.has(h.id)) m.set(h.id, h); });
    state.progs = [...m.values()].sort((a, b) => b.ts - a.ts); persist.hist();
    if (remote.online()) for (const h of p.hist) { try { await remote.set('programaciones/' + h.id, h); } catch (_) { fail++; } }
  }
  if (rep && p.cfg) { CFG_FIELDS.forEach(f => { if (p.cfg[f] != null) state.cfg[f] = String(p.cfg[f]); }); saveCfg(true); }
  if (rep && p.prog) {
    state.isl = normalizeIsl(p.prog.isl);
    if (p.prog.dia) state.cfg.dia = String(p.prog.dia);
    store();
  }
  if (rep && p.marcas) setMarks(p.marcas);
  emit('changed', 'all');
  return { fail, writes: writes.length, dels: dels.length };
}

const mapaDe = path => {
  const [col, id] = path.split('/');
  const m = { islas: ['cat', persist.cat], sacas: ['scat', persist.scat], dcs: ['dcs', persist.dcs] }[col];
  return m && { key: m[0], guardar: m[1], id };
};

/* ejecuta un cambio sobre un registro del catálogo ('islas/G', 'sacas/NEX1', 'dcs/515') y devuelve una
   función que lo deja como estaba. Si el registro volvió a cambiar después, no lo pisa y devuelve false */
export function conDeshacer(path, cambio) {
  const { key, guardar, id } = mapaDe(path), antes = state[key][id];
  cambio();
  const ts = (state[key][id] || {}).ts;
  return () => {
    if (!antes || (state[key][id] || {}).ts !== ts) return false;
    const o = { ...antes, ts: Date.now() };
    state[key] = { ...state[key], [id]: o }; guardar();
    remote.set(path, o).catch(() => emit('toast', 'No se pudo guardar en la base'));
    emit('changed', key);
    return true;
  };
}

/* borra un registro de catálogo por ruta 'islas/G', 'sacas/NEX1' o 'dcs/515' */
export async function deleteRecord(path) {
  const m = mapaDe(path);
  if (m) { const c = { ...state[m.key] }; delete c[m.id]; state[m.key] = c; m.guardar(); emit('changed', m.key); }
  try { await remote.del(path); return true; } catch (_) { return false; }
}
