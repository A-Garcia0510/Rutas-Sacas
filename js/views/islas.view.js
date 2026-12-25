/* Vista "Islas": catálogo de islas con sus contenedores y la verificación de etiquetas reales */
import { $, $$, esc } from '../core/dom.js';
import { state } from '../models/state.js';
import { normL, largoCatalogo, estadoCont, maxVerificado } from '../models/islas.model.js';
import { activa, analizar, PASOS } from '../models/verificar.model.js';
import { islaTbl, estadoPill, masMenu } from './components.js';

const SCAN_PH = 'Escanea el QR y la isla se guarda sola';
const signo = n => (n > 0 ? '+' : '') + n;
const NOMBRE_PASO = { 5: 'de 5 en 5', 10: 'de 10 en 10', 1: 'completa (todos)' };

/* tramos y excepciones: una sola fila plegada, igual de alta en todas las islas; la lista se abre al tocarla */
function tramosIsla(o, abierto) {
  const L = o.L, tr = o.tramos || [], exc = Object.keys(o.ovr || {}).sort((a, b) => a - b), cta = [];
  if (!tr.length && !exc.length) return '<div class="ctr0">Sin tramos: numeración seguida</div>';
  if (tr.length) cta.push(`${tr.length} tramo${tr.length === 1 ? '' : 's'}`);
  if (exc.length) cta.push(`${exc.length} excepci${exc.length === 1 ? 'ón' : 'ones'}`);
  const items = [
    ...tr.map((t, i) => {
      const sig = tr[i + 1], txt = sig ? rango(L, t.n, sig.n - 1) : `${L}${t.n} en adelante`;
      return `<li><span><b>${esc(txt)}</b><small>${t.id}</small></span><button data-ctra="${esc(L)}:${t.n}" aria-label="Quitar tramo desde ${esc(L + t.n)}">✕</button></li>`;
    }),
    ...exc.map(n => `<li><span><b>Solo ${esc(L + n)}</b><small>${o.ovr[n]}</small></span><button data-cexc="${esc(L)}:${esc(n)}" aria-label="Quitar excepción ${esc(L + n)}">✕</button></li>`),
  ].join('');
  return `<details class="ctr"${abierto ? ' open' : ''}><summary>${cta.join(' · ')}</summary><ul class="trl">${items}</ul></details>`;
}

/* avance de lo verificado en una isla */
function detalleIsla(o) {
  const L = o.L;
  const vf = Object.keys(o.vf || {}).map(Number), mal = vf.filter(n => estadoCont(o, n).ver === 'mal');
  const tot = largoCatalogo(o), ok = vf.length - mal.length;
  const verTxt = vf.length
    ? `<span class="cbar" aria-hidden="true"><i style="width:${Math.round(ok / tot * 100)}%"></i></span>Verificados: <b>${ok}</b> de ${tot}${mal.length ? ` · <b class="vd">${mal.length} leído${mal.length === 1 ? '' : 's'} con otro ID</b> (${mal.map(n => esc(L + n)).join(', ')})` : ''}`
    : 'Sin verificados: aún no se generan QR';
  const max = maxVerificado(o), qrTxt = max ? ` · QR hasta <b>${esc(L + max)}</b>` : '';
  return `<small>${verTxt}${qrTxt}</small>`;
}

function pillIsla(o) {
  const vf = Object.keys(o.vf || {}).map(Number), mal = vf.filter(n => estadoCont(o, n).ver === 'mal').length, ok = vf.length - mal, tot = largoCatalogo(o);
  if (mal) return estadoPill('mal', `! ${mal} distinto${mal === 1 ? '' : 's'}`);
  if (!ok) return estadoPill('no', 'Sin verificar');
  return ok === tot ? estadoPill('ok', '✓ Completa') : estadoPill('par', `${ok} de ${tot}`);
}

export function render() {
  const { cat, isl } = state, v = activa();
  const faltan = isl.map(i => normL(i.l)).filter(L => L && !cat[L]);
  /* índice de letras (móvil): salta directo a la isla */
  const letras = [...new Set([...Object.keys(cat).sort(), ...faltan])];
  $('#catIdx').innerHTML = letras.length > 3 ? letras.map(L => `<button data-irisla="${esc(L)}"${cat[L] ? '' : ' class="miss"'} aria-label="Ir a la isla ${esc(L)}">${esc(L)}</button>`).join('') : '';
  /* al quitar un tramo la lista se redibuja: las que estaban abiertas siguen abiertas */
  const abiertas = new Set($$('#cat details.ctr[open]').map(d => d.closest('[data-isla]').dataset.isla));
  $('#cat').innerHTML = Object.keys(cat).sort().map(L => {
    const o = cat[L];
    const verBtn = v && v.L === L ? '' : `<button data-cver="${esc(L)}">Verificar</button>`;
    return `<div class="ce" data-isla="${esc(L)}"><div class="h"><div class="L">${esc(L)}</div><div><b>Isla ${esc(L)}</b><br><small>${esc(L)}1 = ${o.base} · salto ${o.step}${o.fac ? ' · ' + esc(o.fac) : ''}${String(o.ref).startsWith(L + '1_') ? '' : `<br>Ref.: ${esc(o.ref)} = ${o.refId}`}</small></div>${pillIsla(o)}</div>
    ${detalleIsla(o)}
    ${tramosIsla(o, abiertas.has(L))}
    <details><summary>Ver contenedores y QR</summary>${islaTbl(o, 0)}</details>
    <div class="bt">${verBtn}<button data-genqr="cont:${esc(L)}">Generar etiquetas</button><button data-cl="${esc(L)}">Copiar lista</button>${masMenu(`<button data-cdel="${esc(L)}">Quitar</button>`, 'la isla ' + L)}</div></div>`;
  }).join('')
    + faltan.map(L => `<div class="ce miss" data-isla="${esc(L)}"><div class="h"><div class="L">${esc(L)}</div><div><b>Isla ${esc(L)}</b><br><small>Falta: escanea o escribe una etiqueta de esta isla.</small></div></div></div>`).join('')
    || '<p class="next">Aún no hay islas en el catálogo.</p>';
  renderVer();
}

