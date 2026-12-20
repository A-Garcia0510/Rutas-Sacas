/* Panel de resultados del escáner de la cabecera */
import { $, esc, nf, plural } from '../core/dom.js';
import { state } from '../models/state.js';
import { sacaCol, sacaTag } from '../models/sacas.model.js';
import { MAX_RESULTADOS } from '../models/buscador.model.js';
import { contId, contName, usados } from '../models/islas.model.js';
import { CONTINUAR } from '../models/config.model.js';
import { islaTbl, cellBtn } from './components.js';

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

/* ---------- resultados dentro de la programación del día ---------- */

const estado = ok => `<span class="okp${ok ? '' : ' pe'}">${ok ? '✓ Asignada' : 'Pendiente'}</span>`;
const sacaTxt = x => x.t === 'NEX' ? nf.format(+x.n) : x.n;

function tarjeta(m) {
  const p = state.plan[m.pi], r = p.rutas[m.ri], c = r.cont[m.k], esMadre = m.k === r.cont.length - 1;
  const sacas = c.sac.length
    ? c.sac.map((x, j) => `<span class="ss${m.tipo === 'saca' && j === m.j ? ' on' : ''}"><i style="background:${sacaCol(x)}">${sacaTag(x)}</i>${cellBtn('n', sacaTxt(x), x.n)}${x.id ? cellBtn('id', x.id) : ''}</span>`).join('')
    : '<span class="esac">sin sacas</span>';
  let titulo;
  if (m.tipo === 'saca') {
    const x = c.sac[m.j];
    titulo = `<b>${sacaTag(x)} ${esc(sacaTxt(x))}</b>${x.id ? ' · ID ' + cellBtn('id', x.id) : ''}<small>va en <b>${esc(c.n)}</b> · saca ${m.j + 1} de ${c.sac.length}</small>`;
  } else {
    titulo = `<b>${esc(c.n)}</b>${c.id ? ' · ID ' + cellBtn('id', c.id) : ' <span class="dc">sin ID</span>'}${esMadre ? ' <span class="md">MADRE</span>' : ''}`;
  }
  const qz = m.tipo === 'saca' ? `${m.pi}.${m.ri}.${m.k}.${m.j}` : `${m.pi}.${m.ri}.${m.k}`;
  const tieneQR = m.tipo === 'saca' ? !!c.sac[m.j].id && !c.sac[m.j].est : !!c.id;
  return `<div class="hit sr${r.ok ? ' ok' : ''}">
    <div class="srh">${titulo}${estado(r.ok)}</div>
    <div class="srm">Isla <b>${esc(p.L)}</b> · Ruta <b>${m.ri + 1}</b> (${esc(r.rango.replace(' a ', ' → '))}) · madre ${esc(r.madre)}</div>
    <div class="srs">${sacas}</div>
    <div class="bt"><button class="pri" data-goto="${m.pi}.${m.ri}.${m.k}">Ir a la ruta</button><button data-sok="${m.pi}.${m.ri}">${r.ok ? 'Desmarcar ruta' : 'Marcar ruta asignada'}</button><button data-scr="${m.pi}.${m.ri}">Copiar ruta</button>${tieneQR ? `<button data-sqz="${qz}">Ver QR</button>` : ''}</div>
  </div>`;
}

function tarjetaIsla(m) {
  const p = state.plan[m.pi], ok = p.rutas.filter(r => r.ok).length;
  return `<div class="hit sr">
    <div class="srh"><b>Isla ${esc(p.L)}</b><small>${p.rutas.length} ruta${plural(p.rutas.length)} · ${p.nC} contenedor${plural(p.nC, 'es')} · ${p.nN} NEX${p.nD ? ' + ' + p.nD + ' DC' : ''} · ${ok}/${p.rutas.length} asignadas</small></div>
    ${p.rutas.map((r, ri) => `<div class="srr"><span>Ruta <b>${ri + 1}</b> · ${esc(r.rango.replace(' a ', ' → '))} · ${r.nN + r.nD} saca${plural(r.nN + r.nD)}</span>${estado(r.ok)}<button data-goto="${m.pi}.${ri}.0">Ir</button></div>`).join('')}
  </div>`;
}

/* lista de coincidencias; extra = HTML a anteponer (p. ej. resultado de registrar un QR) */
export function resultados(list, extra = '') {
  const vis = list.slice(0, MAX_RESULTADOS);
  setHtml(extra
    + (list.length > 1 ? `<p class="srn">${list.length} coincidencia${plural(list.length)} en la programación de hoy</p>` : '')
    + vis.map(m => m.tipo === 'isla' ? tarjetaIsla(m) : tarjeta(m)).join('')
    + (list.length > vis.length ? `<p class="next">…y ${list.length - vis.length} más. Escribe más para afinar.</p>` : ''));
}

export function nexFuera(x, extra = '') {
  setHtml(extra + `<div class="hit"><b>NEX ${esc(nf.format(x.n))}</b> (${esc(x.dia)}) no está en la programación de hoy.${x.id != null ? `<br>Según su serie, su ID es ${cellBtn('id', String(x.id))}` : '<br>Su serie no está registrada en Sacas.'}</div>`);
}

export const nota = txt => `<p class="srn">${txt}</p>`;
