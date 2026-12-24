/* Tarjetas de resultado de búsqueda, compartidas por el buscador de arriba y el filtro de rutas.
   Acciones (data-*): sok = marcar ruta, scr = copiar ruta, sqz = QR del plan, cqz = QR del catálogo,
   goto = ir al contenedor, goisla = ir a la isla, scl = copiar lista de la isla */
import { esc, nf, plural } from '../core/dom.js';
import { state } from '../models/state.js';
import { sacaCol, sacaTag, diaNex } from '../models/sacas.model.js';
import { contId, contName, puedeQR } from '../models/islas.model.js';
import { islaHoy } from '../models/buscador.model.js';
import { hasMark } from '../models/marks.model.js';
import { cellBtn, islaTbl, progPill } from './components.js';

const estado = ok => `<span class="okp${ok ? '' : ' pe'}">${ok ? '✓ Asignada' : 'Pendiente'}</span>`;
const fuera = '<span class="okp out">No está hoy</span>';
const sacaTxt = x => x.t === 'NEX' ? nf.format(+x.n) : x.n;
const copiado = id => id && hasMark('i:' + id) ? ' <span class="srk">✓ copiado</span>' : '';

/* detalle de una saca: tipo, día, ID y avisos */
function detalleSaca(x) {
  const d = [];
  if (x.t === 'NEX') d.push('NEX de ' + esc(diaNex(x.n)));
  else d.push(x.fix ? 'DC elegido a mano' : 'DC asignado automáticamente');
  if (x.est) d.push('<span class="srw">ID estimado: falta registrar la serie en Sacas</span>');
  else if (!x.id) d.push('<span class="srw">DC no registrado: sin ID</span>');
  return d.join(' · ');
}

/* contenedor o saca de la programación de hoy. ir=false oculta "Ir a la ruta" (ya estás ahí) */
export function tarjeta(m, { ir = true } = {}) {
  const p = state.plan[m.pi], r = p.rutas[m.ri], c = r.cont[m.k], esMadre = m.k === r.cont.length - 1;
  const sacas = c.sac.length
    ? c.sac.map((x, j) => `<span class="ss${m.tipo === 'saca' && j === m.j ? ' on' : ''}"><i style="background:${sacaCol(x)}">${sacaTag(x)}</i>${cellBtn('n', sacaTxt(x), x.n)}${x.id ? cellBtn('id', x.id) : ''}</span>`).join('')
    : '<span class="esac">sin sacas</span>';
  let titulo, sub;
  if (m.tipo === 'saca') {
    const x = c.sac[m.j];
    titulo = `<b>${sacaTag(x)} ${esc(sacaTxt(x))}</b>${x.id ? ' · ID ' + cellBtn('id', x.id) + copiado(x.id) : ''}`;
    sub = `${detalleSaca(x)}<br>Va en <b>${esc(c.n)}</b>${c.id ? ' (ID ' + esc(c.id) + ')' : ''} · saca ${m.j + 1} de ${c.sac.length}`;
  } else {
    titulo = `<b>${esc(c.n)}</b>${c.id ? ' · ID ' + cellBtn('id', c.id) + copiado(c.id) : ' <span class="dc">sin ID</span>'}${esMadre ? ' <span class="md">MADRE</span>' : ''}`;
    sub = `Contenedor ${m.k + 1} de ${r.cont.length} de la ruta · ${c.sac.length} saca${plural(c.sac.length)}${c.id ? '' : ' · <span class="srw">isla sin IDs en el catálogo</span>'}`;
  }
  const qz = m.tipo === 'saca' ? `${m.pi}.${m.ri}.${m.k}.${m.j}` : `${m.pi}.${m.ri}.${m.k}`;
  const tieneQR = m.tipo === 'saca' ? !!c.sac[m.j].id && !c.sac[m.j].est : c.qr;
  return `<div class="hit sr${r.ok ? ' ok' : ''}">
    <div class="srh">${titulo}${estado(r.ok)}<small>${sub}</small></div>
    <div class="srm">Isla <b>${esc(p.L)}</b> · Ruta <b>${m.ri + 1}</b> (${esc(r.rango.replace(' a ', ' → '))}) · madre <b>${esc(r.madre)}</b><span class="srp">${progPill(r)}</span></div>
    <div class="srs">${sacas}</div>
    <div class="bt">${ir ? `<button class="pri" data-goto="${m.pi}.${m.ri}.${m.k}">Ir a la ruta</button>` : ''}<button data-sok="${m.pi}.${m.ri}">${r.ok ? 'Desmarcar ruta' : 'Marcar ruta asignada'}</button><button data-scr="${m.pi}.${m.ri}">Copiar ruta</button>${tieneQR ? `<button data-sqz="${qz}">Ver QR</button>` : ''}</div>
  </div>`;
}

