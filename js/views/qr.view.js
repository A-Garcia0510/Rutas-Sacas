/* Vista "Generador QR": formulario lateral y lista de etiquetas */
import { $, $$, esc } from '../core/dom.js';
import { state } from '../models/state.js';
import { maxVerificado } from '../models/islas.model.js';
import { dcKeys } from '../models/sacas.model.js';
import { qPayload } from '../models/etiquetas.model.js';
import { qView } from './qr-canvas.js';

const TITULOS = { cont: 'Contenedor', nex: 'Saca NEX', dc: 'Saca DC', cus: 'QR personalizado', rng: 'Rango handheld' };
const PREVIEW_MAX = 60;

export function setTipo(qt) {
  $$('[data-qt]').forEach(x => x.setAttribute('aria-pressed', x.dataset.qt === qt));
  $('#qCont').hidden = qt !== 'cont'; $('#qNex').hidden = qt !== 'nex'; $('#qDc').hidden = qt !== 'dc'; $('#qCus').hidden = qt !== 'cus'; $('#qRng').hidden = qt !== 'rng';
  $('#qFacL').hidden = qt === 'cus' || qt === 'rng';
  $('.qg').dataset.tipo = qt;
  $('#qTitle').textContent = TITULOS[qt];
}

/* lee el formulario según el tipo */
export function form() {
  return {
    fac: $('#qFac').value.trim(),
    L: $('#qIsla').value, de: +$('#qDe').value, ha: +$('#qHa').value,
    nDe: +$('#qNDe').value, nCant: +$('#qNCa').value, nSalto: +$('#qNSt').value,
    rDe: +$('#qRDe').value, rHa: +$('#qRHa').value, rSalto: Math.max(1, $('#qRSt').value | 0),
    raw: $('#qCX').value, porLinea: $('#qCL').checked, titulo: $('#qCT').value.trim(),
    sel: [...$('#qDcs').selectedOptions].map(o => o.value),
  };
}

/* opciones de islas y DC según los catálogos */
export function fillSelects() {
  const cur = $('#qIsla').value;
  $('#qIsla').innerHTML = Object.keys(state.cat).sort().map(L => `<option${L === cur ? ' selected' : ''}>${esc(L)}</option>`).join('');
  const sel = new Set([...$('#qDcs').selectedOptions].map(o => o.value));
  $('#qDcs').innerHTML = dcKeys().map(n => `<option value="${esc(n)}"${sel.has(n) ? ' selected' : ''}>DC ${esc(n)} · ID ${esc(state.dcs[n].id)}</option>`).join('');
  const o = state.cat[$('#qIsla').value];
  if (o && o.fac && !$('#qFac').dataset.touched) $('#qFac').value = o.fac;
  /* «Hasta» sigue al último verificado, salvo que se haya pedido un número menor */
  const ha = $('#qHa'), max = o ? maxVerificado(o) : 0;
  ha.max = max || 1;
  if (!ha.dataset.touched || +ha.value > max) ha.value = max;
}

/* escribe el rango del handheld en el formulario */
export function setRango(de, ha) { $('#qRDe').value = de; $('#qRHa').value = ha; }

export const setInfo = html => { $('#qInfo').innerHTML = html; };

export function renderList(items) {
  const list = $('#qList');
  list.innerHTML = '';
  $('#qCount').textContent = items.length; $('#qCountL').textContent = items.length === 1 ? 'etiqueta' : 'etiquetas';
  $('#qSheet').disabled = $('#qCopy').disabled = !items.length;
  if (!items.length) list.innerHTML = '<div class="qempty">Aún no hay etiquetas para mostrar. Revisa los datos de la izquierda.</div>';
  if (typeof qrcode !== 'function') { list.innerHTML = '<p class="next">Cargando el generador de QR…</p>'; return; }
  items.slice(0, PREVIEW_MAX).forEach((x, i) => {
    const d = document.createElement('div'); d.className = 'qi';
    const cv = qView(x);
    if (x.kind === 'dc' || x.kind === 'custom') cv.className = 'tag';
    cv.dataset.zi = i; cv.title = 'Clic para ampliar'; cv.style.cursor = 'zoom-in';
    const sg = document.createElement('div'); sg.className = 'stage'; sg.appendChild(cv); d.appendChild(sg);
    const qh = document.createElement('div'); qh.className = 'qh'; qh.title = qPayload(x);
    const nb = document.createElement('b'); nb.textContent = x.kind === 'custom' ? (x.title || x.text) : x.label;
    const ns = document.createElement('small'); ns.textContent = x.kind === 'custom' ? x.text.length + ' caract.' : 'ID ' + x.id;
    if (x.kind === 'cont') { const s = document.createElement('span'); s.className = 'qv ' + (x.ver ? 'ok' : 'calc'); s.textContent = x.ver ? '✓ Verificado' : '≈ Calculado'; qh.append(nb, s, ns); }
    else qh.append(nb, ns); d.appendChild(qh);
    const bt = document.createElement('div'); bt.className = 'bt';
    bt.innerHTML = `<button data-qd="${i}">Descargar</button><button data-qc="${i}">Copiar texto</button>`;
    d.appendChild(bt);
    list.appendChild(d);
  });
  if (items.length > PREVIEW_MAX) list.insertAdjacentHTML('beforeend', `<p class="next">Vista previa de ${PREVIEW_MAX} de ${items.length}. "Descargar todas" las incluye todas.</p>`);
}
