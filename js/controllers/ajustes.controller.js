/* Controlador de "Ajustes": numeración, respaldo y limpieza de datos */
import { $, copy, toast, confirmClick, ofrecerDeshacer } from '../core/dom.js';
import { stamp } from '../core/fechas.js';
import { CFG_FIELDS } from '../config/constants.js';
import { setField, reset, saveCfg } from '../models/config.model.js';
import { buildBackup, parseBackup, applyBackup, marcarRespaldo, posponerAviso, deleteRecord, conDeshacer } from '../models/backup.model.js';
import { saveFile } from '../services/files.js';
import * as ajustesView from '../views/ajustes.view.js';

let pendiente = null;

async function descargarRespaldo() {
  const txt = JSON.stringify(buildBackup(), null, 2), name = `Respaldo Rutas y Sacas ${stamp()}.json`;
  if (await saveFile(name, txt, 'application/json')) { marcarRespaldo(); ajustesView.renderDatos(); ajustesView.renderAvisoRespaldo(); toast('Respaldo descargado'); }
  else copy(txt, 'No se pudo descargar: respaldo copiado al portapapeles');
}

async function leerRespaldo(e) {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let o;
  try { o = JSON.parse(await f.text()); } catch (_) { ajustesView.setBackupMsg('<div class="hit cf">Ese archivo no es un respaldo válido.</div>'); return; }
  const p = parseBackup(o);
  if (p.error) { ajustesView.setBackupMsg(`<div class="hit cf">${p.error}</div>`); return; }
  pendiente = p;
  ajustesView.backupPreview(p);
}

async function confirmarRespaldo(e) {
  const b = e.target.closest('[data-bk]'); if (!b || !pendiente) return;
  if (b.dataset.bk === 'no') { pendiente = null; ajustesView.setBackupMsg(''); return; }
  const rep = b.dataset.bk === 'replace', p = pendiente; pendiente = null;
  ajustesView.setBackupMsg('<div class="hit">Restaurando…</div>');
  const r = await applyBackup(p, rep);
  ajustesView.backupResult(r, rep, p);
}

async function quitarRegistro(e) {
  const b = e.target.closest('[data-dd]'); if (!b) return;
  if (!confirmClick(b, '¿Seguro? Quitar', 4000, x => { x.textContent = 'Quitar'; x.classList.remove('pri'); })) { b.classList.add('pri'); return; }
  let borrado; const un = conDeshacer(b.dataset.dd, () => { borrado = deleteRecord(b.dataset.dd); });
  ofrecerDeshacer(`${b.closest('.r').querySelector('b').textContent} quitado`, un);
  if (!await borrado) toast('No se pudo borrar en la base');
}

export function init() {
  /* el día (#dia) tiene su propio manejo en Programación */
  CFG_FIELDS.filter(f => f !== 'dia').forEach(f => {
    const el = document.getElementById(f);
    if (el) el.addEventListener('input', () => { setField(f, el.value); saveCfg(); });
  });
  $('#reset').addEventListener('click', () => { reset(); saveCfg(true); });
  $('#bkDl').addEventListener('click', descargarRespaldo);
  $('#bkAvDl').addEventListener('click', descargarRespaldo);
  $('#bkAvNo').addEventListener('click', () => { posponerAviso(); ajustesView.renderAvisoRespaldo(); });
  $('#bkUp').addEventListener('change', leerRespaldo);
  $('#bkMsg').addEventListener('click', confirmarRespaldo);
  $('#dbList').addEventListener('click', quitarRegistro);
}
