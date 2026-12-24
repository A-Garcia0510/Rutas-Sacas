/* Datos de las etiquetas QR (qué texto lleva cada QR y qué se imprime) */
import { state } from './state.js';
import { serieNex, skId, diaNex, sacaCol, dcKeys, esNex } from './sacas.model.js';
import { contId, contName, findById, maxVerificado, puedeQR, verificado } from './islas.model.js';
import { parseQR } from './lector.model.js';
import { num } from './config.model.js';
import { DIAS, DEFAULT_FAC } from '../config/constants.js';
import { nf } from '../core/dom.js';

export const qPayload = x => x.kind === 'custom' ? x.text : `{"container_id":${x.id},"facility_id":"${x.fac}","assignment":"${x.asg}"}`;

/* ver: true = etiqueta real leída · false = ID calculado (cambia el diseño de la etiqueta) */
/* solo hasta el último contenedor verificado de la isla (max) */
export function itemsContenedor({ L, de, ha, fac }) {
  const o = state.cat[L], a = Math.max(1, de | 0), b = Math.max(a, ha | 0), items = [], max = o ? maxVerificado(o) : 0;
  if (o) for (let k = a; k <= Math.min(b, a + 199, max); k++) { if (!puedeQR(o, k)) continue; const nm = contName(o, k); items.push({ kind: 'cont', id: contId(o, k), fac, asg: nm, label: nm, ver: verificado(o, k) }); }
  return { items, o, max };
}

export function itemsNex({ de, cant, salto, fac }) {
  const a = de | 0, cnt = Math.min(200, Math.max(1, cant | 0)), stp = Math.max(1, salto | 0), items = [], miss = [];
  for (let k = 0; k < cnt; k++) {
    const n = a + k * stp; if (!esNex(n)) break;
    const rf = state.scat[serieNex(n)]; if (!rf) { miss.push(diaNex(n)); continue; }
    items.push({ kind: 'nex', id: skId(rf, n), fac, asg: String(n), label: nf.format(n), big: nf.format(n), dia: diaNex(n) });
  }
  return { items, miss: [...new Set(miss)] };
}

export function itemsCustom({ raw, porLinea, titulo }) {
  const texts = (porLinea ? raw.split(/\r?\n/) : [raw.replace(/\s+$/, '')]).map(t => t.trim() ? t : '').filter(Boolean).slice(0, 200);
  const items = []; let largos = 0;
  texts.forEach((t, i) => {
    if (t.length > 1200) { largos++; return; }
    items.push({ kind: 'custom', text: t, title: porLinea && texts.length > 1 ? (titulo ? titulo + ' ' : '') + '#' + (i + 1) : titulo, label: (titulo || t).slice(0, 30) });
  });
  return { items, largos, vacio: !raw.trim() };
}

/* rango para el handheld: dos QR de texto plano (solo el número), el primero y el último a imprimir */
export function itemsRango({ de, ha }) {
  const ok = Number.isSafeInteger(de) && Number.isSafeInteger(ha) && de > 0 && ha >= de;
  const qr = (t, n) => ({ kind: 'custom', text: String(n), title: `${t} ${n}`, label: `${t} ${n}`, rango: t, de, ha, dia: esNex(n) ? diaNex(n) : '' });
  return { items: ok ? [qr('DESDE', de), qr('HASTA', ha)] : [], ok, cant: ok ? ha - de + 1 : 0 };
}

export function itemsDc({ sel, fac }) {
  const keys = (sel.length ? sel : dcKeys()).sort((a, b) => a - b), items = [];
  keys.forEach(n => { const d = state.dcs[n]; if (d) items.push({ kind: 'dc', id: d.id, fac, asg: 'DC' + n, label: 'DC ' + n, big: String(n) }); });
  return { items, total: dcKeys().length };
}

