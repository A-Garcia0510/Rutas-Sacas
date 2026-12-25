/* Vista "Sacas": series NEX por día y DC registrados */
import { $, esc, nf } from '../core/dom.js';
import { state } from '../models/state.js';
import { skId, dcKeys } from '../models/sacas.model.js';
import { num } from '../models/config.model.js';
import { DIAS, DCOL } from '../config/constants.js';
import { activa, analizar, CADA } from '../models/verificar-sacas.model.js';
import { copyBtn, catQrBtn, catTbl, estadoPill, masMenu } from './components.js';

const signo = n => (n > 0 ? '+' : '') + n;
const N = n => esc(nf.format(n));

/* resumen de lo leído en una serie */
function resumenLeido(o) {
  const ns = Object.keys(o.vf || {}).map(Number), mal = ns.filter(n => +o.vf[n] !== skId(o, n));
  if (!ns.length) return '<small>Sin verificar: solo se conoce la referencia.</small>';
  return `<small>Leídas: <b>${ns.length}</b>, hasta la ${N(Math.max(...ns))} · ${mal.length ? `<b class="vd">${mal.length} con otro ID</b> (${mal.map(N).join(', ')})` : 'todas coinciden'}</small>`;
}

function pillSerie(o) {
  const ns = Object.keys(o.vf || {}), mal = ns.filter(n => +o.vf[n] !== skId(o, +n)).length;
  if (mal) return estadoPill('mal', `! ${mal} distinta${mal === 1 ? '' : 's'}`);
  return ns.length ? estadoPill('ok', `✓ ${ns.length} leída${ns.length === 1 ? '' : 's'}`) : estadoPill('no', 'Sin verificar');
}

/* panel de verificación de una serie NEX */
export function renderVer() {
  const v = activa(), box = $('#skVer');
  $('#skScan').placeholder = v ? `Verificando NEX ${DIAS[+v.serie.slice(3)]}: escanea la saca que se indica abajo` : 'Escanea el QR y la saca se guarda sola';
  if (!v) { box.innerHTML = ''; return; }
  const { o, filas, cambios, pend, leidos, malos } = analizar(v), b = +v.serie.slice(3) * 10000, sig = pend[0];
  const paso = v.cada * (o.nStep || num('sNStep', 100));
  const siguiente = sig != null
    ? `Escanea la saca <b class="vbig">${N(sig)}</b>${pend.length > 1 ? ` · luego ${pend.slice(1, 6).map(N).join(', ')}${pend.length > 6 ? '…' : ''}` : ''} <small>(faltan ${pend.length})</small>`
    : `<b>${malos ? 'Revisión completa: hay diferencias.' : '✓ Revisión completa: sin cambios en lo leído.'}</b>`;
  const res = cambios.map(c => `<li class="vd">${c.exacto ? `El cambio empieza en la <b>${N(c.b)}</b>` : `Algo cambia entre la <b>${N(c.a)}</b> y la <b>${N(c.b)}</b>`}: ${c.dif ? `ID ${signo(c.dif)} respecto de lo calculado` : 'vuelve a coincidir con lo calculado'}</li>`);
  if (malos && !cambios.length) res.push(`<li class="vd">Todo lo leído difiere igual (ID ${signo(filas.find(f => f.id != null).dif)}): revisa la referencia de la serie.</li>`);
  if (leidos && !malos) res.push(`<li class="vs">${leidos === 1 ? 'La saca leída coincide' : `Las ${leidos} sacas leídas coinciden`} con lo calculado</li>`);
  box.innerHTML = `<div class="ce ver">
    <div class="h"><div class="L" style="background:${DCOL[b / 10000]};color:#fff">${esc(v.serie.slice(3))}</div><div><b>Verificando NEX · ${esc(DIAS[b / 10000])}</b><br><small>Lee una saca de cada ${v.cada} para ver si hay algún cambio. Las lecturas se guardan solas y no modifican los IDs de la serie.</small></div></div>
    <div class="vsig">${siguiente}</div>
    ${res.length ? `<ul class="vtr">${res.join('')}</ul>` : ''}
    <details open><summary>Detalle por saca</summary><div class="tsc"><table class="it cat"><thead><tr><th>N.º de saca</th><th>Calculado</th><th>Leído</th><th>Estado</th></tr></thead><tbody>${filas.map(f =>
      `<tr><td class="tn">${N(f.n)}</td><td>${f.calc}</td><td>${f.id ?? ''}</td><td>${f.id == null ? '<span class="vp">⏳ escanear</span>' : `${f.dif ? `<span class="vd">✗ ${signo(f.dif)}</span>` : '<span class="vs">✓ coincide</span>'} <button class="vx" data-skvdel="${f.n}" aria-label="Borrar lectura de ${N(f.n)}">✕</button>`}</td></tr>`).join('')}</tbody></table></div></details>
    <div class="bt"><label class="vh">Leer<select id="skVCada">${CADA.map(c => `<option value="${c}"${c === v.cada ? ' selected' : ''}>de ${c} en ${c}</option>`).join('')}</select></label>
      <label class="vh">Hasta<input id="skVHasta" type="number" min="${b + paso}" max="${b + 9999}" step="${paso}" value="${v.hasta}" style="width:100px"></label>
      <button data-skvfin="1">Cerrar verificación</button></div>
  </div>`;
}

