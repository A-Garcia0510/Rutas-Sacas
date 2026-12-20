/* Vista "Sacas": series NEX por día y DC registrados */
import { $, esc, nf } from '../core/dom.js';
import { state } from '../models/state.js';
import { skId, dcKeys } from '../models/sacas.model.js';
import { num } from '../models/config.model.js';
import { DIAS } from '../config/constants.js';
import { copyBtn, catQrBtn, catTbl } from './components.js';

export function render() {
  const dia = +state.cfg.dia || 1, nStep = num('sNStep', 100);
  const series = [1, 2, 3, 4, 5, 6].map(d => ({ k: 'NEX' + d, t: `NEX · ${DIAS[d]}`, b: d * 10000, hoy: d === dia }));
  $('#skCat').innerHTML = series.map(x => {
    const o = state.scat[x.k], hoy = x.hoy ? ' <span class="md">HOY</span>' : '';
    if (!o) return `<div class="ce miss"><div class="h"><div class="L">${x.k.slice(3)}</div><div><b>${esc(x.t)}</b>${hoy}<br><small>Falta: registra una saca de esta serie.</small></div></div></div>`;
    return `<div class="ce"><div class="h"><div class="L">${x.k.slice(3)}</div><div><b>${esc(x.t)}</b>${hoy}<br><small>Ref.: n.º ${esc(nf.format(o.refNum))} = ID ${o.refId} · cada n.º +1 → ID +${num('sStep', 7)}</small></div></div>
    <details><summary>Ver primeras sacas y QR</summary>${catTbl('N.º de saca', Array.from({ length: 10 }, (_, k) => { const n = x.b + k * (o.nStep || nStep); return { n, label: nf.format(n), id: skId(o, n), ref: 'nex:' + n }; }))}</details>
    <div class="bt"><button data-genqr="nex:${x.b}">Generar etiquetas</button><button data-skdel="${x.k}">Quitar</button></div></div>`;
  }).join('')
    + `<div class="ce" style="grid-column:1/-1"><div class="h"><div class="L" style="background:var(--red)">DC</div><div><b>Sacas DC registradas</b><br><small>Numeración del sistema antiguo: cada DC se registra por separado. Al cambiar una saca a DC en la programación eliges cuál va.</small></div></div>
    <div class="dcl">${dcKeys().map(n => `<span class="dci"><b>DC ${esc(n)}</b> · ID ${copyBtn(String(state.dcs[n].id))}${catQrBtn('dc:' + n, 'DC ' + n)}<button data-dcdel="${esc(n)}" aria-label="Quitar DC ${esc(n)}">✕</button></span>`).join('') || '<small>Aún no hay DC registrados.</small>'}</div>${dcKeys().length ? '<div class="bt" style="margin-top:10px"><button data-genqr="dc">Generar etiquetas DC</button></div>' : ''}</div>`;
}

export const setMsg = html => { $('#skMsg').innerHTML = html; };
export function fillForm({ tipo, n, id }) {
  if (tipo != null) $('#skT').value = tipo;
  if (n !== undefined) $('#skN').value = n;
  if (id !== undefined) $('#skI').value = id;
}
