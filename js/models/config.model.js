/* Reglas de numeración (Ajustes) y día de la programación */
import { state, persist } from './state.js';
import { CFG_DEFAULTS } from '../config/constants.js';
import { hoy } from '../core/fechas.js';
import { emit } from '../core/bus.js';
import * as remote from '../services/remote.js';

/* valor numérico de un campo, con respaldo si está vacío o en 0 */
export const num = (f, fallback) => +state.cfg[f] || fallback;

export function setField(f, v) { state.cfg[f] = String(v); emit('changed', 'cfg'); }

export function reset() { Object.assign(state.cfg, CFG_DEFAULTS); emit('changed', 'cfg'); }

/* el n.º NEX parte en la base del día: lunes 10.000 … sábado 60.000 */
export function setDia(d) {
  state.cfg.dia = String(d);
  state.cfg.sNum = String(d * 10000);
  state.cfg.diaF = hoy();
  emit('changed', 'cfg');
}

/* "Continuar desde aquí": la próxima saca/ID parte después de val */
export const CONTINUAR = { sId: ['sStep', 'ID NEX'], dNum: ['dNStep', 'N.º DC'], dId: ['dStep', 'ID DC'] };
export function continuarDesde(f, val) {
  state.cfg[f] = String(+val + +state.cfg[CONTINUAR[f][0]]);
  emit('changed', 'cfg');
  return state.cfg[f];
}

/* guarda la numeración (local y, si hay base, remota; con debounce salvo now) */
let cfgQ = Promise.resolve(), cfgT;
export function saveCfg(now) {
  clearTimeout(cfgT);
  const go = () => {
    persist.prog();
    if (!remote.online()) return;
    cfgQ = cfgQ
      .then(() => remote.set('config/numeracion', { ...state.cfg, ts: Date.now() }))
      .then(() => emit('sync', 'Guardado en la base', 'ok'))
      .catch(e => { emit('sync', 'Error al guardar', 'err'); console.warn(e); });
  };
  now ? go() : cfgT = setTimeout(go, 600);
}
