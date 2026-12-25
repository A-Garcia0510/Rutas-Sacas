/* Punto de entrada: arranca controladores y hace el primer renderizado.
   Arquitectura (MVC):
   - models/      estado, reglas de negocio y persistencia (sin DOM)
   - views/       generan HTML/canvas a partir del estado (sin lógica de negocio)
   - controllers/ escuchan eventos del DOM, llaman a los modelos y piden redibujar
   - services/    integraciones externas (base remota, descargas)
   - core/        utilidades (DOM, bus de eventos, almacenamiento, fechas) */
import { emit } from './core/bus.js';
import { hoy, diaSemana } from './core/fechas.js';
import { state } from './models/state.js';
import { setDia } from './models/config.model.js';
import * as render from './controllers/render.controller.js';
import * as shared from './controllers/shared.controller.js';
import * as router from './controllers/router.controller.js';
import * as programar from './controllers/programar.controller.js';
import * as importar from './controllers/importar.controller.js';
import * as planilla from './controllers/planilla.controller.js';
import * as islas from './controllers/islas.controller.js';
import * as sacas from './controllers/sacas.controller.js';
import * as scan from './controllers/scan.controller.js';
import * as qr from './controllers/qr.controller.js';
import * as zoom from './controllers/zoom.controller.js';
import * as camara from './controllers/camara.controller.js';
import * as historial from './controllers/historial.controller.js';
import * as ajustes from './controllers/ajustes.controller.js';
import * as sync from './controllers/sync.controller.js';

render.init();
[shared, programar, importar, planilla, islas, sacas, scan, qr, zoom, camara, historial, ajustes].forEach(c => c.init());

/* si el día guardado no es de hoy, la programación parte en el día de la semana actual */
if (state.cfg.diaF !== hoy()) setDia(diaSemana());

router.init();
emit('changed', 'all');
sync.init();

/* 🥚 */
{
  let n = 0, t;
  document.querySelector('.logo i').addEventListener('click', () => {
    clearTimeout(t); t = setTimeout(() => n = 0, 1500);
    if (++n === 5) { n = 0; emit('toast', 'Aquí estuvo Antonio 👀'); }
  });
  console.log('%cAquí estuvo Antonio 👀', 'font:700 14px sans-serif;color:#f5c400');
}
