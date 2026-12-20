/* Sincronización con la base remota (si existe). Sin base, la app queda en modo local. */
import { emit } from '../core/bus.js';
import { state, persist } from '../models/state.js';
import { applyRemote, progDoc } from '../models/programacion.model.js';
import { setProgs } from '../models/historial.model.js';
import { CFG_FIELDS } from '../config/constants.js';
import { hoy } from '../core/fechas.js';
import * as remote from '../services/remote.js';

/* reemplaza un catálogo completo con lo que llegó de la base */
function catalogo(nombre, key, valido, id, save) {
  remote.onCollection(nombre, qs => {
    if (qs.metadata.fromCache && qs.empty) return;
    const c = {};
    qs.docs.forEach(d => { const o = d.data(); if (o && valido(o)) c[id(o)] = o; });
    state[key] = c; save();
    emit('changed', key);
  }, () => {});
}

export async function init() {
  const to = setTimeout(() => emit('sync', 'Sin conexión a la base', 'err'), 10000);
  await remote.connect();
  if (!remote.online()) { clearTimeout(to); emit('sync', 'Solo en este navegador', 'err'); emit('saveState', 'local'); return; }

  remote.onDoc(progDoc(), sn => {
    if (!sn.exists || sn.metadata.hasPendingWrites) return;
    const d = sn.data(); if (!d || !Array.isArray(d.isl)) return;
    if (applyRemote(d)) emit('saveState', 'ok');
  }, () => emit('saveState', 'err'));

  remote.onDoc('config/numeracion', sn => {
    clearTimeout(to);
    if (!sn.metadata.fromCache) emit('sync', 'Conectado', 'ok');
    if (!sn.exists || sn.metadata.hasPendingWrites) return;
    if (document.activeElement && CFG_FIELDS.includes(document.activeElement.id)) return;
    const d = { ...sn.data() };
    if (d.diaF !== hoy()) { delete d.dia; delete d.diaF; delete d.sNum; }
    let ch = false;
    CFG_FIELDS.forEach(f => { if (d[f] != null && String(d[f]) !== state.cfg[f]) { state.cfg[f] = String(d[f]); ch = true; } });
    if (ch) emit('changed', 'cfg');
  }, () => { clearTimeout(to); emit('sync', 'Error de conexión', 'err'); });

  remote.onCollection('programaciones', qs => { clearTimeout(to); setProgs(qs.docs.map(d => d.data())); },
    () => emit('sync', 'Error de conexión', 'err'), { orderBy: ['ts', 'desc'], limit: 300 });

  catalogo('dcs', 'dcs', o => isFinite(o.num) && isFinite(o.id), o => String(o.num), persist.dcs);
  catalogo('sacas', 'scat', o => o.serie && o.serie !== 'DC' && isFinite(o.refId), o => o.serie, persist.scat);
  catalogo('islas', 'cat', o => o.L && isFinite(o.base), o => o.L, persist.cat);
}