/* isla completa de la programación de hoy */
export function tarjetaIsla(m, { ir = true } = {}) {
  const p = state.plan[m.pi], ok = p.rutas.filter(r => r.ok).length, o = state.cat[p.L];
  return `<div class="hit sr${p.rutas.length && ok === p.rutas.length ? ' ok' : ''}">
    <div class="srh"><b>Isla ${esc(p.L)}</b><span class="okp${ok === p.rutas.length && ok ? '' : ' pe'}">${ok}/${p.rutas.length} asignadas</span><small>${p.rutas.length} ruta${plural(p.rutas.length)} · ${p.nC} contenedor${plural(p.nC, 'es')} · ${p.nN} NEX${p.nD ? ' + ' + p.nD + ' DC' : ''}${o ? ` · catálogo: ${esc(p.L)}1 = ${o.base}, salto ${o.step}` : ' · <span class="srw">sin IDs en el catálogo</span>'}</small></div>
    ${p.rutas.map((r, ri) => `<div class="srr"><span>Ruta <b>${ri + 1}</b> · ${esc(r.rango.replace(' a ', ' → '))} · madre ${esc(r.madre)} · ${r.nN + r.nD} saca${plural(r.nN + r.nD)}</span>${estado(r.ok)}${ir ? `<button data-goto="${m.pi}.${ri}.0">Ir</button>` : ''}</div>`).join('')}
  </div>`;
}

/* algo que existe en los catálogos pero no en la programación de hoy */
export function tarjetaCatalogo(c) {
  if (c.tipo === 'contCat') {
    const { o, n } = c, nm = contName(o, n), id = contId(o, n), qr = puedeQR(o, n), hoy = islaHoy(o.L);
    const neg = o.base <= 0 ? `<div class="srw">⚠ La referencia de la isla ${esc(o.L)} da IDs negativos o en cero (${esc(o.L)}1 = ${o.base}). Revisa su registro en Islas: probablemente el ID o el n.º del contenedor se escribió mal.</div>` : '';
    return `<div class="hit sr">
      <div class="srh"><b>${esc(nm)}</b> · ID ${qr ? cellBtn('id', String(id)) + copiado(String(id)) : `${id} <span class="srw">calculado, sin verificar</span>`}${fuera}<small>Del catálogo de islas · ${esc(o.L)}1 = ${o.base} · salto ${o.step}${o.fac ? ' · ' + esc(o.fac) : ''} · referencia ${esc(o.ref)} = ${o.refId}</small></div>
      <div class="srm">${hoy ? `Hoy la isla <b>${esc(o.L)}</b> usa <b>${esc(hoy.desde || '—')} → ${esc(hoy.hasta || '—')}</b> en ${hoy.rutas} ruta${plural(hoy.rutas)}: ${esc(nm)} no entra en ninguna.` : `La isla <b>${esc(o.L)}</b> no está en la programación de hoy.`}</div>${neg}
      <details class="srd"><summary>Ver contenedores de la isla ${esc(o.L)}</summary>${islaTbl(o, n)}</details>
      <div class="bt">${qr ? `<button data-cqz="cont:${esc(o.L)}:${n}">Ver QR</button>` : ''}<button data-scl="${esc(o.L)}">Copiar lista de la isla</button>${hoy ? `<button data-goisla="${hoy.pi}">Ir a la isla ${esc(o.L)}</button>` : ''}</div>
    </div>`;
  }
  if (c.tipo === 'nexCat') {
    const sub = c.id != null
      ? `Serie NEX de ${esc(c.dia)} registrada${c.porId ? ' · encontrada por su ID' : ''}`
      : `<span class="srw">La serie NEX de ${esc(c.dia)} no está registrada en Sacas: no se conoce su ID.</span>`;
    return `<div class="hit sr">
      <div class="srh"><b>NEX ${esc(nf.format(c.n))}</b>${c.id != null ? ' · ID ' + cellBtn('id', String(c.id)) + copiado(String(c.id)) : ''}${fuera}<small>${sub}</small></div>
      <div class="srm">No está asignada en la programación de hoy.</div>
      ${c.id != null ? `<div class="bt"><button data-cqz="nex:${c.n}">Ver QR</button></div>` : ''}
    </div>`;
  }
  const d = c.d;
  return `<div class="hit sr">
    <div class="srh"><b>DC ${esc(d.num)}</b> · ID ${cellBtn('id', String(d.id))}${copiado(String(d.id))}<span class="okp out">Libre</span><small>DC registrado en Sacas, sin usar en la programación de hoy</small></div>
    <div class="bt"><button data-cqz="dc:${esc(d.num)}">Ver QR</button></div>
  </div>`;
}

/* bloque completo: coincidencias del plan + catálogos */
export function bloque(plan, cat = [], { ir = true, max = 8 } = {}) {
  const vis = plan.slice(0, max);
  let h = '';
  if (plan.length > 1) h += `<p class="srn">${plan.length} coincidencia${plural(plan.length)} en la programación de hoy</p>`;
  h += vis.map(m => m.tipo === 'isla' ? tarjetaIsla(m, { ir }) : tarjeta(m, { ir })).join('');
  if (plan.length > vis.length) h += `<p class="next">…y ${plan.length - vis.length} más. Escribe más para afinar.</p>`;
  if (cat.length) h += `<p class="srn">${plan.length ? 'También en los catálogos' : 'No está en la programación de hoy. En los catálogos'}:</p>` + cat.slice(0, 4).map(tarjetaCatalogo).join('');
  return h;
}
