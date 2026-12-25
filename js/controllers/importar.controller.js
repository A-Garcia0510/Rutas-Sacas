/* Controlador de la importación de islas desde CSV (sección Programación) */
import { $, toast, ofrecerDeshacer, plural } from '../core/dom.js';
import { leerCSV, decodificar, PLANTILLA } from '../models/importar.model.js';
import { importarIslas } from '../models/programacion.model.js';
import { saveFile } from '../services/files.js';
import { vista } from '../views/programar.view.js';
import * as importarView from '../views/importar.view.js';

let pendiente = null;

async function leer(e) {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  pendiente = null;
  let p;
  try {
    const buf = await f.arrayBuffer(), [a, b] = new Uint8Array(buf);
    /* .xlsx empieza con «PK» y .xls con D0 CF, aunque les cambien la extensión */
    if ((a === 0x50 && b === 0x4b) || (a === 0xd0 && b === 0xcf)) p = { error: 'Ese es un libro de Excel. Ábrelo y usa Archivo → Guardar como → CSV; luego importa ese archivo.' };
    else p = leerCSV(decodificar(buf));
  } catch (err) { console.warn(err); p = { error: 'No se pudo leer el archivo.' }; }
  if (p.error) importarView.error(p.error);
  else { pendiente = p; importarView.previa(p, f.name); }
  $('#impMsg').scrollIntoView({ block: 'center' });
}

function confirmar(e) {
  const b = e.target.closest('[data-imp]'); if (!b) return;
  const p = pendiente; pendiente = null; importarView.limpiar();
  if (b.dataset.imp === 'no' || !p) return;
  const todo = b.dataset.imp === 'todo';
  if (todo) { vista.edit.clear(); vista.openR.clear(); vista.ult = [-1, -1]; }
  const { n, deshacer } = importarIslas(p.islas, todo);
  ofrecerDeshacer(`${n} isla${plural(n)} importada${plural(n)}`, deshacer);
}

export function init() {
  $('#impB').addEventListener('click', () => $('#impF').click());
  $('#impF').addEventListener('change', leer);
  $('#impMsg').addEventListener('click', confirmar);
  $('#impP').addEventListener('click', async () => {
    if (await saveFile('Plantilla islas.csv', PLANTILLA, 'text/csv')) toast('Plantilla descargada');
  });
}
