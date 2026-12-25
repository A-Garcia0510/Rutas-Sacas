/* Piezas de interfaz reutilizadas por varias vistas */
import { esc } from '../core/dom.js';
import { hasMark } from '../models/marks.model.js';
import { contName, estadoCont, maxVerificado, puedeQR } from '../models/islas.model.js';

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
  `<button class="qz" data-qz="${key}"${ok ? '' : ' disabled'} title="${ok ? 'Ver QR de ' + esc(what) : 'Sin ID verificado: no hay QR'}" aria-label="Ver QR de ${esc(what)}">${QRI}</button>`;

/* ID que solo se copia (catálogos): no deja marcas en la programación */
export const copyBtn = v => `<button class="c" data-cp="${esc(v)}" title="Copiar ID">${esc(v)}</button>`;

/* botón de QR de algo del catálogo. ref: 'cont:G:5' | 'nex:10200' | 'dc:515' */
export const catQrBtn = (ref, what, ok = true) =>
  `<button class="qz" data-cqz="${esc(ref)}"${ok ? '' : ' disabled'} title="${ok ? 'Ver QR de ' + esc(what) : 'ID no verificado: no hay QR'}" aria-label="Ver QR de ${esc(what)}">${QRI}</button>`;

/* opción de borrar: en móvil queda dentro de un menú «⋯» para no tocarla sin querer; en PC se ve directo */
export const masMenu = (boton, que) => `<span class="mas"><button class="mbt" data-mas="1" aria-expanded="false" aria-label="Más opciones de ${esc(que)}">⋯</button>${boton}</span>`;

/* estado de una tarjeta del catálogo. tipo: ok | mal | par (a medias) | no */
export const estadoPill = (tipo, txt) => `<span class="cst ${tipo}">${txt}</span>`;

/* tabla del catálogo: nombre (texto), ID (copiable) y QR. f.tag: marca opcional junto al nombre */
export function catTbl(titulo, filas, mark) {
  return `<div class="tsc"><table class="it cat"><thead><tr><th>${titulo}</th><th>ID</th><th>QR</th></tr></thead><tbody>${filas.map(f =>
    `<tr${f.n === mark ? ' class="mr"' : ''}><td class="tn">${esc(f.label)}${f.tag || ''}</td><td>${f.id > 0 ? copyBtn(String(f.id)) : `<span class="dc">${esc(f.id)}</span>`}</td><td class="tq">${catQrBtn(f.ref, f.label, f.id > 0 && f.qr !== false)}</td></tr>`).join('')}</tbody></table></div>`;
}

/* marca de un contenedor: ✓ verificado (se leyó su etiqueta y coincide) · ! se leyó otro ID ·
   sin marca = solo calculado por la enumeración. «exc»/«tramo» = confirmado a mano fuera de la serie */
export function contTag(e) {
  const v = e.ver === 'ok' ? '<span class="vk ok" title="Verificado: se leyó su etiqueta">✓</span>'
    : e.ver === 'mal' ? `<span class="vk mal" title="Se leyó con otro ID: ${e.leido}">! ${e.leido}</span>` : '';
  const o = e.origen === 'exc' ? '<span class="vo" title="Excepción: solo este contenedor">exc</span>'
    : e.origen === 'tramo' ? `<span class="vo" title="Tramo desde ${e.tramo.n}">tramo</span>` : '';
  return v || o ? ` ${v}${o}` : '';
}

/* tabla de contenedores de una isla del catálogo, hasta el último verificado (mark = n.º a resaltar) */
export function islaTbl(o, mark) {
  const max = maxVerificado(o);
  if (!max) return `<p class="next">La isla ${esc(o.L)} no tiene contenedores verificados: escanea sus etiquetas en Islas → Verificar.</p>`;
  const filas = Array.from({ length: max }, (_, k) => {
    const e = estadoCont(o, k + 1);
    return { n: k + 1, label: contName(o, k + 1), id: e.id, ref: `cont:${o.L}:${k + 1}`, tag: contTag(e), qr: puedeQR(o, k + 1) };
  });
  return catTbl('Contenedor', filas, mark) + '<small class="vley">✓ verificado (se leyó la etiqueta) · ! se leyó otro ID · sin marca: calculado</small>'
    + `<small class="vley">Se muestra hasta ${esc(o.L)}${max}, el último verificado.</small>`;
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