const rango = (L, a, b) => a === b ? `${L}${a}` : `${L}${a}–${L}${b}`;

function tramoHtml(L, t) {
  const r = `<b>${esc(rango(L, t.a, t.b))}</b>`;
  if (t.tipo === 'serie') return `<li class="vs">${r}: siguen la enumeración</li>`;
  if (t.tipo === 'desp') return `<li class="vd">${r}: <b>NO siguen la enumeración</b> · ID ${signo(t.dif)} · ${esc(L + t.a)} = ${t.id}</li>`;
  if (t.tipo === 'pend') return `<li class="vp">${r}: falta escanear</li>`;
  if (t.tipo === 'duda') return `<li class="vp">${r}: por determinar (aquí cambia algo; te pido los del medio)</li>`;
  return `<li class="vn">${r}: sin verificar aún</li>`;
}

const ESTADO = {
  leido: f => f.id === f.reg ? '<span class="vs">✓ leído</span>' : `<span class="vd">✗ leído (catálogo ${f.reg})</span>`,
  deducido: f => f.id === f.reg ? '<span class="vs">≈ deducido</span>' : `<span class="vd">≈ deducido (catálogo ${f.reg})</span>`,
  pend: () => '<span class="vp">⏳ escanear</span>',
  duda: () => '<span class="vp">? por determinar</span>',
  nada: () => '<span class="vn">—</span>',
};

export function renderVer() {
  const v = activa(), box = $('#caVer'), inp = $('#caScan');
  if (!v) { box.innerHTML = ''; inp.placeholder = SCAN_PH; return; }
  const { L } = v, { filas, tramos, pend, cambios, corrida, abierto, leidos } = analizar(v), sig = pend[0];
  inp.placeholder = sig ? `Verificando isla ${L}: escanea ${L}${sig}` : `Verificando isla ${L}: sin pendientes`;
  const siguiente = sig
    ? `Escanea <b class="vbig">${esc(L + sig)}</b>${pend.length > 1 ? ` · luego ${pend.slice(1, 8).map(n => esc(L + n)).join(', ')}${pend.length > 8 ? '…' : ''}` : ''} <small>(faltan ${pend.length})</small>`
    : '<b>✓ No falta nada por escanear.</b> Revisa el resumen y pulsa «Aplicar».';
  const filasHtml = filas.map(f => `<tr><td class="tn">${esc(L + f.n)}</td><td>${f.reg}</td><td>${f.id ?? ''}</td><td>${ESTADO[f.como](f)}${f.como === 'leido' ? ` <button class="vx" data-verdel="${f.n}" aria-label="Borrar lectura de ${esc(L + f.n)}">✕</button>` : ''}</td></tr>`).join('');
  const avisos = [
    corrida ? `Toda la isla está corrida igual (${signo(corrida.id - corrida.serie)}): al aplicar se recalcula la isla con ${esc(L)}1 = ${corrida.id}.` : '',
    abierto ? `Desde ${esc(L + abierto.a)} no sigue la enumeración y llega hasta el final (${esc(L + v.hasta)}). Al aplicar se asume que <b>sigue así después de ${esc(L + v.hasta)}</b>. Si la isla tiene más contenedores, sube «Hasta» para comprobar dónde termina.` : '',
    pend.length && leidos ? `Faltan ${pend.length} por escanear: puedes aplicar igual; lo que falta queda como está hoy en el catálogo.` : '',
  ].filter(Boolean).map(t => `<div class="hit cf">${t}</div>`).join('');
  const aplicarTxt = cambios ? `Aplicar (${cambios} cambio${cambios === 1 ? '' : 's'})` : 'Aplicar (guardar verificados)';
  const pasos = PASOS.map(p => `<option value="${p}"${p === v.paso ? ' selected' : ''}>${NOMBRE_PASO[p]}</option>`).join('');
  box.innerHTML = `<div class="ce ver">
    <div class="h"><div class="L">${esc(L)}</div><div><b>Verificando isla ${esc(L)}</b><br><small>Escanea las etiquetas reales en el lector de arriba (o escríbelas abajo). Si dos lecturas no cuadran, te pido la del medio hasta encontrar el punto exacto del cambio. Nada se guarda hasta «Aplicar».</small></div></div>
    <div class="vsig">${siguiente}</div>
    <ul class="vtr">${tramos.map(t => tramoHtml(L, t)).join('')}</ul>
    ${avisos}
    <details><summary>Detalle por contenedor</summary><div class="tsc"><table class="it cat"><thead><tr><th>Contenedor</th><th>Catálogo</th><th>Real</th><th>Estado</th></tr></thead><tbody>${filasHtml}</tbody></table></div></details>
    <div class="bt"><label class="vh">Modo<select id="verPaso">${pasos}</select></label>
      <label class="vh">Hasta ${esc(L)}<input id="verHasta" type="number" min="${v.paso}" step="${v.paso}" value="${v.hasta}"></label>
      <button class="pri" data-verapl="1"${leidos ? '' : ' disabled'}>${aplicarTxt}</button>
      <button data-verfin="1">Terminar sin guardar</button></div>
  </div>`;
}

export const setMsg = html => { $('#caMsg').innerHTML = html; };
