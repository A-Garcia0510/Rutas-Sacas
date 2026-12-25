/* Vista "Programación": índice de islas, tarjetas de rutas editables, barra de avance y avisos */
import { $, $$, esc, nf, plural, altoCabecera } from '../core/dom.js';
import { state } from '../models/state.js';
import { sacaCol, sacaTag, serieNex, dcKeys } from '../models/sacas.model.js';
import * as lecturas from '../models/lecturas.model.js';
import { cellBtn, qrBtn, progPill, masMenu } from './components.js';
import { buscarEnPlan, buscarEnCatalogos } from '../models/buscador.model.js';
import { tarjeta, tarjetaIsla, bloque } from './resultados.view.js';

/* estado propio de la vista (no se guarda) */
export const vista = { flt: 'all', fq: '', openR: new Set(), edit: new Map(), cur: -1, ms: [], cat: [], ult: [-1, -1] };   // ult: última ruta visitada con «Siguiente pendiente»
export const rKey = (L, ri) => L + '#' + ri;
/* móvil: los controles de una ruta se ven solo al tocar «Editar» (en PC están siempre, ver programar.css).
   Una ruta sin sacas parte en edición: es lo que toca hacer con ella */
export const editando = (k, r) => vista.edit.get(k) ?? r.nN + r.nD === 0;

/* índice lateral: resumen y avance por isla */
export function renderIslasIndex() {
  const { plan, isl, cat } = state;
  $('.hub').classList.toggle('vacio', !isl.length);
  if (!plan.length && isl.length) return;
  $('#isl').innerHTML = isl.map((i, k) => {
    const p = plan[k]; if (!p) return '';
    const L = p.L, rs = i.r, ok = p.rutas.length > 0 && p.rutas.every(r => r.ok);
    const gT = rs.reduce((a, r) => a + (r.tn != null ? +r.tn : 0) + (r.td != null ? +r.td : 0), 0), hasT = rs.some(r => r.tn != null || r.td != null), a = p.nN + p.nD;
    const nOk = p.rutas.filter(r => r.ok).length;
    const w = ok ? 100 : hasT && gT ? Math.min(100, Math.round(a / gT * 100)) : p.rutas.length ? Math.round(nOk / p.rutas.length * 100) : 0;
    const em = ok ? '✓' : hasT ? `${a}/${gT}` : `${a}`;
    return `<button class="ii${ok ? ' ok' : ''}" data-go="${k}" title="Ir a la isla ${esc(L)}"><span class="L${cat[L] ? '' : ' no'}">${esc(L)}</span><span><b>Isla ${esc(L)}</b><small>${p.rutas.length} ruta${plural(p.rutas.length)} · ${p.nC} cont.${cat[L] ? '' : ' · sin IDs'}</small><span class="mini"><i style="width:${w}%"></i></span></span><em>${em}</em></button>`;
  }).join('') || '<p class="next">Agrega la primera isla abajo.</p>';
}

/* selector de DC de una saca: solo DC registrados libres (o el propio) */
function dcSel(pi, ri, k, j, s) {
  if (s.est) return `<span title="No quedan DC registrados libres: número estimado">${cellBtn('n', 'DC ' + s.n + ' ?', s.n)}</span>`;
  const used = new Set();
  state.plan.forEach(p => p.rutas.forEach(r => r.cont.forEach(c => c.sac.forEach(x => { if (x.t === 'DC' && x !== s) used.add(x.n); }))));
  const opts = dcKeys().filter(n => !used.has(n) || n === s.n);
  return `<select class="dcs" data-dpi="${pi}" data-ri="${ri}" data-k="${k}" data-j="${j}" aria-label="Elegir DC">${opts.map(n => `<option value="${esc(n)}"${n === s.n ? ' selected' : ''}>DC ${esc(n)}</option>`).join('')}${!state.dcs[s.n] ? `<option selected>DC ${esc(s.n)} (no registrado)</option>` : ''}</select>`;
}

export const tieneQR = s => !!s.id && !s.est && (s.t === 'DC' ? !!state.dcs[s.n] : !!state.scat[serieNex(+s.n)]);

