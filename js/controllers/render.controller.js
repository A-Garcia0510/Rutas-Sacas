/* Orquestador de renderizado.
   Los modelos emiten 'changed' con lo que cambió; aquí se juntan los cambios del mismo
   ciclo (microtask) y se redibujan solo las vistas afectadas. */
import { on, emit } from '../core/bus.js';
import { state } from '../models/state.js';
import { computePlan, store } from '../models/programacion.model.js';
import { reindex } from '../models/historial.model.js';
import * as programarView from '../views/programar.view.js';
import * as planillaView from '../views/planilla.view.js';
import * as islasView from '../views/islas.view.js';
import * as sacasView from '../views/sacas.view.js';
import * as historialView from '../views/historial.view.js';
import * as ajustesView from '../views/ajustes.view.js';
import * as headerView from '../views/header.view.js';

/* recalcula la programación y redibuja todo lo que depende de ella */
export function build() {
  const r = computePlan();
  state.plan = r.plan;
  ajustesView.fillCfg();
  programarView.renderRutas();
  programarView.renderResumen(r.resumen);
  programarView.renderAvisos(r.avisos);
  programarView.renderProximas(r.next);
  programarView.renderIslasIndex();
  planillaView.render();
  headerView.setCiclo(state.cfg.cic);
  store();
}

const dirty = new Set();
let queued = false;
const has = (...k) => k.some(x => dirty.has(x) || dirty.has('all'));

function flush() {
  queued = false;
  build();
  if (has('cat', 'isl', 'ver')) islasView.render();
  if (has('scat', 'dcs', 'cfg', 'verSk')) sacasView.render();
  if (has('progs')) { reindex(); historialView.render(); }
  if (has('cat', 'scat', 'dcs', 'progs')) { ajustesView.renderDatos(); ajustesView.renderAvisoRespaldo(); }
  if (has('cat', 'scat', 'dcs')) emit('etiquetas:refresh');
  dirty.clear();
}

export function init() {
  on('changed', what => {
    dirty.add(what);
    if (!queued) { queued = true; queueMicrotask(flush); }
  });
}
