/* Escanear con la cámara. Cada código entra por el mismo campo que usa el lector físico, así que
   registra, verifica y marca igual. La cámara queda abierta para seguir leyendo etiquetas. */
import { $ } from '../core/dom.js';
import { on } from '../core/bus.js';
import * as camara from '../services/camara.js';

/* campo que recibe el código → dónde aparece su resultado */
const SALIDA = { scIn: '#scOut', caScan: '#caMsg', skScan: '#skMsg' };
const abierta = () => !$('#cam').hidden;
const mensaje = t => { $('#camT').textContent = t; };

function cerrar() {
  if (!abierta()) return;
  camara.detener(); $('#camV').srcObject = null; $('#cam').hidden = true;
}

function recibir(campo, txt) {
  const inp = $('#' + campo), out = $(SALIDA[campo]);
  inp.value = txt;
  inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  inp.blur();                                   // que no se abra el teclado del celular
  if (navigator.vibrate) navigator.vibrate(60);
  setTimeout(() => {
    if (!abierta()) return;
    if (out.querySelector('[data-force]')) { cerrar(); return; }   // hay que decidir algo: se muestra el aviso
    const xs = [...out.querySelectorAll('.hit:not(.sr)')].map(e => e.textContent.trim().replace(/\s+/g, ' '));
    mensaje(xs.join('\n') || out.textContent.trim().replace(/\s+/g, ' ').slice(0, 200));
  }, 80);
}

async function abrir(campo) {
  mensaje('Abriendo la cámara…'); $('#cam').hidden = false; $('#camX').focus();
  try {
    await camara.iniciar($('#camV'), txt => recibir(campo, txt));
    if (abierta() && $('#camT').textContent === 'Abriendo la cámara…') mensaje('Apunta al código QR de la etiqueta');
  } catch (e) { mensaje(e.message); }
}

export function init() {
  document.addEventListener('click', e => { const b = e.target.closest('[data-cam]'); if (b) abrir(b.dataset.cam); });
  $('#camX').addEventListener('click', cerrar);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') cerrar(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) cerrar(); });
  on('route', cerrar);
}
