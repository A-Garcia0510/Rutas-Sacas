/* Lectura de etiquetas QR y registro en los catálogos.
   Formato (igual para contenedores y sacas):
     {"container_id":10078485,"facility_id":"STM1","assignment":"G5_AM1"}
   Tolerante a lectores con teclado en otro idioma que cambian comillas, llaves, dos puntos o guion bajo. */
import { state } from './state.js';
import { num } from './config.model.js';
import { serieNex, skId, saveDc, saveSerieNex, esNex } from './sacas.model.js';
import { findById, saveIsla, saveExcepcion, saveTramo, marcarVerificado, contId } from './islas.model.js';
import { nf } from '../core/dom.js';

export function parseQR(raw) {
  const idm = /container.?id[^0-9A-Za-z]*(\d+)/i.exec(raw) || /(?:bag|sack|saca|item)?.?id[^0-9A-Za-z]*(\d{5,})/i.exec(raw.replace(/facility.?id[^,}]*/ig, ''));
  const fac = (/(?:facility.?id|servicentro)[^0-9A-Za-z]*([A-Za-z0-9]+)/i.exec(raw) || [])[1] || '';
  let ai = raw.search(/assignment/i), kl = 10;
  if (ai < 0) { const nm = /(?<![A-Za-z])name/i.exec(raw); if (nm) { ai = nm.index; kl = 4; } }
  if (!idm || ai < 0) return null;
  const tk = (/^[^A-Za-z0-9]*([A-Za-z0-9](?:[A-Za-z0-9.]|[-_?'¿ ](?=[A-Za-z0-9]))*)/.exec(raw.slice(ai + kl)) || [])[1];
  if (!tk) return null;
  const id = +idm[1], T = tk.toUpperCase().trim();
  let m = /^([A-Z]+)(\d+)[^A-Z0-9]?([A-Z]+\d*)$/.exec(T);
  if (m) return { kind: 'cont', L: m[1], n: +m[2], cic: m[3], id, fac };
  m = /^DC[^0-9]?(\d+)$/.exec(T);
  if (m) return { kind: 'dc', num: +m[1], id, fac };
  if (/^\d[\d.]*$/.test(T)) {
    /* NEX: 10.000–69.999 (base del día). Cualquier otro número es DC */
    const n = +T.replace(/\./g, '');
    return { kind: esNex(n) ? 'nex' : 'dc', num: n, id, fac };
  }
  return null;
}

/* lectura flexible de un código de saca que no sigue el formato: llena el formulario para confirmar */
export function skParse(raw) {
  let nums = [...raw.matchAll(/([A-Za-z_]+)\W{1,4}(?:[Dd][Cc][-_ ]?)?(\d[\d.]*)(?![A-Za-z0-9])/g)].map(m => ({ k: m[1].toLowerCase(), n: +m[2].replace(/\./g, '') }));
  if (!nums.length) nums = [...raw.matchAll(/(?<![A-Za-z0-9])(\d[\d.]*)(?![A-Za-z0-9])/g)].map(m => ({ k: '', n: +m[1].replace(/\./g, '') }));
  if (!nums.length) return null;
  const id = nums.find(x => /id$/.test(x.k) && !/facility/.test(x.k));
  let n = nums.find(x => x !== id && (/assign|bag|saca|sack|num|label/.test(x.k) || x.n < 100000));
  if (!id && nums.length === 1) return { num: nums[0].n };
  if (!n) n = nums.find(x => x !== id);
  return { id: id ? id.n : undefined, num: n ? n.n : undefined, dc: /\bdc\b|dc[-_ ]?\d/i.test(raw) };
}

/* texto buscable de una etiqueta leída (G5_AM1, DC515, 10200) */
export const qrTexto = q => q.kind === 'cont' ? `${q.L}${q.n}_${q.cic}` : q.kind === 'dc' ? 'DC' + q.num : String(q.num);

export const qName = q => q.kind === 'cont' ? `${q.L}${q.n}_${q.cic}` : q.kind === 'dc' ? `DC ${q.num}` : `NEX ${nf.format(q.num)}`;

/* ¿este ID ya pertenece a otra etiqueta? (también otro contenedor de la misma isla: así se nota
   si la isla está corrida, p. ej. el ID leído para G15 es el que el catálogo da a G16) */
function owner(id, q) {
  const f = findById(id);
  if (f && !(q.kind === 'cont' && f.o.L === q.L && f.n === q.n)) return `${f.o.L}${f.n}_${f.o.cic}`;
  const d = Object.values(state.dcs).find(x => +x.id === +id && !(q.kind === 'dc' && +x.num === +q.num));
  if (d) return 'DC ' + d.num;
  for (const o of Object.values(state.scat)) {
    const k = (id - o.refId) / num('sStep', 7), n = o.refNum + k;
    if (Number.isInteger(k) && serieNex(n) === o.serie && !(q.kind === 'nex' && serieNex(q.num) === o.serie)) return 'NEX ' + nf.format(n);
  }
  return '';
}

/* new | same | conflict (isla: true si el choque es con la enumeración de una isla ya registrada) */
export function checkQR(q) {
  const ow = owner(q.id, q);
  if (q.kind === 'cont') { const p = state.cat[q.L]; if (p) { const exp = contId(p, q.n); return exp === q.id ? { st: 'same', ow } : { st: 'conflict', ow, isla: true, dif: q.id - exp, was: `${q.L}${q.n}_${p.cic} ya figura con ID ${exp}` }; } }
  if (q.kind === 'nex') { const p = state.scat[serieNex(q.num)]; if (p) { const exp = skId(p, q.num); return exp === q.id ? { st: 'same', ow } : { st: 'conflict', ow, was: `la NEX ${nf.format(q.num)} ya figura con ID ${exp}` }; } }
  if (q.kind === 'dc') { const p = state.dcs[String(q.num)]; if (p) return +p.id === q.id ? { st: 'same', ow } : { st: 'conflict', ow, was: `el DC ${q.num} ya figura con ID ${p.id}` }; }
  return { st: ow ? 'conflict' : 'new', ow };
}

/* registra si es nuevo; si ya existe igual no toca nada; si choca, no guarda salvo force.
   Contenedor de una isla ya registrada, según q.modo:
     'solo'  → solo ese contenedor (excepción); el resto de la isla no cambia
     'tramo' → desde ese contenedor en adelante (hasta el siguiente tramo) la serie se corre
     otro    → recalcula toda la isla desde ese contenedor
   Toda etiqueta de contenedor leída que coincide con el catálogo queda verificada.
   Devuelve { st: 'same'|'conflict'|'saved'|'invalid', q, nm, … } para que la vista arme el mensaje */
export function registerQR(q, force) {
  const c = checkQR(q), nm = qName(q);
  if (c.st === 'same' && !force) { if (q.kind === 'cont') marcarVerificado(q.L, q.n, q.id); return { st: 'same', q, nm }; }
  if (c.st === 'conflict' && !force) return { st: 'conflict', q, nm, was: c.was, ow: c.ow, isla: !!c.isla, dif: c.dif };
  const modo = q.modo || (q.solo ? 'solo' : '');
  if (q.kind === 'cont' && state.cat[q.L] && modo === 'solo') return { st: 'saved', q, nm, force, modo, o: saveExcepcion(q.L, q.n, q.id) };
  if (q.kind === 'cont' && state.cat[q.L] && modo === 'tramo') return { st: 'saved', q, nm, force, modo, o: saveTramo(q.L, q.n, q.id) };
  if (q.kind === 'cont') return { st: 'saved', q, nm, force, modo, o: saveIsla(q.L, q.n, q.id, q.fac, q.cic) };
  if (q.kind === 'dc') { saveDc(q.num, q.id); return { st: 'saved', q, nm }; }
  if (!esNex(q.num)) return { st: 'invalid', q, nm };
  const { o } = saveSerieNex(q.num, q.id);
  const sig = Array.from({ length: 5 }, (_, k) => { const n = q.num + (k + 1) * o.nStep; return { n, id: skId(o, n) }; });
  return { st: 'saved', q, nm, o, sig };
}
