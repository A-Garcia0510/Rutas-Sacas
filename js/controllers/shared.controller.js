/* Comportamientos compartidos por varias vistas */
import { copy, toast } from '../core/dom.js';
import { on } from '../core/bus.js';
import { toggleMark } from '../models/marks.model.js';
import { registerQR } from '../models/lector.model.js';
import { syncMark } from '../views/components.js';
import { regHtml } from '../views/lector.view.js';
import * as headerView from '../views/header.view.js';
import * as scanView from '../views/scan.view.js';
import { state } from '../models/state.js';

/* clic en una celda de ID o nombre (data-key) */
export function cellClick(b) {
  const k = b.dataset.key;
  if (b.dataset.copy) copy(b.dataset.val, 'Copiado: ' + b.dataset.val);
  syncMark(k, toggleMark(k, !!b.dataset.copy));
}

export function init() {
  on('toast', toast);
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
