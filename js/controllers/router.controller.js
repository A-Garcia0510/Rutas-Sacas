/* Navegación por hash (#programar, #planilla, …): compatible con GitHub Pages sin configuración */
import { VIEWS } from '../config/constants.js';
import { showView } from '../views/header.view.js';
import { emit } from '../core/bus.js';

export const current = () => location.hash.slice(1);

function route() {
  const h = current() || 'programar';
  const v = VIEWS.includes(h) ? h : 'programar';
  /* la barra de escaneo se ve en Programación (y en vistas no listadas, como #historial) */
  showView(v, h === 'programar' || !VIEWS.includes(h));
  emit('route', v);
}

export function go(v) { location.hash = v; }

export function init() {
  addEventListener('hashchange', route);
  route();
}
