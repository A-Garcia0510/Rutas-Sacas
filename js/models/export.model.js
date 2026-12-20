/* Exportación a texto tabulado (para pegar en planillas u otros sistemas) */
import { state } from './state.js';
import { HEAD } from '../config/constants.js';

export const rutaTxt = (p, r, ri) => r.cont.flatMap(c =>
  (c.sac.length ? c.sac : [{ t: '', n: '', id: '' }]).map(x => [p.L, ri + 1, r.madre, c.n, c.id, x.t, x.n, x.id].join('\t'))
).join('\n');
export const islaTxt = p => p.rutas.map((r, ri) => rutaTxt(p, r, ri)).filter(Boolean).join('\n');

export const rutaConCabecera = (pi, ri) => { const p = state.plan[pi]; return HEAD + '\n' + rutaTxt(p, p.rutas[ri], ri); };
export const todoTxt = () => HEAD + '\n' + state.plan.map(islaTxt).join('\n');

/* versión resumida de la planilla: una fila por contenedor */
export function planillaTxt() {
  const out = ['Isla\tRuta\tRuta madre\tContenedor\tSacas\tCantidad'];
  state.plan.forEach(p => p.rutas.forEach((r, ri) => r.cont.forEach(c =>
    out.push([p.L, ri + 1, r.madre, c.n, c.sac.map(x => (x.t === 'DC' ? 'DC ' : '') + x.n).join(', '), c.sac.length].join('\t')))));
  return out.join('\n');
}
