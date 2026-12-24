/* Vista ampliada (modal) de una etiqueta */
import { $, $$, reducedMotion } from '../core/dom.js';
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

/* flechas y posición cuando hay varios QR para recorrer (label: el que se está viendo) */
export function renderNav(i, n, label) {
  $('#zmNav').hidden = n < 2; $('#zm').classList.toggle('varios', n > 1);
  $('#zmN').textContent = n > 1 ? `${label} · ${i + 1} de ${n}` : '';
}
/* botones Anterior / Siguiente rango. r: { ant, sig } con el texto de cada destino ('' = no hay) o null */
export function renderRango(r) {
  $('#zmRng').hidden = !r; $('#zm').classList.toggle('rango', !!r); if (!r) return;
  $$('#zmRng [data-zr]').forEach(b => {
    const t = b.dataset.zr === '1' ? r.sig : r.ant;
    b.disabled = !t; b.querySelector('small').textContent = t || '—';
  });
}
/* la imagen acompaña al dedo; dx = 0 la devuelve a su sitio */
export function arrastrar(dx) { $('#zmI').style.transform = dx ? `translateX(${dx}px)` : ''; }
/* entrada del QR nuevo desde el lado hacia el que se avanza */
export function entrar(dir) {
  arrastrar(0);
  if (!reducedMotion()) $('#zmI').animate([{ transform: `translateX(${dir * 90}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 180, easing: 'ease-out' });
}

/* muestra una imagen cualquiera (p. ej. la planilla si la descarga falla) */
export function showImage(src, text) {
  $('#zmI').src = src; $('#zmT').textContent = text; $('#zmTools').hidden = true; renderNav(0, 0); renderRango(null); $('#zm').hidden = false;
}

export function open() { $('#zm').hidden = false; $('#zmX').focus(); }
export function close() { $('#zm').hidden = true; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
export const isOpen = () => !$('#zm').hidden;
