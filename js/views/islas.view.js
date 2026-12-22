/* Vista "Islas": catálogo de islas con sus contenedores */
import { $, esc } from '../core/dom.js';
import { state } from '../models/state.js';
import { normL, largoCatalogo, contIdSerie } from '../models/islas.model.js';
import { islaTbl } from './components.js';

export function render() {
  const { cat, isl } = state;
  const faltan = isl.map(i => normL(i.l)).filter(L => L && !cat[L]);
  $('#cat').innerHTML = Object.keys(cat).sort().map(L => {
    const o = cat[L], exc = Object.keys(o.ovr || {}).sort((a, b) => a - b);
    const excHtml = exc.length ? `<br>Excepciones: ${exc.map(n => `<span class="dci"><b>${esc(L + n)}</b> = ${o.ovr[n]} <small>(serie: ${contIdSerie(o, +n)})</small><button data-cexc="${esc(L)}:${esc(n)}" aria-label="Quitar excepción ${esc(L + n)}">✕</button></span>`).join(' ')}` : '';
    return `<div class="ce"><div class="h"><div class="L">${esc(L)}</div><div><b>Isla ${esc(L)}</b><br><small>${esc(L)}1 = ${o.base} · salto ${o.step}${o.fac ? ' · ' + esc(o.fac) : ''}<br>Ref.: ${esc(o.ref)} = ${o.refId}${excHtml}</small></div></div>
    <details><summary>Ver contenedores y QR</summary>${islaTbl(o, largoCatalogo(o), 0)}</details>
    <div class="bt"><button data-genqr="cont:${esc(L)}">Generar etiquetas</button><button data-cl="${esc(L)}">Copiar lista</button><button data-cdel="${esc(L)}">Quitar</button></div></div>`;
  }).join('')
    + faltan.map(L => `<div class="ce miss"><div class="h"><div class="L">${esc(L)}</div><div><b>Isla ${esc(L)}</b><br><small>Falta: escanea o escribe una etiqueta de esta isla.</small></div></div></div>`).join('')
    || '<p class="next">Aún no hay islas en el catálogo.</p>';
}

export const setMsg = html => { $('#caMsg').innerHTML = html; };
