/* Vista previa de la importación de islas (sección Programación) */
import { $, esc, plural } from '../core/dom.js';
import { state } from '../models/state.js';
import { normL } from '../models/islas.model.js';

const MAX_LINEAS = 6;
const lista = (titulo, xs) => xs.length
  ? `<div class="impl"><b>${titulo}</b><ul class="wl">${xs.slice(0, MAX_LINEAS).map(x => `<li>${esc(x)}</li>`).join('')}${xs.length > MAX_LINEAS ? `<li>y ${xs.length - MAX_LINEAS} más</li>` : ''}</ul></div>` : '';

export const limpiar = () => { $('#impMsg').innerHTML = ''; };
export const error = t => { $('#impMsg').innerHTML = `<div class="hit cf">${esc(t)}</div>`; };

export function previa(p, archivo) {
  const hoy = new Set(state.isl.map(i => normL(i.l))), nuevas = p.islas.filter(i => !hoy.has(i.l)).length;
  const nR = p.islas.reduce((a, i) => a + i.r.length, 0), suma = (i, f) => i.r.reduce((a, r) => a + (r[f] || 0), 0);
  const sinId = p.islas.filter(i => !state.cat[i.l]).map(i => i.l);
  const botones = !hoy.size ? '<button class="pri" data-imp="todo">Importar</button>'
    : (nuevas ? `<button class="pri" data-imp="nuevas">Agregar ${nuevas} nueva${plural(nuevas)}</button>` : '') + '<button data-imp="todo">Reemplazar programación</button>';
  $('#impMsg').innerHTML = `<div class="hit"><b>${esc(archivo)}</b>: ${p.islas.length} isla${plural(p.islas.length)} y ${nR} ruta${plural(nR)}
    <div class="impi">${p.islas.map(i => `<span><i>${esc(i.l)}</i>${i.r.length} ruta${plural(i.r.length)} · ${suma(i, 'c')} cont. · ${suma(i, 'tn')} NEX · ${suma(i, 'td')} DC</span>`).join('')}</div>
    ${lista(`${p.omitidas.length} fila${plural(p.omitidas.length)} no se importará${p.omitidas.length === 1 ? '' : 'n'}`, p.omitidas)}
    ${lista('Revisa', [...p.avisos, ...(sinId.length ? [`Sin IDs en el catálogo de islas: ${sinId.join(', ')}`] : []), ...(p.ignoradas.length ? [`Columnas que no se usan: ${p.ignoradas.join(', ')}`] : [])])}
    ${hoy.size ? `<p class="srn">${nuevas ? '«Agregar» no toca las islas que ya están. ' : 'Todas estas islas ya están en la programación. '}«Reemplazar» quita las islas actuales con sus sacas.</p>` : ''}
    <div class="bt">${botones}<button data-imp="no">Cancelar</button></div></div>`;
}