function chip(pi, ri, k, j, s, hit) {
  return `<span class="chip${hit ? ' fhit' : ''}${lecturas.leida(s) ? ' lei' : ''}"><button class="ty dy" style="--dc:${sacaCol(s)}" title="Clic para cambiar a ${s.t === 'DC' ? 'NEX' : 'DC'}" data-tp="${pi}" data-ri="${ri}" data-k="${k}" data-j="${j}">${sacaTag(s)}</button>`
    + (s.t === 'DC' ? dcSel(pi, ri, k, j, s) : cellBtn('n', nf.format(+s.n), s.n))
    + cellBtn('id', s.id)
    + qrBtn(`${pi}.${ri}.${k}.${j}`, tieneQR(s), (s.t === 'DC' ? 'DC ' : 'NEX ') + s.n)
    + `<button class="rm" data-rm="${pi}" data-ri="${ri}" data-k="${k}" data-j="${j}" aria-label="Quitar saca">✕</button></span>`;
}

function filaContenedor(pi, ri, r, c, k, H) {
  const hit = H && H.conts.has(`${pi}.${ri}.${k}`);
  const m = k === r.cont.length - 1;
  return `<tr id="c-${pi}-${ri}-${k}" class="${c.sac.length ? '' : 'empty'}${m ? ' mr' : ''}${hit ? ' fmatch' : ''}"><td class="cn"><span class="cnm">${cellBtn('n', c.n)}${qrBtn(`${pi}.${ri}.${k}`, c.qr, c.n)}${m ? '<span class="md">MADRE</span>' : ''}</span><div class="cid">${c.id ? cellBtn('id', c.id) : '<span class="dc">sin ID</span>'}</div></td>
    <td><div class="sacs">${c.sac.map((s, j) => chip(pi, ri, k, j, s, H && H.sacas.has(`${pi}.${ri}.${k}.${j}`))).join('')}
      ${c.sac.length < 3 ? ['N', 'D'].map(t => `<button class="ad${t === 'D' ? ' d' : ''}" data-add="${t}" data-pi="${pi}" data-ri="${ri}" data-k="${k}" aria-label="Agregar ${t === 'D' ? 'DC' : 'NEX'} a ${esc(c.n)}">+ ${t === 'D' ? 'DC' : 'NEX'}</button>`).join('') : ''}${c.sac.length ? '' : '<span class="esac">sin sacas</span>'}</div></td></tr>`;
}

function encabezadoRuta(pi, ri, r, ro, k, nRutas) {
  const ed = editando(k, r), lei = lecturas.deRuta(r);
  return `<div class="rh${r.ok ? ' okr' : ''}${ed ? ' edit' : ''}" data-pi="${pi}" data-ri="${ri}"><b>${r.ok ? '✓ ' : ''}Ruta ${ri + 1} · ${esc(r.rango.replace(' a ', ' → '))}</b><small>madre ${esc(r.madre)}${r.mvac ? ' (sin sacas)' : ''} · ${progPill(r)}${lei.n ? `<span class="pg${lei.n === lei.tot ? ' ok' : ''}" title="Sacas con su etiqueta ya escaneada hoy">leídas ${lei.n}/${lei.tot}</span>` : ''}</small>
    <div class="ctl">
      <label>Cont.<span class="stp"><button data-st="-1" aria-label="Menos contenedores">−</button><span>${+ro.c || 0}</span><button data-st="1" aria-label="Más contenedores">+</button></span></label>
      <label title="Primer contenedor de la ruta. Vacío = sigue después de la anterior">Desde<input type="number" min="1" max="99" data-f="ini" value="${ro.ini ?? ''}" placeholder="—"></label>
      <label>NEX<input type="number" min="0" max="99" data-f="tn" value="${ro.tn ?? ''}" placeholder="—"></label>
      <label>DC<input type="number" min="0" max="99" data-f="td" value="${ro.td ?? ''}" placeholder="—"></label>
      <button class="tg${ro.mv ? ' on' : ''}" data-mv="1" aria-pressed="${!!ro.mv}" title="Agrega un contenedor vacío al final como ruta madre">Madre aparte</button>
      <button class="edb" data-ed="${esc(k)}" aria-pressed="${ed}">${ed ? 'Listo' : 'Editar'}</button>
      <button class="okb${r.ok ? ' on' : ''}" data-ok="${pi}.${ri}" aria-pressed="${r.ok}">${r.ok ? '✓ Asignada' : 'Marcar asignada'}</button>
      <button data-cr="${pi}.${ri}">Copiar</button>${r.ok ? `<button data-close="${esc(k)}">Plegar</button>` : ''}${nRutas > 1 ? `<button class="rm" data-delr="${ri}" aria-label="Quitar ruta ${ri + 1}">✕</button>` : ''}
    </div></div>`;
}

