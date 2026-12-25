/* Programación del día: islas → rutas → contenedores → sacas.
   Aquí vive el cálculo de la planilla (computePlan) y todas las acciones de edición. */
import { state, persist } from './state.js';
import { setDia } from './config.model.js';
import { isD, serieNex, skId, diaNex } from './sacas.model.js';
import { normL, contId, puedeQR, verificado } from './islas.model.js';
import { R, MAX_SACAS } from '../config/constants.js';
import { diaSemana } from '../core/fechas.js';
import { emit } from '../core/bus.js';
import * as remote from '../services/remote.js';

/* ---------- estructura de una ruta ---------- */

/* cada contenedor guarda sus sacas ('N', 'D' o 'D:515'); cambiar la cantidad de contenedores
   no borra lo ya asignado. Con "madre aparte" (mv) se agrega un contenedor extra al final. */
export function slots(r) {
  if (!Array.isArray(r.body)) {
    const old = Array.isArray(r.slots) ? r.slots : [];
    r.body = r.mv && old.length ? old.slice(0, -1) : old.slice();
    r.mad = r.mv && old.length ? old[old.length - 1] : [];
  }
  if (!Array.isArray(r.mad)) r.mad = [];
  const c = Math.max(0, +r.c || 0);
  while (r.body.length < c) r.body.push([]);
  r.body.length = c;
  r.slots = r.mv ? [...r.body, r.mad] : r.body.slice();
  return r.slots;
}
export function recount(r) {
  const f = r.slots.flat();
  r.s = f.filter(x => !isD(x)).length;
  r.d = f.filter(isD).length;
}

/* reparto automático parejo (1 a 3 sacas por contenedor; DC desde el final). Sin uso en la UI aún. */
export function auto(c, n, d) {
  c = Math.max(0, c | 0); n = Math.max(0, n | 0); d = Math.max(0, d | 0); if (!c) return [];
  const t = n + d, base = Math.floor(t / c), r = t % c;
  const sl = Array.from({ length: c }, (_, k) => Array(Math.min(MAX_SACAS, Math.max(1, base + (k < r ? 1 : 0)))).fill('N'));
  let left = d;
  for (let pass = 0; left && pass < MAX_SACAS; pass++)
    for (let k = c - 1; k >= 0 && left; k--) {
      const i = sl[k].lastIndexOf('N');
      if (i >= 0 && sl[k].filter(isD).length === pass) { sl[k][i] = 'D'; left--; }
    }
  return sl;
}

/* normaliza islas que vienen de la base, del historial o de un respaldo.
   base=true: se usa como plantilla (sin marcas de asignada y con DC sin elegir) */
export function normalizeIsl(raw, { base = false } = {}) {
  return JSON.parse(JSON.stringify(raw)).map(i => ({
    l: String(i.l),
    r: (i.r || []).map(r => {
      const o = {
        c: +r.c || 0, ini: r.ini ?? undefined, mv: !!r.mv, tn: r.tn ?? undefined, td: r.td ?? undefined,
        ok: base ? false : !!r.ok,
        slots: (Array.isArray(r.slots) ? r.slots : []).map(t => Array.isArray(t) ? (base ? t.map(x => isD(x) ? 'D' : 'N') : t) : []),
      };
      slots(o); recount(o); return o;
    }),
  }));
}

/* ---------- cálculo de la planilla ---------- */

