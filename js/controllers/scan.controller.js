/* Controlador del buscador/escáner de la cabecera (tecla /).
   - Enter o "Buscar": si es un QR lo registra; luego busca en la programación de hoy.
   - Mientras escribes: muestra coincidencias en vivo (sin registrar nada). */
import { $, esc, toast } from '../core/dom.js';
import { state } from '../models/state.js';
import { parseQR, registerQR, qrTexto as nombreQR } from '../models/lector.model.js';
import { lookup } from '../models/historial.model.js';
import { buscarEnPlan, buscarEnCatalogos, norm } from '../models/buscador.model.js';
import { continuarDesde, saveCfg, CONTINUAR } from '../models/config.model.js';
import { regHtml } from '../views/lector.view.js';
import * as scanView from '../views/scan.view.js';
import * as zoomView from '../views/zoom.view.js';
import * as lecturas from '../models/lecturas.model.js';
import { avanceLectura } from './marcar.controller.js';
import { accionResultado } from './shared.controller.js';
import { irAContenedor } from './programar.controller.js';
import { current, go } from './router.controller.js';

let ultimo = '';   // última búsqueda (texto normal, no el JSON del QR), para refrescar resultados
/* los cambios del modelo se redibujan en una microtask: esperamos a que el plan esté al día */
const despues = fn => queueMicrotask(fn);


/* QR: registra en el catálogo y muestra dónde está hoy */
function escanearQR(q) {
  const r = registerQR(q), reg = regHtml(r);
  ultimo = nombreQR(q);
  if (r.st === 'conflict') { scanView.setHtml(reg); return; }
  const saca = q.kind !== 'cont' && r.st !== 'invalid', nueva = saca && lecturas.leer(q);
  despues(() => {
    const av = saca ? avanceLectura(q, nueva) : '';   // puede marcar la ruta: se muestra después de recalcular
    despues(() => scanView.resultados(buscarEnPlan(ultimo, { exact: true }), reg + (av && `<div class="hit ya">${esc(av)}</div>`), buscarEnCatalogos(ultimo)));
  });
}

/* texto libre. live=true: no muestra mensajes de "no encontrado" (solo resultados útiles) */
function buscar(raw, live) {
  ultimo = raw;
  const m = buscarEnPlan(raw), c = buscarEnCatalogos(raw);
  if (m.length || c.length) { scanView.resultados(m, '', c); return true; }
  const t = norm(raw), hits = lookup(t);
  if (hits.length) { scanView.hits(raw, hits); return true; }
  if (live) return false;
  if (/^\d+$/.test(t)) scanView.numeroDesconocido(raw, t);
  else { const nm = /^([A-Z]+)\d+/.exec(t); scanView.noReconocido(raw, nm && !state.cat[nm[1]] ? nm[1] : ''); }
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
  if (d.cont) {
    const v = continuarDesde(d.cont, d.val); saveCfg(true);
    return toast(CONTINUAR[d.cont][1] + ': la próxima parte en ' + v);
  }
  const hecho = accionResultado(b, {
    goto: (pi, ri, k) => { scanView.close(); irAContenedor(pi, ri, k); },
    irIsla: pi => { scanView.close(); irAContenedor(pi, 0, 0); },
  });
  /* .sure: el botón está pidiendo confirmar; redibujar ahora borraría el aviso */
  if (hecho && d.sok && !b.classList.contains('sure')) despues(() => buscar(ultimo, false));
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
    if (scanView.isOpen() && !e.composedPath().some(n => ['sbar', 'zm', 'cam', 'undo'].includes(n.id))) scanView.close();
  });
  scanView.out().addEventListener('click', onResultClick);
}
