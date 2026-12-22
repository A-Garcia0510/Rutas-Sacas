/* Vista ampliada (modal) de una etiqueta */
import { $, $$ } from '../core/dom.js';
import { qPayload } from '../models/etiquetas.model.js';
import { qView, qFicha, qScanV, qSacaM, basePrecinto, baseColgante, movil } from './qr-canvas.js';

/* x: etiqueta; mode: 'scan' | 'ficha'; ok: si la ruta de la saca está asignada */
export function render(x, mode, ok) {
  const sac = x.kind !== 'cont' && x.ctx;
  /* en móvil la ficha es la tarjeta de saca para móvil (con los datos de la ruta), sin base decorativa */
  const ficha = () => movil() ? qSacaM(x) : (x.kind === 'dc' ? baseColgante : basePrecinto)(qFicha(x));
  const big = sac ? (mode === 'scan' ? qScanV(x) : ficha()) : qView(x);
  if (sac) {
    const zb = $('#zmOk');
    zb.textContent = ok ? '✓ Ruta ' + x.ctx.ruta + ' asignada · desmarcar' : 'Marcar ruta ' + x.ctx.ruta + ' como asignada';
    zb.classList.toggle('on', !!ok);
  }
  $('#zmI').src = big.toDataURL('image/png'); $('#zmI').alt = 'QR ' + x.label;
  $('#zmTools').hidden = !sac;
  $('#zmI').classList.toggle('plain', !!sac && mode === 'scan');
  $$('#zmTools [data-zmm]').forEach(b => b.setAttribute('aria-pressed', b.dataset.zmm === mode));
  $('#zmT').textContent = qPayload(x);
}

/* muestra una imagen cualquiera (p. ej. la planilla si la descarga falla) */
export function showImage(src, text) {
  $('#zmI').src = src; $('#zmT').textContent = text; $('#zmTools').hidden = true; $('#zm').hidden = false;
}

export function open() { $('#zm').hidden = false; $('#zmX').focus(); }
export function close() { $('#zm').hidden = true; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
export const isOpen = () => !$('#zm').hidden;
