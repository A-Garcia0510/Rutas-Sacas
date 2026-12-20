/* Búsqueda dentro de la programación del día: contenedores, sacas e islas.
   Devuelve coincidencias con su ubicación (isla, ruta, contenedor) para mostrar y actuar. */
import { state } from './state.js';
import { serieNex, skId, esNex, diaNex } from './sacas.model.js';
import { findById, contName } from './islas.model.js';
import { num } from './config.model.js';

/* normaliza: mayúsculas, sin puntos ni espacios ("10.200" → "10200", "dc 515" → "DC515") */
export const norm = q => String(q).toUpperCase().replace(/[.\s]/g, '');

const MAX = 8;

/* coincidencias en el plan. exact=true → solo exactas (para escaneo) */
export function buscarEnPlan(raw, { exact = false } = {}) {
  const q = norm(raw); if (!q) return [];
  const dc = /^DC(\d+)$/.exec(q), qn = dc ? dc[1] : q;
  const out = [];

  /* isla completa: "G" o "ISLA G" */
  const il = /^(?:ISLA)?([A-Z]{1,3})$/.exec(q);
  if (il) state.plan.forEach((p, pi) => { if (p.L === il[1]) out.push({ tipo: 'isla', pi, score: 0 }); });

  state.plan.forEach((p, pi) => p.rutas.forEach((r, ri) => r.cont.forEach((c, k) => {
    const n = c.n.toUpperCase(), corto = n.split('_')[0];
    /* contenedor: nombre completo, sin ciclo ("D3") o ID */
    if (n === q || corto === q || c.id === q) out.push({ tipo: 'cont', pi, ri, k, score: 1 });
    else if (!exact && !il && q.length >= 2 && (n.includes(q) || (q.length >= 4 && c.id.includes(q)))) out.push({ tipo: 'cont', pi, ri, k, score: 3 });
    /* sacas: n.º o ID (con "DC" delante solo busca DC) */
    c.sac.forEach((x, j) => {
      if (dc && x.t !== 'DC') return;
      if (x.n === qn || x.id === qn) out.push({ tipo: 'saca', pi, ri, k, j, score: 1 });
      else if (!exact && !il && /^\d{3,}$/.test(qn) && (x.n.includes(qn) || x.id.includes(qn))) out.push({ tipo: 'saca', pi, ri, k, j, score: 4 });
    });
  })));

  out.sort((a, b) => a.score - b.score);
  return out;
}
export const MAX_RESULTADOS = MAX;

/* una NEX que no está en el plan: ¿qué ID tendría según su serie? */
export function nexFueraDePlan(raw) {
  const n = +norm(raw);
  if (!Number.isInteger(n) || !esNex(n)) return null;
  const rf = state.scat[serieNex(n)];
  return { n, dia: diaNex(n), id: rf ? skId(rf, n) : null };
}

/* ---------- catálogos: lo que existe aunque no esté en la programación de hoy ---------- */

/* devuelve [{ tipo:'contCat', o, n } | { tipo:'nexCat', n, id, dia, porId } | { tipo:'dcCat', d }],
   sin repetir lo que ya aparece en la programación */
export function buscarEnCatalogos(raw) {
  const q = norm(raw), dc = /^DC(\d+)$/.exec(q), qn = dc ? dc[1] : q, out = [];
  const enPlan = new Set();
  state.plan.forEach(p => p.rutas.forEach(r => r.cont.forEach(c => {
    enPlan.add('c:' + c.n.toUpperCase());
    c.sac.forEach(x => enPlan.add((x.t === 'DC' ? 'd:' : 'x:') + x.n));
  })));
  const add = (key, o) => { if (!enPlan.has(key)) { enPlan.add(key); out.push(o); } };

  const nm = /^([A-Z]+)(\d+)(?:_[A-Z0-9]+)?$/.exec(q);
  if (nm && state.cat[nm[1]]) { const o = state.cat[nm[1]]; add('c:' + contName(o, +nm[2]), { tipo: 'contCat', o, n: +nm[2] }); }
  if (/^\d+$/.test(qn)) {
    const n = +qn;
    if (!dc) {
      const f = findById(n); if (f) add('c:' + contName(f.o, f.n), { tipo: 'contCat', o: f.o, n: f.n });
      if (esNex(n)) { const rf = state.scat[serieNex(n)]; add('x:' + n, { tipo: 'nexCat', n, id: rf ? skId(rf, n) : null, dia: diaNex(n) }); }
      /* buscar como ID de una NEX solo si no es claramente un n.º de saca (con punto o ya asignado hoy) */
      if (!/\./.test(raw) && !enPlan.has('x:' + n)) for (const o of Object.values(state.scat)) {
        const k = (n - o.refId) / num('sStep', 7), m = o.refNum + k;
        if (Number.isInteger(k) && serieNex(m) === o.serie) add('x:' + m, { tipo: 'nexCat', n: m, id: n, dia: diaNex(m), porId: true });
      }
    }
    Object.values(state.dcs).forEach(d => { if (String(d.num) === qn || String(d.id) === qn) add('d:' + d.num, { tipo: 'dcCat', d }); });
  }
  return out;
}

/* contexto de una isla del catálogo en la programación de hoy */
export function islaHoy(L) {
  const pi = state.plan.findIndex(p => p.L === L);
  if (pi < 0) return null;
  const p = state.plan[pi], conts = p.rutas.flatMap(r => r.cont);
  return { pi, rutas: p.rutas.length, desde: conts[0] && conts[0].n, hasta: conts.length && conts[conts.length - 1].n };
}
