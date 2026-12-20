/* Cabecera: estado de conexión, ciclo, navegación y barra de escaneo */
import { $, $$ } from '../core/dom.js';

export function setSync(text, cls) {
  const e = $('#sync'); e.className = 'sync ' + (cls || ''); e.lastElementChild.textContent = text;
}
export const setCiclo = cic => { $('#hCic').textContent = cic; };

const SAVE = { ok: ['ok', '✓ Guardado'], pend: ['dirty', 'Guardando…'], local: ['dirty', 'Solo en este PC'], err: ['dirty', 'Sin conexión'] };
export function setSaveState(k) {
  const e = $('#svSt'); if (!e || !SAVE[k]) return;
  e.className = 'st ' + SAVE[k][0]; e.textContent = SAVE[k][1];
}

export function showView(v, scanBar) {
  $('#sbar').hidden = !scanBar;
  $$('section[data-v]').forEach(s => s.classList.toggle('on', s.dataset.v === v));
  $$('#nav a').forEach(a => a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + v));
}
