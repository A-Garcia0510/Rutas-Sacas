/* Controlador del modal de vista ampliada */
import { $, toast } from '../core/dom.js';
import { toggleOk, isOk } from '../models/programacion.model.js';
import * as zoomView from '../views/zoom.view.js';

let item = null, mode = 'scan';

const render = () => zoomView.render(item, mode, item.ctx && isOk(item.ctx.pi, item.ctx.ri));

/* saca desde la programación → modo escaneo; etiqueta del generador → ficha */
export function openZoom(x) {
  item = x; mode = x.ctx ? 'scan' : 'ficha';
  render(); zoomView.open();
}

export function init() {
  $('#zm').addEventListener('click', e => { if (!e.target.closest('#zmTools')) zoomView.close(); });
  $('#zmTools').addEventListener('click', e => {
    if (e.target.closest('#zmOk') && item && item.ctx) {
      const { pi, ri, ruta, isla } = item.ctx;
      const ok = toggleOk(pi, ri); item.ctx.ok = ok;
      render();
      toast(ok ? 'Ruta ' + ruta + ' de ' + isla + ' marcada como asignada' : 'Ruta desmarcada');
      return;
    }
    const b = e.target.closest('[data-zmm]'); if (!b) return;
    mode = b.dataset.zmm; render();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && zoomView.isOpen()) zoomView.close(); });
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && zoomView.isOpen()) $('#zm').hidden = true; });
}