export function computePlan() {
  const v = state.cfg, cat = state.cat, dcs = state.dcs, scat = state.scat;
  let sn = (+v.dia || 1) * 10000, sid = +v.sId, dn = +v.dNum, did = +v.dId;
  v.sNum = String(sn);
  /* DC: los elegidos a mano se respetan; los automáticos toman el siguiente DC registrado libre */
  const picked = new Set();
  state.isl.forEach(i => i.r.forEach(r => (r.slots || []).flat().forEach(x => { if (/^D:/.test(x)) picked.add(x.slice(2)); })));
  const libres = Object.keys(dcs).filter(n => !picked.has(n)).sort((a, b) => a - b);
  const avisos = { sinId: [], pend: [], solape: [], estimados: [], sinVer: [] };

  const plan = state.isl.map(i => {
    const L = normL(i.l) || '?', ct = cat[L];
    let cn = 1;
    if (!ct && i.r.some(r => +r.c)) avisos.sinId.push(L);
    const rutas = i.r.map((r, ri) => {
      if (r.ini > 0) {
        if (+r.ini < cn && ri > 0) avisos.solape.push(`${L} R${ri + 1} (empieza en ${L}${+r.ini}, pero la ruta anterior llega a ${L}${cn - 1})`);
        cn = +r.ini;
      }
      const sl = slots(r), f = sl.flat(), nN = f.filter(x => !isD(x)).length, nD = f.length - nN;
      recount(r);
      if ((r.tn != null && nN !== +r.tn) || (r.td != null && nD !== +r.td)) avisos.pend.push(`${L} R${ri + 1}`);
      const cont = sl.map(ts => {
        const k = cn++;
        const c = { n: `${L}${k}_${v.cic}`, id: ct ? String(contId(ct, k)) : '', qr: !!ct && puedeQR(ct, k), ver: !!ct && verificado(ct, k), sac: [] };
        if (ct && !c.qr) avisos.sinVer.push(L + k);
        ts.forEach(t => {
          if (isD(t)) {
            const n = t.length > 2 ? t.slice(2) : libres.shift();
            if (n && dcs[n]) c.sac.push({ t: 'DC', n, id: String(dcs[n].id), fix: t.length > 2 });
            else if (n) c.sac.push({ t: 'DC', n, id: '', fix: true });
            else { c.sac.push({ t: 'DC', n: String(dn), id: String(did), est: true }); dn += +v.dNStep; did += +v.dStep; }
          } else {
            const rf = scat[serieNex(sn)];
            c.sac.push({ t: 'NEX', n: String(sn), id: String(rf ? skId(rf, sn) : sid) });
            sid += (+v.sNStep) * (+v.sStep); sn += +v.sNStep;
          }
        });
        return c;
      });
      const last = cont[cont.length - 1];
      return {
        cont, nN, nD, tn: r.tn, td: r.td, ok: !!r.ok,
        madre: last ? last.n : '',
        mvac: !!last && !last.sac.length,
        rango: cont.length ? `${L}${cn - cont.length} a ${L}${cn - 1}` : '—',
      };
    });
    return {
      L, rutas,
      nN: rutas.reduce((a, r) => a + r.nN, 0),
      nD: rutas.reduce((a, r) => a + r.nD, 0),
      nC: rutas.reduce((a, r) => a + r.cont.length, 0),
    };
  });

  const est = new Set();
  plan.forEach(p => p.rutas.forEach(r => r.cont.forEach(c => c.sac.forEach(x => {
    if (x.t === 'NEX' && !scat[serieNex(+x.n)]) est.add('NEX ' + diaNex(x.n));
    if (x.t === 'DC' && x.est) est.add('DC (no quedan DC registrados libres)');
  }))));
  avisos.estimados = [...est];

  return { plan, avisos, next: { sn, sid, dn, did }, resumen: resumen(plan) };
}

/* totales del día contra lo indicado por el usuario */
function resumen(plan) {
  const rs = state.isl.flatMap(i => i.r), all = plan.flatMap(p => p.rutas);
  return {
    cont: plan.reduce((a, p) => a + p.nC, 0),
    rutas: all.length,
    rutasOk: all.filter(r => r.ok).length,
    nex: { a: plan.reduce((a, p) => a + p.nN, 0), g: rs.reduce((a, r) => a + (+r.tn || 0), 0), has: rs.some(r => r.tn != null) },
    dc: { a: plan.reduce((a, p) => a + p.nD, 0), g: rs.reduce((a, r) => a + (+r.td || 0), 0), has: rs.some(r => r.td != null) },
  };
}

/* ---------- guardado (local inmediato + remoto con debounce, una programación por ciclo) ---------- */

let lastSync = null, asT, asQ = Promise.resolve(), lastLocalEdit = 0;
export const progDoc = () => 'actual/' + String(state.cfg.cic || 'AM1').replace(/[^A-Za-z0-9_-]/g, '');
const progSig = () => JSON.stringify({
  isl: state.isl.map(i => ({ l: i.l, r: i.r.map(r => ({ c: +r.c || 0, ini: r.ini ?? null, mv: !!r.mv, tn: r.tn ?? null, td: r.td ?? null, ok: !!r.ok, slots: r.slots || [] })) })),
  dia: state.cfg.dia,
});

export function store() { persist.prog(); autoSave(); }

export function autoSave() {
  const sg = progSig(); if (sg === lastSync) return;
  lastLocalEdit = Date.now(); emit('saveState', 'pend');
  clearTimeout(asT);
  asT = setTimeout(() => {
    const sg2 = progSig();
    if (sg2 === lastSync) { emit('saveState', 'ok'); return; }
    if (!remote.online()) { lastSync = sg2; emit('saveState', 'local'); return; }
    const data = { ...JSON.parse(sg2), ts: Date.now() };
    asQ = asQ.then(() => remote.set(progDoc(), data))
      .then(() => { lastSync = sg2; emit('saveState', 'ok'); })
      .catch(e => { emit('saveState', 'err'); console.warn(e); });
  }, 900);
}