/* tarjetas de isla con rutas editables, plegado, filtro y búsqueda */
export function renderRutas() {
  const { plan, isl, cat } = state, { flt, fq, openR } = vista;
  const q = fq.trim(), H = q ? coincidencias(q) : null;
  if (!q) { vista.ms = []; vista.cat = []; }
  const rutaHit = (pi, ri, r) => H.islas.has(pi) || r.cont.some((c, k) => H.conts.has(`${pi}.${ri}.${k}`));
  const html = plan.map((p, pi) => {
    const i = isl[pi];
    const rts = p.rutas.map((r, ri) => {
      if (flt === 'pend' && r.ok) return ''; if (flt === 'ok' && !r.ok) return '';
      if (q && !rutaHit(pi, ri, r)) return '';
      const ro = i.r[ri], k = rKey(p.L, ri), open = !r.ok || openR.has(k) || q;
      if (!open) {
        const n = r.nN + r.nD;
        return `<div class="fold"><b>✓ Ruta ${ri + 1} · ${esc(r.rango.replace(' a ', ' → '))}</b><small>madre ${esc(r.madre)} · ${n} saca${plural(n)}</small><button data-open="${esc(k)}">Ver</button><button data-ok="${pi}.${ri}">Desmarcar</button></div>`;
      }
      return encabezadoRuta(pi, ri, r, ro, k, i.r.length)
        + `<div class="rcont${editando(k, r) ? ' edit' : ''}" style="overflow-x:auto"><table class="ct"><tbody>${r.cont.map((c, k2) => filaContenedor(pi, ri, r, c, k2, H)).join('') || '<tr><td class="esac">Sin contenedores: usa + en Cont.</td></tr>'}</tbody></table></div>`;
    }).join('');
    if (!rts && (flt !== 'all' || q)) return '';
    const allOk = p.rutas.length && p.rutas.every(r => r.ok);
    return `<div class="ic" id="isla-${pi}"><div class="ih"${allOk ? ' style="background:light-dark(#eefaf1,#13261a);border-color:var(--ok)"' : ''}><input class="l" data-il="${pi}" maxlength="3" value="${esc(i.l)}" aria-label="Letra de la isla"><h3>Isla ${esc(p.L)}<small>${p.nC} contenedor${p.nC === 1 ? '' : 'es'} · ${p.nN} NEX${p.nD ? ` + ${p.nD} DC` : ''}</small></h3><span class="ids ${cat[p.L] ? 'si' : 'no'}">${cat[p.L] ? 'IDs ✓' : 'sin IDs'}</span><button data-addr="${pi}">+ Ruta</button>${masMenu(`<button class="x" data-del="${pi}" aria-label="Quitar isla ${esc(p.L)}">✕<span class="mtx"> Quitar isla</span></button>`, 'la isla ' + p.L)}</div>${rts || '<p class="next" style="padding:0 14px">Sin rutas.</p>'}</div>`;
  }).join('');
  $('#out').innerHTML = html || `<p class="next">${q ? 'Nada coincide con la búsqueda.' : flt === 'pend' ? '✓ No quedan rutas pendientes.' : flt === 'ok' ? 'Aún no hay rutas asignadas.' : 'Agrega una isla para empezar.'}</p>`;
  vista.cur = -1;
  contador();
}

/* contenedores, sacas e islas que coinciden con el filtro (misma lógica que el buscador de arriba) */
function coincidencias(q) {
  const H = { conts: new Set(), sacas: new Set(), islas: new Set() };
  vista.ms = buscarEnPlan(q);
  vista.cat = vista.ms.length ? [] : buscarEnCatalogos(q);
  vista.ms.forEach(m => {
    if (m.tipo === 'isla') return H.islas.add(m.pi);
    H.conts.add(`${m.pi}.${m.ri}.${m.k}`);
    if (m.tipo === 'saca') H.sacas.add(`${m.pi}.${m.ri}.${m.k}.${m.j}`);
  });
  return H;
}

/* elementos a recorrer con ▲▼: filas resaltadas, o tarjetas de isla si se buscó una isla */
const objetivos = () => { const f = $$('#out tr.fmatch'); return f.length ? f : (vista.fq.trim() ? $$('#out .ic') : []); };

