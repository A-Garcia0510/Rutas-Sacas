/* Marcar / desmarcar una ruta como asignada. Lo usan Programación, el buscador y el QR ampliado.
   Si a la ruta le faltan o le sobran sacas, el primer clic avisa en el mismo botón y el segundo marca igual. */
import { toast, barra, hayDeshacer, ofrecerDeshacer } from '../core/dom.js';
import { emit } from '../core/bus.js';
import { state } from '../models/state.js';
import { toggleOk, marcarOk, descuadre, quedanPendientes } from '../models/programacion.model.js';
import * as lecturas from '../models/lecturas.model.js';

let armado = null;   // { b, key, txt }: botón que está esperando el segundo clic

const siguiente = (pi, ri) => quedanPendientes() ? [['Siguiente pendiente', () => emit('pendiente', pi, ri)]] : [];

/* b: botón pulsado; restaurar: lo deja como estaba si no se confirma.
   sig: ofrece ir a la siguiente ruta pendiente.
   Devuelve true (marcada), false (desmarcada) o null (falta confirmar) */
export function alternarOk(pi, ri, b, restaurar, sig = true) {
  const p = state.plan[pi], r = p && p.rutas[ri]; if (!r) return null;
  const key = `${pi}.${ri}`, falta = r.ok ? '' : descuadre(r);
  const confirmado = armado && armado.b === b && armado.key === key && b.textContent === armado.txt;
  if (falta && !confirmado) {
    const a = armado = { b, key, txt: `${falta} · ¿Marcar igual?` };
    b.textContent = a.txt; b.classList.add('sure');
    setTimeout(() => {
      if (armado !== a) return;
      armado = null; b.classList.remove('sure');
      if (b.isConnected && b.textContent === a.txt) restaurar(b);
    }, 5000);
    return null;
  }
  armado = null; b.classList.remove('sure');
  const ok = toggleOk(pi, ri);
  if (!ok) { toast('Ruta desmarcada'); return ok; }
  const ir = siguiente(pi, ri), txt = `Ruta ${ri + 1} de ${p.L} asignada`;
  if (!ir.length) toast(txt + '. ¡No quedan pendientes!');
  else if (sig && !hayDeshacer()) barra(txt, ir);   // un «Deshacer» a la vista tiene prioridad
  else toast(txt);
  return ok;
}

/* se leyó el QR de una saca de hoy: avance de su ruta y, si era la última y todo cuadra, la marca sola.
   nueva: false si esa saca ya se había leído. Devuelve el texto para mostrar ('' si no va en ninguna ruta) */
export function avanceLectura(q, nueva) {
  const t = q.kind === 'dc' ? 'DC' : 'NEX', n = String(q.num);
  for (let pi = 0; pi < state.plan.length; pi++) for (let ri = 0; ri < state.plan[pi].rutas.length; ri++) {
    const p = state.plan[pi], r = p.rutas[ri];
    if (!r.cont.some(c => c.sac.some(s => s.t === t && s.n === n && !s.est))) continue;
    const { n: van, tot } = lecturas.deRuta(r), nm = `Ruta ${ri + 1} de ${p.L}`;
    const av = `${nueva ? '' : 'Esta saca ya estaba leída. '}${nm}: ${van} de ${tot} sacas leídas`;
    if (r.ok) return `${av}. Ya estaba asignada.`;
    if (van < tot) return `${av}.`;
    const falta = descuadre(r);
    if (falta) return `${av}, pero no se marcó sola: ${falta.toLowerCase().replace('nex', 'NEX').replace('dc', 'DC')}.`;
    ofrecerDeshacer(`${nm} completa: asignada`, marcarOk(pi, ri), siguiente(pi, ri));
    return `✓ ${nm} completa (${tot} de ${tot}): quedó asignada.`;
  }
  return '';
}