/* aplica la programación que llegó de la base; no pisa lo que se está editando */
export function applyRemote(d) {
  const sg = JSON.stringify({ isl: d.isl, dia: d.dia });
  if (sg === lastSync) return false;
  if (Date.now() - lastLocalEdit < 3000 && lastSync !== null) return false;
  lastSync = sg;
  state.isl = normalizeIsl(d.isl);
  if (d.dia && state.cfg.dia !== String(d.dia)) state.cfg.dia = String(d.dia);
  persist.prog();
  emit('changed', 'isl');
  return true;
}

/* ---------- acciones de edición ---------- */

const ruta = (pi, ri) => state.isl[pi].r[ri];
const changed = () => { store(); emit('changed', 'isl'); };

export function addIsla(L) { state.isl.push({ l: L, r: [R(1, 0, 0)] }); changed(); return state.isl.length - 1; }
/* las acciones que borran algo devuelven una función que lo repone (true si se pudo) sin tocar lo demás.
   La isla se busca de nuevo al deshacer: entretanto pudo moverse o llegar una versión nueva de la base */
const clon = x => JSON.parse(JSON.stringify(x));
const buscarIsla = (pi, l) => state.isl[pi] && state.isl[pi].l === l ? state.isl[pi] : state.isl.find(i => i.l === l);
export function removeIsla(pi) {
  const [i] = state.isl.splice(pi, 1); changed();
  return () => {
    if (state.isl.some(x => normL(x.l) === normL(i.l))) return false;
    state.isl.splice(Math.min(pi, state.isl.length), 0, i); changed(); return true;
  };
}
export function renameIsla(pi, l) { state.isl[pi].l = normL(l) || state.isl[pi].l; changed(); }
export function addRuta(pi) { state.isl[pi].r.push(R(1, 0, 0)); changed(); }
export function removeRuta(pi, ri) {
  const l = state.isl[pi].l, [r] = state.isl[pi].r.splice(ri, 1); changed();
  return () => {
    const i = buscarIsla(pi, l); if (!i) return false;
    i.r.splice(Math.min(ri, i.r.length), 0, r); changed(); return true;
  };
}
/* si el contenedor que se quita tenía sacas, devuelve cómo reponerlo; si no, null */
export function stepCont(pi, ri, d) {
  const l = state.isl[pi].l, r = ruta(pi, ri), c = +r.c || 0; slots(r);
  const sac = d < 0 && c ? [...r.body[c - 1]] : [];
  r.c = Math.max(0, c + d); changed();
  if (!sac.length) return null;
  return () => {
    const i = buscarIsla(pi, l), x = i && i.r[ri]; if (!x || +x.c !== c - 1) return false;
    x.c = c; slots(x); x.body[c - 1] = sac; slots(x); recount(x); changed(); return true;
  };
}
export function toggleMadre(pi, ri) { const r = ruta(pi, ri); r.mv = !r.mv; changed(); }
export function toggleOk(pi, ri) { const r = ruta(pi, ri); r.ok = !r.ok; changed(); return r.ok; }
/* marca la ruta como asignada (sin alternar) y devuelve cómo deshacerlo */
export function marcarOk(pi, ri) {
  const l = state.isl[pi].l; ruta(pi, ri).ok = true; changed();
  return () => {
    const i = buscarIsla(pi, l), r = i && i.r[ri]; if (!r || !r.ok) return false;
    r.ok = false; changed(); return true;
  };
}
export const quedanPendientes = () => state.isl.some(i => i.r.some(r => !r.ok));
/* primera ruta sin asignar después de (pi, ri); al llegar al final vuelve al principio. null si no queda ninguna */
export function pendienteTras(pi, ri) {
  const xs = state.isl.flatMap((i, a) => i.r.map((r, b) => ({ pi: a, ri: b, ok: r.ok }))).filter(x => !x.ok);
  return xs.find(x => x.pi > pi || (x.pi === pi && x.ri > ri)) || xs[0] || null;
}