function contador() {
  const n = objetivos().length, on = !!vista.fq.trim();
  $('#fqN').textContent = !on ? '' : !n ? 'sin resultados' : vista.cur < 0 ? `${n} resultado${plural(n)}` : `${vista.cur + 1} de ${n}`;
  $('#fqN').classList.toggle('none', on && !n);
  $('#fqP').hidden = $('#fqS').hidden = n < 2;
  infoFiltro();
}

/* ficha del resultado actual (o del primero) encima de la lista */
function infoFiltro() {
  const box = $('#fqInfo');
  if (!vista.fq.trim()) { box.innerHTML = ''; return; }
  const els = objetivos(), el = els[Math.max(0, vista.cur)];
  let m = null;
  if (el && el.tagName === 'TR') {
    const [pi, ri, k] = el.id.slice(2).split('-').map(Number), mismo = x => x.pi === pi && x.ri === ri && x.k === k;
    m = vista.ms.find(x => x.tipo === 'saca' && mismo(x)) || vista.ms.find(x => x.tipo === 'cont' && mismo(x));
  } else if (el) m = vista.ms.find(x => x.tipo === 'isla' && 'isla-' + x.pi === el.id);
  if (m) box.innerHTML = m.tipo === 'isla' ? tarjetaIsla(m) : tarjeta(m, { ir: false });
  else box.innerHTML = vista.cat.length ? bloque([], vista.cat) : '';
}

/* salta a la coincidencia siguiente (+1) o anterior (-1) */
export function irCoincidencia(d) {
  const els = objetivos(); if (!els.length) return contador();
  vista.cur = vista.cur < 0 ? (d > 0 ? 0 : els.length - 1) : (vista.cur + d + els.length) % els.length;
  els.forEach((e, i) => e.classList.toggle('cur', i === vista.cur));
  const el = els[vista.cur], y = el.getBoundingClientRect().top + scrollY - (altoCabecera() + 70);
  scrollTo({ top: y, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  contador();
}

/* barra de avance del día */
export function renderResumen(s) {
  $('#tC').textContent = s.cont;
  $('#tR').textContent = s.rutas;
  const put = (t, b, { a, g, has }) => {
    $(t).textContent = has ? `${a} / ${g}` : String(a);
    $(b).style.width = (has ? (g ? Math.min(100, a / g * 100) : a ? 100 : 0) : (a ? 100 : 0)) + '%';
    $(b).style.opacity = has ? 1 : .35;
    $(t).style.color = has && a > g ? 'var(--red)' : '';
  };
  put('#tS', '#bS', s.nex); put('#tD', '#bD', s.dc);
  $('#tOk').textContent = s.rutasOk + ' / ' + s.rutas;
  const pe = s.rutas - s.rutasOk;
  $('#sigP').hidden = !pe; $('#sigP').textContent = `Siguiente pendiente (${pe})`;
  $('#bOk').style.width = (s.rutas ? s.rutasOk / s.rutas * 100 : 0) + '%';
}

export function renderAvisos(W) {
  const w = [];
  if (W.solape.length) w.push(`Rutas que se cruzan: <b>${esc(W.solape.join('; '))}</b>`);
  if (W.pend.length) w.push(`Rutas que no cuadran con su total: <b>${esc(W.pend.join(', '))}</b>`);
  if (W.sinId.length) w.push(`Islas sin IDs (regístralas en Islas): <b>${esc(W.sinId.join(', '))}</b>`);
  if (W.sinVer.length) w.push(`Contenedores sin verificar (ID calculado, sin QR): <b>${esc(W.sinVer.join(', '))}</b>`);
  if (W.estimados.length) w.push(`IDs estimados, falta registrar en Sacas: <b>${esc(W.estimados.join(', '))}</b>`);
  $('#warn').innerHTML = w.length ? '<ul class="wl">' + w.map(x => '<li>' + x + '</li>').join('') + '</ul>' : '';
}

export function renderProximas(n) {
  $('#nx').innerHTML = `Próximas: NEX <b>${nf.format(n.sn)}</b> / ID <b>${n.sid}</b> · DC <b>${n.dn}</b> / ID <b>${n.did}</b>.`;
}

export function setFiltro(fl) {
  vista.flt = fl;
  $$('#flt [data-fl]').forEach(x => x.setAttribute('aria-pressed', x.dataset.fl === fl));
}
export function setDensidad(d) {
  document.body.classList.toggle('dense', d === 'k');
  $$('#dens [data-dn]').forEach(x => x.setAttribute('aria-pressed', x.dataset.dn === d));
}
