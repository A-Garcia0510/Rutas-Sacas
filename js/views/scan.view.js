/* Panel de resultados del escáner de la cabecera */
import { $, esc } from '../core/dom.js';
import { bloque } from './resultados.view.js';
import { contId, contName, usados } from '../models/islas.model.js';
import { CONTINUAR } from '../models/config.model.js';
import { islaTbl } from './components.js';

export const out = () => $('#scOut');
export const setHtml = h => { out().innerHTML = h; };
export const prependHtml = h => out().insertAdjacentHTML('afterbegin', h);
export const open = () => { $('#scPanel').hidden = false; };
export const close = () => { $('#scPanel').hidden = true; };
export const isOpen = () => !$('#scPanel').hidden;
export const setLast = txt => { $('#scLast').innerHTML = 'Último: <b>' + esc(txt) + '</b>'; };

export function isla(o, n, extra) {
  setHtml(`<div class="hit"><b>${esc(contName(o, n))}</b> · ID <b>${contId(o, n)}</b>${o.fac ? ' · ' + esc(o.fac) : ''} ${extra || ''}
    ${islaTbl(o, Math.max(n, usados(o.L)), n)}<div class="bt"><button data-scl="${esc(o.L)}">Copiar lista</button></div></div>`);
}

/* coincidencias en el historial */
export function hits(raw, list) {
  const o = list[0];
  let h = `<div class="hit"><b>${esc(raw)}</b> está registrado como <b>${esc(o.que)}</b> · ${esc(o.cont)}${o.cid ? ` (ID ${esc(o.cid)})` : ''} · isla ${esc(o.isla)}, ruta ${o.ruta}, madre ${esc(o.madre)} · ${esc(o.fecha)}${o.num ? `<br>Saca ${esc(o.tipo)} n.º ${esc(o.num)} · ID ${esc(o.sid)}` : ''}`;
  if (o.num) {
    const esNum = o.que.startsWith('N.º');
    const f = esNum ? (o.tipo === 'DC' ? 'dNum' : null) : (o.tipo === 'DC' ? 'dId' : 'sId');
    if (f) h += `<div class="bt"><button data-cont="${f}" data-val="${esc(esNum ? o.num : o.sid)}">Continuar ${esc(o.que)} desde aquí</button></div>`;
  }
  h += '</div>';
  if (list.length > 1) h += `<p class="next">También aparece ${list.length - 1} vez más (otro tipo o fecha). Revisa el Historial para verlo completo.</p>`;
  setHtml(h);
}

export function numeroDesconocido(raw, t) {
  setHtml(`<div class="hit"><b>${esc(raw)}</b> no está registrado. Si es una saca, ¿qué es? La numeración continuará después de este número.<div class="bt">${Object.entries(CONTINUAR).map(([f, [, label]]) => `<button data-cont="${f}" data-val="${esc(t)}">${label}</button>`).join('')}</div><p class="next">Si es un contenedor, guárdalo en Islas con su nombre (ej. G5_AM1).</p></div>`);
}

export function noReconocido(raw, islaFaltante) {
  setHtml(islaFaltante
    ? `<div class="hit">La isla <b>${esc(islaFaltante)}</b> no está en el catálogo. Escanea el QR de la etiqueta (trae el ID) o escríbela en Islas con su ID.</div>`
    : `<div class="hit">No reconozco <b>${esc(raw)}</b>. Escanea la etiqueta de un contenedor o escribe un número.</div>`);
}

/* ---------- resultados (programación de hoy + catálogos) ---------- */
export function resultados(plan, extra = '', cat = []) { setHtml(extra + bloque(plan, cat)); }
export const nota = txt => `<p class="srn">${txt}</p>`;
