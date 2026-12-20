/* Controlador del buscador/escáner de la cabecera (tecla /).
   - Enter o "Buscar": si es un QR lo registra; luego busca en la programación de hoy.
   - Mientras escribes: muestra coincidencias en vivo (sin registrar nada). */
import { $, copy, toast } from '../core/dom.js';
import { state } from '../models/state.js';
import { parseQR, registerQR, qrTexto as nombreQR } from '../models/lector.model.js';
import { findById, listaTxt, usados } from '../models/islas.model.js';
import { lookup } from '../models/historial.model.js';
import { buscarEnPlan, nexFueraDePlan, norm } from '../models/buscador.model.js';
import { toggleOk } from '../models/programacion.model.js';
import { rutaConCabecera } from '../models/export.model.js';
import { itemFromPlan } from '../models/etiquetas.model.js';
import { continuarDesde, saveCfg, CONTINUAR } from '../models/config.model.js';
import { NM } from '../config/constants.js';
import { regHtml } from '../views/lector.view.js';
import * as scanView from '../views/scan.view.js';
import * as zoomView from '../views/zoom.view.js';
import { cellClick } from './shared.controller.js';
import { irAContenedor } from './programar.controller.js';
import { openZoom } from './zoom.controller.js';
import { current, go } from './router.controller.js';

let ultimo = '';   // última búsqueda (texto normal, no el JSON del QR), para refrescar resultados
const ids = s => s.split('.').map(Number);
/* los cambios del modelo se redibujan en una microtask: esperamos a que el plan esté al día */
const despues = fn => queueMicrotask(fn);


/* QR: registra en el catálogo y muestra dónde está hoy */
function escanearQR(q) {
  const r = registerQR(q), reg = regHtml(r);
  ultimo = nombreQR(q);
  if (r.st === 'conflict') { scanView.setHtml(reg); return; }
  despues(() => {
    const m = buscarEnPlan(ultimo, { exact: true });
    if (m.length) scanView.resultados(m, reg);
    else if (q.kind === 'cont' && state.cat[q.L]) { scanView.isla(state.cat[q.L], q.n, ''); scanView.prependHtml(reg + scanView.nota('No está en la programación de hoy.')); }
    else scanView.setHtml(reg + scanView.nota('No está en la programación de hoy.'));
  });
}

/* texto libre. live=true: no muestra mensajes de "no encontrado" (solo resultados útiles) */
function buscar(raw, live) {
  ultimo = raw;
  const m = buscarEnPlan(raw);
  if (m.length) { scanView.resultados(m); return true; }
  const t = norm(raw), nm = NM.exec(t), fuera = scanView.nota('No está en la programación de hoy. Datos del catálogo:');
  if (nm && state.cat[nm[1]]) { scanView.isla(state.cat[nm[1]], +nm[2], ''); scanView.prependHtml(fuera); return true; }
  if (/^\d+$/.test(t)) {
    const f = findById(+t); if (f) { scanView.isla(f.o, f.n, ''); scanView.prependHtml(fuera); return true; }
    const nx = nexFueraDePlan(t); if (nx) { scanView.nexFuera(nx); return true; }
  }
  const hits = lookup(t);
  if (hits.length) { scanView.hits(raw, hits); return true; }
  if (live) return false;
  if (/^\d+$/.test(t)) scanView.numeroDesconocido(raw, t);
  else scanView.noReconocido(raw, nm ? nm[1] : '');
  return true;
}

let liveT;
function onEnter() {
  clearTimeout(liveT);
  const raw = $('#scIn').value.trim(); if (!raw) return;
  const q = parseQR(raw);
  if (q) escanearQR(q); else buscar(raw, false);
  $('#scIn').select();
  scanView.open();
  scanView.setLast(q ? nombreQR(q).replace(/^DC/, 'DC ') : raw.slice(0, 24));
}

/* búsqueda en vivo; se salta lo que parece un QR a medio escribir por el lector */
function onInput() {
  clearTimeout(liveT);
  liveT = setTimeout(() => {
    const raw = $('#scIn').value.trim();
    if (raw.length < 1 || /[{}"':]/.test(raw)) { scanView.close(); return; }
    buscar(raw, true) ? scanView.open() : scanView.close();
  }, 180);
}

function onResultClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.goto) { scanView.close(); const [pi, ri, k] = ids(d.goto); return irAContenedor(pi, ri, k); }
  if (d.sok) {
    const [pi, ri] = ids(d.sok), ok = toggleOk(pi, ri);
    toast(ok ? `Ruta ${ri + 1} de ${state.plan[pi].L} marcada como asignada` : 'Ruta desmarcada');
    return despues(() => buscar(ultimo, false));
  }
  if (d.scr) { const [pi, ri] = ids(d.scr); return copy(rutaConCabecera(pi, ri), `Ruta ${ri + 1} de ${state.plan[pi].L} copiada`); }
  if (d.sqz) {
    if (typeof qrcode !== 'function') return toast('Cargando el generador de QR, intenta de nuevo');
    const [pi, ri, k, j] = ids(d.sqz); return openZoom(itemFromPlan(pi, ri, k, j));
  }
  if (d.cont) {
    const v = continuarDesde(d.cont, d.val); saveCfg(true);
    return toast(CONTINUAR[d.cont][1] + ': la próxima parte en ' + v);
  }
  if (d.scl) { const o = state.cat[d.scl]; return copy(listaTxt(o, Math.max(15, usados(o.L))), 'Lista copiada'); }
  if (d.key) cellClick(b);
}

export function init() {
  $('#scIn').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); onEnter(); }
    if (e.key === 'Escape') { clearTimeout(liveT); scanView.close(); }
  });
  $('#scIn').addEventListener('input', onInput);
  $('#scGo').addEventListener('click', onEnter);
  $('#scX').addEventListener('click', () => { scanView.close(); $('#scIn').focus(); });
  /* tecla / enfoca el escáner desde cualquier parte */
  document.addEventListener('keydown', e => {
    if (e.key !== '/' || e.target.closest('input,textarea,select') || zoomView.isOpen()) return;
    e.preventDefault();
    if (current() && current() !== 'programar') go('programar');
    setTimeout(() => { $('#scIn').focus(); $('#scIn').select(); });
  });
  /* composedPath sigue siendo válido aunque el botón clicado ya se haya redibujado */
  document.addEventListener('click', e => {
    if (scanView.isOpen() && !e.composedPath().some(n => n.id === 'sbar' || n.id === 'zm')) scanView.close();
  });
  scanView.out().addEventListener('click', onResultClick);
}
