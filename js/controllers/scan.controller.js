/* Controlador del escáner de la cabecera (tecla /) */
import { $, copy, toast } from '../core/dom.js';
import { state } from '../models/state.js';
import { parseQR, registerQR } from '../models/lector.model.js';
import { findById, listaTxt, usados } from '../models/islas.model.js';
import { lookup } from '../models/historial.model.js';
import { continuarDesde, saveCfg, CONTINUAR } from '../models/config.model.js';
import { NM } from '../config/constants.js';
import { regHtml } from '../views/lector.view.js';
import * as scanView from '../views/scan.view.js';
import * as zoomView from '../views/zoom.view.js';
import { cellClick } from './shared.controller.js';
import { current, go } from './router.controller.js';

function scan(raw) {
  const q = parseQR(raw);
  if (q) {
    const r = registerQR(q);
    if (q.kind === 'cont' && r.st !== 'conflict') { scanView.isla(state.cat[q.L], q.n, ''); scanView.prependHtml(regHtml(r)); }
    else scanView.setHtml(regHtml(r));
    return q;
  }
  const t = raw.toUpperCase().replace(/\./g, ''), nm = NM.exec(t);
  if (nm && state.cat[nm[1]]) { scanView.isla(state.cat[nm[1]], +nm[2], '— del catálogo'); return; }
  if (/^\d+$/.test(t)) { const f = findById(+t); if (f) { scanView.isla(f.o, f.n, '— del catálogo'); return; } }
  const hits = lookup(t);
  if (hits.length) scanView.hits(raw, hits);
  else if (/^\d+$/.test(t)) scanView.numeroDesconocido(raw, t);
  else scanView.noReconocido(raw, nm ? nm[1] : '');
}

function scanUI() {
  const raw = $('#scIn').value.trim(); if (!raw) return;
  const q = scan(raw);
  $('#scIn').select();
  scanView.open();
  scanView.setLast(q ? (q.kind === 'cont' ? q.L + q.n + '_' + q.cic : (q.kind === 'dc' ? 'DC ' : 'NEX ') + q.num) : raw.slice(0, 24));
}

export function init() {
  $('#scIn').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); scanUI(); }
    if (e.key === 'Escape') scanView.close();
  });
  $('#scGo').addEventListener('click', scanUI);
  $('#scX').addEventListener('click', () => { scanView.close(); $('#scIn').focus(); });
  /* tecla / enfoca el escáner desde cualquier parte */
  document.addEventListener('keydown', e => {
    if (e.key !== '/' || e.target.closest('input,textarea,select') || zoomView.isOpen()) return;
    e.preventDefault();
    if (current() && current() !== 'programar') go('programar');
    setTimeout(() => { $('#scIn').focus(); $('#scIn').select(); });
  });
  /* composedPath sigue siendo válido aunque el botón clicado ya se haya redibujado */
  document.addEventListener('click', e => { if (scanView.isOpen() && !e.composedPath().some(n => n.id === 'sbar')) scanView.close(); });
  scanView.out().addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.cont) {
      const f = b.dataset.cont, v = continuarDesde(f, b.dataset.val);
      saveCfg(true);
      toast(CONTINUAR[f][1] + ': la próxima parte en ' + v);
    } else if (b.dataset.scl) {
      const o = state.cat[b.dataset.scl];
      copy(listaTxt(o, Math.max(15, usados(o.L))), 'Lista copiada');
    } else if (b.dataset.key) cellClick(b);
  });
}
