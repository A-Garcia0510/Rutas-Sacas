/* Comportamientos compartidos por varias vistas */
import { $, $$, copy, toast, accionBarra } from '../core/dom.js';
import { on } from '../core/bus.js';
import { toggleMark } from '../models/marks.model.js';
import { registerQR } from '../models/lector.model.js';
import { syncMark } from '../views/components.js';
import { regHtml } from '../views/lector.view.js';
import * as headerView from '../views/header.view.js';
import * as scanView from '../views/scan.view.js';
import { state } from '../models/state.js';
import { alternarOk } from './marcar.controller.js';
import { rutaConCabecera } from '../models/export.model.js';
import { itemFromPlan, itemCatalogo } from '../models/etiquetas.model.js';
import { listaTxt, maxVerificado } from '../models/islas.model.js';
import { openZoom } from './zoom.controller.js';

/* clic en una celda de ID o nombre (data-key) */
export function cellClick(b) {
  const k = b.dataset.key;
  if (b.dataset.copy) copy(b.dataset.val, 'Copiado: ' + b.dataset.val);
  syncMark(k, toggleMark(k, !!b.dataset.copy));
}

const ids = s => s.split('.').map(Number);

/* botones de las tarjetas de resultado (views/resultados.view.js).
   goto(pi, ri, k) e irIsla(pi) dependen de dónde está la tarjeta. Devuelve true si atendió el clic. */
export function accionResultado(b, { goto, irIsla } = {}) {
  const d = b.dataset;
  if (d.key) { cellClick(b); return true; }
  if (d.cp) { copy(d.cp, 'Copiado: ' + d.cp); return true; }
  if (d.goto && goto) { const [pi, ri, k] = ids(d.goto); goto(pi, ri, k); return true; }
  if (d.goisla && irIsla) { irIsla(+d.goisla); return true; }
  if (d.sok) {
    const [pi, ri] = ids(d.sok);
    alternarOk(pi, ri, b, x => { x.textContent = 'Marcar ruta asignada'; });
    return true;
  }
  if (d.scr) { const [pi, ri] = ids(d.scr); copy(rutaConCabecera(pi, ri), `Ruta ${ri + 1} de ${state.plan[pi].L} copiada`); return true; }
  if (d.sqz || d.cqz) {
    if (typeof qrcode !== 'function') { toast('Cargando el generador de QR, intenta de nuevo'); return true; }
    const x = d.sqz ? itemFromPlan(...ids(d.sqz)) : itemCatalogo(d.cqz);
    if (x) openZoom(x); else toast('No hay ID verificado para generar el QR');
    return true;
  }
  if (d.scl) { const o = state.cat[d.scl], max = maxVerificado(o); if (max) copy(listaTxt(o, max), `Lista copiada hasta ${o.L}${max}`); else toast('No hay contenedores verificados'); return true; }
  return false;
}

export function init() {
  on('toast', toast);
  $('#undoB').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) accionBarra(+b.dataset.i); });

  /* menús «⋯» (móvil): se abren al tocarlos y se cierran al tocar fuera o con Esc */
  const cerrarMenus = menos => $$('.mas.on').forEach(m => { if (m !== menos) { m.classList.remove('on'); m.firstElementChild.setAttribute('aria-expanded', 'false'); } });
  document.addEventListener('click', e => {
    const m = e.target.closest('.mas'); cerrarMenus(m);
    if (e.target.closest('[data-mas]')) e.target.closest('[data-mas]').setAttribute('aria-expanded', m.classList.toggle('on'));
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') cerrarMenus(); });
  on('sync', headerView.setSync);
  on('saveState', headerView.setSaveState);

  /* confirmación de QR en conflicto: "Sí, reemplazar" / "No, mantener" (en cualquier panel) */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-force],[data-keep]'); if (!b) return;
    const box = b.closest('.sout,#caMsg,#skMsg') || b.parentElement;
    if (b.dataset.keep) { box.innerHTML = '<div class="hit">Se mantuvo lo registrado.</div>'; return; }
    let q; try { q = JSON.parse(b.dataset.force); } catch (_) { return; }
    const r = registerQR(q, true);
    box.innerHTML = regHtml(r);
    if (q.kind === 'cont' && box.id === 'scOut') scanView.isla(state.cat[q.L], q.n, '— <b>actualizada</b>');
  });

  /* en campos numéricos no se permiten signos ni decimales */
  document.addEventListener('keydown', e => {
    if (e.target.type === 'number' && ['-', '+', 'e', 'E', '.', ','].includes(e.key)) e.preventDefault();
  });
}
