/* Mensajes del lector de QR (resultado de registrar una etiqueta) */
import { esc, nf } from '../core/dom.js';
import { diaNex } from '../models/sacas.model.js';

export function regHtml(r) {
  const { q, nm } = r, fac = q.fac ? ' · ' + esc(q.fac) : '';
  if (r.st === 'same') return `<div class="hit ya"><b>✓ Ya lo tenía:</b> ${esc(nm)} = ID <b>${q.id}</b>, coincide con lo registrado. No se cambió nada.</div>`;
  if (r.st === 'conflict') {
    const why = [r.was ? `Ojo: ${esc(r.was)}` : '', r.ow ? `El ID ${q.id} ya corresponde a <b>${esc(r.ow)}</b>` : ''].filter(Boolean).join('. ');
    if (r.isla) {
      const LN = esc(q.L + q.n), dif = r.dif ? ` <small>(diferencia ${r.dif > 0 ? '+' : ''}${r.dif})</small>` : '';
      const b = (modo, txt, pri) => `<button${pri ? ' class="pri"' : ''} data-force="${esc(JSON.stringify({ ...q, modo }))}">${txt}</button>`;
      return `<div class="hit cf"><b>⚠ ${esc(nm)}</b> · ID <b>${q.id}</b>${dif} — ${why}.<br>¿Es correcto este QR? ¿Qué parte de la isla cambia?
        <div class="bt">${b('solo', `Solo ${LN} (excepción)`, true)}${b('tramo', `Desde ${LN} en adelante (tramo)`)}${b('isla', `Toda la isla ${esc(q.L)}`)}<button data-keep="1">No, mantener lo registrado</button></div>
        <small>Si no sabes, elige «Solo ${LN}» y usa <b>Verificar</b> en la isla para ubicar dónde empieza y termina el cambio.</small></div>`;
    }
    return `<div class="hit cf"><b>⚠ ${esc(nm)}</b> · ID <b>${q.id}</b> — ${why}.<br>¿Es correcto este QR?<div class="bt"><button class="pri" data-force="${esc(JSON.stringify(q))}">Sí, reemplazar</button><button data-keep="1">No, mantener lo registrado</button></div></div>`;
  }
  if (r.st === 'invalid') return `<div class="hit">Leí la saca <b>${esc(nf.format(q.num))}</b> (ID ${q.id}), pero una NEX va entre 10.000 y 69.999.</div>`;
  if (q.kind === 'cont' && r.modo === 'solo') return `<div class="hit ok2"><b>${esc(nm)}</b> · ID <b>${q.id}</b> → <b>guardado solo este contenedor</b> como excepción. El resto de la isla ${esc(q.L)} no cambió.</div>`;
  if (q.kind === 'cont' && r.modo === 'tramo') return `<div class="hit ok2"><b>${esc(nm)}</b> · ID <b>${q.id}</b> → <b>tramo guardado</b>: desde ${esc(q.L + q.n)} la serie sigue con este ID (+${r.o.step} por contenedor)${(r.o.tramos || []).some(t => t.n > q.n) ? ' hasta el siguiente tramo' : ''}. Lo anterior a ${esc(q.L + q.n)} no cambió.</div>`;
  if (q.kind === 'cont') return `<div class="hit ok2"><b>${esc(nm)}</b> · ID <b>${q.id}</b>${fac} → <b>isla ${esc(q.L)} ${r.modo === 'isla' ? 'recalculada entera' : r.force ? 'actualizada' : 'guardada'}</b> (${esc(q.L)}1 = ${r.o.base}).</div>`;
  if (q.kind === 'dc') return `<div class="hit ok2"><b>DC ${esc(q.num)}</b> · ID <b>${q.id}</b>${fac} — <b>guardado en Sacas</b>. Ya puedes elegirlo al cambiar una saca a DC.</div>`;
  return `<div class="hit ok2"><b>NEX ${esc(nf.format(q.num))}</b> · ID <b>${q.id}</b>${fac} — <b>serie de ${esc(diaNex(q.num))} guardada en Sacas</b>.<br>Siguientes: ${r.sig.map(s => `${esc(nf.format(s.n))} → ${s.id}`).join(' · ')}</div>`;
}
