/* Verificación de una isla escaneando sus etiquetas reales.
   - Por puntos de control (paso 5 o 10): X1, X5, X10, X15…
   - Completa (paso 1): todos los contenedores, uno por uno.
   Entre dos lecturas que cuadran entre sí (misma serie) los intermedios se deducen. Si NO cuadran,
   se pide el del medio (búsqueda por mitades) hasta que las dos lecturas queden pegadas: ahí está
   exactamente el punto donde empieza o termina el cambio.
   Nada se guarda en la isla hasta "Aplicar"; entonces la isla se reescribe con la menor cantidad
   de tramos y excepciones (islas.model.reconstruir) y lo escaneado queda verificado.
   La verificación en curso queda en localStorage (sobrevive a recargar la página). */
import { state } from './state.js';
import { read, write, remove } from '../core/storage.js';
import { contId, contIdSerie, largoCatalogo, reconstruir } from './islas.model.js';
import { emit } from '../core/bus.js';

export const PASOS = [5, 10, 1];          // 1 = levantamiento completo
const MAX = 200;
const redondear = (n, paso) => Math.min(MAX, Math.max(paso, Math.ceil(n / paso) * paso));

let ver = read('verif', null);
if (ver && !PASOS.includes(ver.paso)) ver = { ...ver, paso: 5 };
const guardar = () => { write('verif', ver); emit('changed', 'ver'); };

/* verificación en curso (solo si su isla sigue en el catálogo) */
export const activa = () => (ver && state.cat[ver.L] ? ver : null);

export function iniciar(L, paso = 5) {
  ver = { L, paso, hasta: redondear(Math.max(15, largoCatalogo(state.cat[L])), paso), lect: {} };
  guardar();
}
export function terminar() { ver = null; remove('verif'); emit('changed', 'ver'); }
export function setHasta(n) { if (ver) { ver = { ...ver, hasta: Math.max(redondear(+n || ver.paso, ver.paso), maxLeido()) }; guardar(); } }
export function setPaso(p) { if (ver && PASOS.includes(+p)) { ver = { ...ver, paso: +p, hasta: redondear(ver.hasta, +p) }; guardar(); } }
const maxLeido = () => Math.max(0, ...Object.keys(ver.lect).map(Number));

/* anota una lectura (no guarda en la isla). Si es más allá de "hasta", lo amplía. */
export function leer(n, id) {
  ver = { ...ver, hasta: Math.max(ver.hasta, redondear(n, ver.paso)), lect: { ...ver.lect, [n]: id } };
  guardar();
}
export function borrarLectura(n) { const lect = { ...ver.lect }; delete lect[n]; ver = { ...ver, lect }; guardar(); }

/* puntos de control: 1, 5, 10, 15… hasta (paso 1: todos) */
export const puntos = (h, paso) => paso === 1 ? Array.from({ length: h }, (_, k) => k + 1)
  : [1, ...Array.from({ length: Math.floor(h / paso) }, (_, k) => (k + 1) * paso)];

/* filas:  { n, reg (ID que da hoy el catálogo), serie (por enumeración: base + tramos), id (real: leído o
           deducido), como: leido | deducido | pend (escanear) | duda (entre dos que no cuadran) | nada }
   tramos: grupos seguidos con la misma diferencia respecto de la serie (tipo serie | desp | pend | duda | nada)
   pend:   n.º que falta escanear, en el orden en que conviene hacerlo
   cambios: contenedores conocidos cuyo ID real no es el que da hoy el catálogo
   corrida: toda la isla corrida igual desde X1 (al aplicar se recalcula la base)
   abierto: el último conocido no sigue la serie y llega justo a "hasta": no se sabe si sigue después */
export function analizar(v = activa()) {
  const o = state.cat[v.L], step = o.step, lect = v.lect, pts = new Set(puntos(v.hasta, v.paso));
  const leidos = Object.keys(lect).map(Number).sort((a, b) => a - b);
  const filas = [];
  for (let n = 1; n <= v.hasta; n++) {
    const reg = contId(o, n), serie = contIdSerie(o, n);
    let id = lect[n] != null ? +lect[n] : null, como = id != null ? 'leido' : '';
    if (id == null) {
      const a = leidos.filter(x => x < n).pop(), b = leidos.find(x => x > n);
      if (a != null && b != null && lect[b] - lect[a] === (b - a) * step) { id = +lect[a] + (n - a) * step; como = 'deducido'; }
      else if (a != null && b != null) como = pts.has(n) || n === Math.floor((a + b) / 2) ? 'pend' : 'duda';
      else como = pts.has(n) ? 'pend' : 'nada';
    }
    filas.push({ n, reg, serie, id, como });
  }
  const tramos = [];
  for (const f of filas) {
    const tipo = f.id == null ? f.como : f.id === f.serie ? 'serie' : 'desp', dif = f.id == null ? 0 : f.id - f.serie;
    const t = tramos[tramos.length - 1];
    if (t && t.tipo === tipo && t.dif === dif) t.b = f.n;
    else tramos.push({ tipo, dif, a: f.n, b: f.n, id: f.id });
  }
  const pend = filas.filter(f => f.como === 'pend').map(f => f.n);
  const cambios = filas.filter(f => f.id != null && f.id !== f.reg).length;
  const con = tramos.filter(t => t.tipo === 'serie' || t.tipo === 'desp');
  const difs = new Set(con.map(t => t.dif));
  const corrida = con.length && difs.size === 1 && con[0].tipo === 'desp' && con[0].a === 1 && !pend.length ? filas[0] : null;
  const ult = con[con.length - 1];
  const abierto = ult && ult.tipo === 'desp' && ult.b === v.hasta && con.some(t => t.tipo === 'serie') ? ult : null;
  return { o, filas, tramos, pend, cambios, corrida, abierto, leidos: leidos.length };
}

/* guarda en la isla lo conocido (leído o deducido); lo pendiente se queda como está hoy.
   Devuelve un resumen para el mensaje. */
export function aplicar() {
  const v = activa(); if (!v) return null;
  const { filas, cambios } = analizar(v), deseado = [];
  filas.forEach(f => { deseado[f.n] = f.id ?? f.reg; });
  const leidos = Object.fromEntries(Object.entries(v.lect).filter(([n]) => +n <= v.hasta));
  const o = reconstruir(v.L, v.hasta, deseado, leidos);
  return { o, cambios, leidos: Object.keys(leidos).length, conocidos: filas.filter(f => f.id != null).length,
    tramos: (o.tramos || []).length, exc: Object.keys(o.ovr || {}).length };
}