/* etiqueta de un contenedor o saca de la programación (para el zoom), con contexto de ruta */
export function itemFromPlan(pi, ri, k, j) {
  const p = state.plan[pi], r = p.rutas[ri], c = r.cont[k], fac = (state.cat[p.L] && state.cat[p.L].fac) || DEFAULT_FAC;
  if (j == null || isNaN(j)) return !c.qr ? null : { kind: 'cont', id: c.id, fac, asg: c.n, label: c.n, ver: c.ver };
  const sc = c.sac[j];
  const x = sc.t === 'DC'
    ? { kind: 'dc', id: sc.id, fac, asg: 'DC' + sc.n, label: 'DC ' + sc.n, big: sc.n }
    : { kind: 'nex', id: sc.id, fac, asg: sc.n, label: nf.format(+sc.n), big: nf.format(+sc.n), dia: diaNex(sc.n) };
  x.ctx = { pi, ri, isla: p.L, ruta: ri + 1, madre: r.madre, cont: c.n, ok: r.ok, col: sacaCol(sc), tag: sc.t === 'DC' ? 'DC' : diaNex(sc.n).toUpperCase(), diaProg: DIAS[+state.cfg.dia] || '' };
  return x;
}

/* etiqueta desde los catálogos (algo que no está en la programación de hoy).
   ref: 'cont:G:5' | 'nex:10200' | 'dc:515' */
export function itemCatalogo(ref) {
  const [t, a, b] = ref.split(':');
  if (t === 'cont') { const o = state.cat[a]; if (!o || !puedeQR(o, +b)) return null; const nm = contName(o, +b); return { kind: 'cont', id: contId(o, +b), fac: o.fac || DEFAULT_FAC, asg: nm, label: nm, ver: verificado(o, +b) }; }
  if (t === 'nex') { const n = +a, rf = state.scat[serieNex(n)]; if (!rf) return null; return { kind: 'nex', id: skId(rf, n), fac: DEFAULT_FAC, asg: String(n), label: nf.format(n), big: nf.format(n), dia: diaNex(n) }; }
  if (t === 'dc') { const d = state.dcs[a]; if (!d) return null; return { kind: 'dc', id: d.id, fac: DEFAULT_FAC, asg: 'DC' + a, label: 'DC ' + a, big: a }; }
  return null;
}

/* busca etiquetas puntuales en los catálogos (aunque estén fuera del rango del formulario):
   contenedor (A15, A15_AM1), saca (10500, 10.500, DC 515), un ID, o el texto leído de un QR */
export function buscarEtiquetas(raw) {
  const out = [], seen = new Set();
  const add = ref => { if (seen.has(ref)) return; const x = itemCatalogo(ref); if (x) { seen.add(ref); out.push(x); } };
  const p = /[{:]/.test(raw) ? parseQR(raw) : null;
  if (p) { add(p.kind === 'cont' ? `cont:${p.L}:${p.n}` : p.kind + ':' + p.num); return out; }
  const q = String(raw).toUpperCase().replace(/[.\s]/g, '');
  const dc = /^DC[-_]?(\d+)$/.exec(q);
  if (dc) { add('dc:' + +dc[1]); return out; }
  const nm = /^([A-Z]+)(\d+)(?:_[A-Z0-9]+)?$/.exec(q);
  if (nm) { add(`cont:${nm[1]}:${+nm[2]}`); return out; }
  if (!/^\d+$/.test(q)) return out;
  const n = +q;
  if (esNex(n)) add('nex:' + n);                                   /* n.º de saca NEX */
  if (state.dcs[n]) add('dc:' + n);                                /* n.º de DC */
  const f = findById(n); if (f) add(`cont:${f.o.L}:${f.n}`);       /* ID de contenedor */
  for (const o of Object.values(state.scat)) {                     /* ID de una NEX */
    const k = (n - o.refId) / num('sStep', 7), m = o.refNum + k;
    if (Number.isInteger(k) && serieNex(m) === o.serie) add('nex:' + m);
  }
  Object.values(state.dcs).forEach(d => { if (d.id === n) add('dc:' + d.num); });  /* ID de DC */
  return out;
}
