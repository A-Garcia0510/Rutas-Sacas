/* Sacas de la programación cuya etiqueta ya se escaneó hoy. Con todas las de una ruta leídas, la ruta se marca sola.
   Valen solo para la fecha, el día y el ciclo en curso: las NEX repiten números cada semana y una lectura
   vieja no debe contar. Se guardan en este navegador. */
import { state } from './state.js';
import { read, write } from '../core/storage.js';
import { hoy } from '../core/fechas.js';
import { emit } from '../core/bus.js';

let L = read('leidas', { de: '', xs: [] });
const turno = () => `${hoy()}|${state.cfg.dia}|${state.cfg.cic}`;
const vigentes = () => L.de === turno() ? L.xs : [];
const clave = (t, n) => t + n;

/* anota una saca leída (q: QR de una NEX o un DC). false si ya estaba */
export function leer(q) {
  const k = clave(q.kind === 'dc' ? 'DC' : 'NEX', q.num), xs = vigentes();
  if (xs.includes(k)) return false;
  L = { de: turno(), xs: [...xs, k] }; write('leidas', L);
  emit('changed', 'isl');
  return true;
}
/* las sacas con número estimado no tienen etiqueta real: nunca cuentan como leídas */
export const leida = s => !s.est && vigentes().includes(clave(s.t, s.n));
/* avance de una ruta del plan: { n leídas, tot } */
export function deRuta(r) {
  const s = r.cont.flatMap(c => c.sac);
  return { n: s.filter(leida).length, tot: s.length };
}
export function limpiar() { L = { de: '', xs: [] }; write('leidas', L); emit('changed', 'isl'); }
