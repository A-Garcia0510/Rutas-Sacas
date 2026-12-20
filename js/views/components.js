/* Piezas de interfaz reutilizadas por varias vistas */
import { esc } from '../core/dom.js';
import { hasMark } from '../models/marks.model.js';
import { contId, contName } from '../models/islas.model.js';

/* Celda clicable. kind 'id' → copia y marca; 'n' → solo marca/desmarca (recordatorio) */
export function cellBtn(kind, label, raw) {
  const v = String(raw ?? label), id = kind === 'id', key = (id ? 'i:' : 'n:') + v;
  return `<button class="c${id ? '' : ' mk'}${hasMark(key) ? ' done' : ''}" data-key="${esc(key)}" data-val="${esc(v)}"${id ? ' data-copy="1" title="Copiar ID"' : ' title="Marcar como asignado"'}>${esc(label)}</button>`;
}
/* refleja una marca en todas las celdas con la misma clave */
export function syncMark(key, on) {
  document.querySelectorAll('[data-key]').forEach(e => { if (e.dataset.key === key) e.classList.toggle('done', on); });
}

const QRI = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M3 3h8v8H3V3zm2 2v4h4V5H5zm8-2h8v8h-8V3zm2 2v4h4V5h-4zM3 13h8v8H3v-8zm2 2v4h4v-4H5zm9-2h2v2h-2v-2zm2 2h2v2h-2v-2zm2-2h3v2h-3v-2zm-4 4h2v2h-2v-2zm4 0h3v4h-2v-2h-1v-2zm-2 2h2v2h-2v-2z"/></svg>';
export const qrBtn = (key, ok, what) =>
  `<button class="qz" data-qz="${key}"${ok ? '' : ' disabled'} title="${ok ? 'Ver QR de ' + esc(what) : 'Sin ID registrado: no hay QR'}" aria-label="Ver QR de ${esc(what)}">${QRI}</button>`;

/* tabla de contenedores de una isla del catálogo (mark = n.º a resaltar) */
export function islaTbl(o, upto, mark) {
  const n = Math.max(upto, 15);
  return `<table class="it">${Array.from({ length: n }, (_, k) => {
    const nm = contName(o, k + 1);
    return `<tr${k + 1 === mark ? ' class="mr"' : ''}><td>${cellBtn('n', nm)}</td><td>${cellBtn('id', String(contId(o, k + 1)))}</td></tr>`;
  }).join('')}</table>`;
}

/* avance de una ruta contra los totales indicados */
export function progPill(r) {
  const one = (a, t, l) => {
    if (t == null || t === '') return `<span class="pg">${a} ${l}</span>`;
    const c = a === +t ? 'ok' : a > +t ? 'over' : 'pend';
    return `<span class="pg ${c}">${l} ${a}/${+t}${c === 'ok' ? ' ✓' : c === 'over' ? ' (sobran ' + (a - t) + ')' : ' (faltan ' + (t - a) + ')'}</span>`;
  };
  return one(r.nN, r.tn, 'NEX') + one(r.nD, r.td, 'DC');
}