export function render() {
  renderVer();
  const enVer = activa();
  const dia = +state.cfg.dia || 1, nStep = num('sNStep', 100);
  const series = [1, 2, 3, 4, 5, 6].map(d => ({ k: 'NEX' + d, t: `NEX · ${DIAS[d]}`, b: d * 10000, hoy: d === dia }));
  $('#skCat').innerHTML = series.map(x => {
    const o = state.scat[x.k], hoy = x.hoy ? ' <span class="md">HOY</span>' : '';
    if (!o) return `<div class="ce miss"><div class="h"><div class="L">${x.k.slice(3)}</div><div><b>${esc(x.t)}</b>${hoy}<br><small>Falta: registra una saca de esta serie.</small></div></div></div>`;
    return `<div class="ce${x.hoy ? ' hoy' : ''}"><div class="h"><div class="L" style="background:${DCOL[x.b / 10000]};color:#fff">${x.k.slice(3)}</div><div><b>${esc(x.t)}</b>${hoy}<br><small title="Cada n.º de saca suma ${num('sStep', 7)} al ID">${esc(nf.format(o.refNum))} = ID ${o.refId} · +${num('sStep', 7)} por saca</small></div>${pillSerie(o)}</div>
    ${resumenLeido(o)}
    <details><summary>Ver primeras sacas y QR</summary>${catTbl('N.º de saca', Array.from({ length: 10 }, (_, k) => { const n = x.b + k * (o.nStep || nStep); return { n, label: nf.format(n), id: skId(o, n), ref: 'nex:' + n }; }))}</details>
    <div class="bt">${enVer && enVer.serie === x.k ? '' : `<button data-skver="${x.k}">Verificar</button>`}<button data-genqr="nex:${x.b}">Generar etiquetas</button>${masMenu(`<button data-skdel="${x.k}">Quitar</button>`, x.t)}</div></div>`;
  }).join('')
    + `<div class="ce dcs" style="grid-column:1/-1"><div class="h"><div class="L" style="background:var(--dcc)">DC</div><div><b>Sacas DC registradas</b><br><small>Numeración del sistema antiguo: cada DC se registra por separado. Al cambiar una saca a DC en la programación eliges cuál va.</small></div></div>
    <div class="dcl">${dcKeys().map(n => `<span class="dci"><b>DC ${esc(n)}</b> · ID ${copyBtn(String(state.dcs[n].id))}${catQrBtn('dc:' + n, 'DC ' + n)}<button data-dcdel="${esc(n)}" aria-label="Quitar DC ${esc(n)}">✕</button></span>`).join('') || '<small>Aún no hay DC registrados.</small>'}</div>${dcKeys().length ? '<div class="bt" style="margin-top:10px"><button data-genqr="dc">Generar etiquetas DC</button></div>' : ''}</div>`;
}

export const setMsg = html => { $('#skMsg').innerHTML = html; };
export function fillForm({ tipo, n, id }) {
  if (tipo != null) $('#skT').value = tipo;
  if (n !== undefined) $('#skN').value = n;
  if (id !== undefined) $('#skI').value = id;
}