/* qué no cuadra en una ruta del plan: 'Falta 1 NEX y sobran 2 DC', 'Sin sacas' o '' si está bien */
export function descuadre(r) {
  if (!(r.nN + r.nD)) return 'Sin sacas';
  const una = (a, t, l) => {
    if (t == null || t === '' || a === +t) return '';
    const n = Math.abs(a - t), v = a < +t ? 'falta' : 'sobra';
    return `${v}${n === 1 ? '' : 'n'} ${n} ${l}`;
  };
  const s = [una(r.nN, r.tn, 'NEX'), una(r.nD, r.td, 'DC')].filter(Boolean).join(' y ');
  return s && s[0].toUpperCase() + s.slice(1);
}
export const isOk = (pi, ri) => !!(state.isl[pi] && state.isl[pi].r[ri] && state.isl[pi].r[ri].ok);

/* campos numéricos del encabezado de ruta: ini (desde), tn (NEX), td (DC). Devuelve aviso si se corrigió. */
export function setRutaField(pi, ri, f, raw) {
  const r = ruta(pi, ri); let warn = '';
  if (raw === '') r[f] = undefined;
  else {
    let n = Math.floor(Math.abs(+raw)); if (!isFinite(n)) n = 0; if (n > 99) n = 99; if (f === 'ini' && n < 1) n = 1;
    if (String(n) !== raw) warn = f === 'ini' ? 'El contenedor de inicio va de 1 a 99' : 'Solo números enteros de 0 a 99';
    r[f] = n;
  }
  changed();
  return warn;
}

export function addSaca(pi, ri, k, tipo) { const r = ruta(pi, ri), t = slots(r)[k]; if (t.length < MAX_SACAS) t.push(tipo); recount(r); changed(); }
export function removeSaca(pi, ri, k, j) {
  const l = state.isl[pi].l, r = ruta(pi, ri), [t] = slots(r)[k].splice(j, 1); recount(r); changed();
  return () => {
    const i = buscarIsla(pi, l), x = i && i.r[ri], s = x && slots(x)[k];
    if (!s || s.length >= MAX_SACAS) return false;
    s.splice(Math.min(j, s.length), 0, t); recount(x); changed(); return true;
  };
}
export function toggleTipo(pi, ri, k, j) { const r = ruta(pi, ri), t = slots(r)[k]; t[j] = isD(t[j]) ? 'N' : 'D'; recount(r); changed(); }
export function setDc(pi, ri, k, j, n) { const r = ruta(pi, ri); slots(r)[k][j] = 'D:' + n; changed(); }

export function vaciarSacas() {
  const antes = state.isl.map(i => ({ l: i.l, r: i.r.map(r => clon(slots(r))) }));
  state.isl.forEach(i => i.r.forEach(r => { slots(r).forEach(t => t.length = 0); recount(r); }));
  changed();
  /* solo se repone lo que sigue vacío: lo agregado después de vaciar no se pisa */
  return () => {
    let n = 0;
    antes.forEach((a, pi) => {
      const i = buscarIsla(pi, a.l); if (!i) return;
      a.r.forEach((sl, ri) => {
        const r = i.r[ri]; if (!r) return;
        slots(r).forEach((t, k) => { if (!t.length && sl[k] && sl[k].length) { t.push(...sl[k]); n++; } });
        recount(r);
      });
    });
    if (n) changed();
    return n > 0;
  };
}

/* islas leídas de un archivo. todo=true reemplaza la programación; si no, solo agrega las que no están */
export function importarIslas(islas, todo) {
  const antes = clon(snapshotIsl()), hay = new Set(state.isl.map(i => normL(i.l)));
  const nuevas = normalizeIsl(todo ? islas : islas.filter(i => !hay.has(i.l)));
  state.isl = todo ? nuevas : [...state.isl, ...nuevas];
  const firma = JSON.stringify(snapshotIsl());
  changed();
  return {
    n: nuevas.length,
    deshacer: () => {
      if (JSON.stringify(snapshotIsl()) !== firma) return false;
      state.isl = normalizeIsl(antes); changed(); return true;
    },
  };
}

/* abre una programación del historial (o la usa como base para hoy) */
export function loadProg(h, base) {
  state.isl = normalizeIsl(h.isl, { base });
  if (base) setDia(diaSemana());
  else if (h.dia) { state.cfg.dia = String(h.dia); state.cfg.sNum = String(h.sNum || h.dia * 10000); emit('changed', 'cfg'); }
  changed();
}

/* copia serializable de la programación (respaldo / historial) */
export const snapshotIsl = () => state.isl.map(i => ({
  l: i.l, r: i.r.map(r => ({ c: +r.c || 0, ini: r.ini ?? null, mv: !!r.mv, tn: r.tn ?? null, td: r.td ?? null, ok: !!r.ok, slots: slots(r) })),
}));
