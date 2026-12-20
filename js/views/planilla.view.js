/* Vista "Planilla": resumen imprimible de la programación */
import { $, esc, nf, plural } from '../core/dom.js';
import { state } from '../models/state.js';
import { sacaCol, sacaTag } from '../models/sacas.model.js';
import { DIAS } from '../config/constants.js';

const slot = x => x
  ? `<span class="sl"><i style="background:${sacaCol(x)}">${sacaTag(x)}</i>${esc(x.t === 'NEX' ? nf.format(+x.n) : x.n)}</span>`
  : '<span class="em">—</span>';

function ruta(r, ri) {
  const tot = r.nN + r.nD;
  return `<article class="pr${r.ok ? ' ok' : ''}"><header><h3>Ruta ${ri + 1}</h3><span class="rg">${esc(r.rango.replace(' a ', ' → '))}</span><span class="okp${r.ok ? '' : ' pe'}">${r.ok ? '✓ Asignada' : 'Pendiente'}</span></header>
    <div class="mad">Madre <b>${esc(r.madre)}</b>${r.mvac ? ' · sin sacas' : ''}</div>
    <div class="gt gh"><span>Contenedor</span><span>Saca 1</span><span>Saca 2</span><span>Saca 3</span><span style="text-align:end">#</span></div>
    ${r.cont.map((c, k) => `<div class="gt gr${k === r.cont.length - 1 ? ' m' : ''}"><span class="n">${esc(c.n)}</span>${[0, 1, 2].map(j => `<span>${slot(c.sac[j])}</span>`).join('')}<span class="q">${c.sac.length}</span></div>`).join('')}
    <footer><span>${r.cont.length} contenedor${plural(r.cont.length, 'es')}</span><span><b>${r.nN}</b> NEX${r.nD ? ` · <b>${r.nD}</b> DC` : ''} · <b>${tot}</b> saca${plural(tot)}</span></footer></article>`;
}

export function render() {
  const { plan, cfg } = state;
  let tc = 0, tn = 0, td = 0, tr = 0;
  plan.forEach(p => p.rutas.forEach(r => { tr++; r.cont.forEach(c => { tc++; c.sac.forEach(x => x.t === 'DC' ? td++ : tn++); }); }));
  $('#plB').innerHTML = plan.map(p => {
    const ns = p.nN + p.nD;
    return `<section class="pi"><h2><span>${esc(p.L)}</span>Isla ${esc(p.L)}<small>${p.rutas.length} ruta${p.rutas.length > 1 ? 's' : ''} · ${p.nC} contenedor${plural(p.nC, 'es')} · ${ns} saca${plural(ns)}</small></h2><div class="prs">${p.rutas.map(ruta).join('')}</div></section>`;
  }).join('') || '<p class="next">No hay islas en la programación.</p>';
  $('#plTot').innerHTML = [[plan.length, 'Islas'], [tr, 'Rutas'], [tc, 'Contenedores'], [tn, 'Sacas NEX'], [td, 'Sacas DC']].map(([n, l]) => `<div><b>${n}</b><small>${l}</small></div>`).join('');
  $('#plSub').textContent = `${DIAS[+cfg.dia] || ''} · ciclo ${cfg.cic} · rutas, contenedores y sacas de la programación actual.`;
}

export function setCapturing(on) { $('#plSec').classList.toggle('cap', on); }
export function setBusy(on) { const b = $('#plImg'); b.disabled = on; b.textContent = on ? 'Generando…' : 'Descargar imagen'; }
