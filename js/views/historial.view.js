/* Vista "Historial" (oculta en la navegación por ahora; accesible con #historial) */
import { $, esc } from '../core/dom.js';
import { buscar, totales, lookup } from '../models/historial.model.js';
import { DIAS } from '../config/constants.js';
import { fechaISO } from '../core/fechas.js';

export function render() {
  const q = $('#hq').value.trim().toUpperCase(), hoyI = fechaISO();
  const list = buscar(q);
  $('#hl').innerHTML = list.length ? list.map(({ h, i }) => {
    const t = totales(h);
    const ex = q ? lookup(q).filter(o => o.fecha === h.fecha).map(o => `<p class="fx">${esc(q)} → ${esc(o.que)} · ${esc(o.cont)} (isla ${esc(o.isla)}, ruta ${o.ruta})</p>`).join('') : '';
    return `<article class="hc"><div class="hd2"><div><b>${esc((h.dia && DIAS[h.dia]) || 'Programación')}${h.fiso === hoyI ? ' <span class="md">HOY</span>' : ''}</b><small>${esc(h.fecha)}${h.cic ? ' · ciclo ' + esc(h.cic) : ''}</small></div>
      <div class="chs">${(h.plan || []).map(p => `<span>${esc(p.L)}</span>`).join('')}</div></div>
      <div class="nums"><span><b>${t.rutas}</b> rutas</span><span><b>${t.cont}</b> contenedores</span><span><b>${t.nex}</b> NEX</span><span><b>${t.dc}</b> DC</span></div>${ex}
      <div class="bt">${h.isl ? `<button class="pri" data-ho="${i}">Abrir</button><button data-hp="${i}">Ver planilla</button><button data-hb="${i}">Usar como base para hoy</button>` : ''}<button data-h="${i}">Copiar</button></div></article>`;
  }).join('') : `<p class="next">${q ? 'Nada coincide con esa búsqueda.' : 'Todavía no hay programaciones guardadas.'}</p>`;
}
