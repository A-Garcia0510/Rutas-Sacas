/* Vista "Ajustes": numeración, respaldo y datos guardados */
import { $, esc, nf, plural } from '../core/dom.js';
import { state } from '../models/state.js';
import { CFG_FIELDS, DIAS, DIAS_RESPALDO } from '../config/constants.js';
import { ultimoRespaldo, avisoPospuesto } from '../models/backup.model.js';
import { online } from '../services/remote.js';

/* copia la numeración del modelo a los campos (sin tocar el que se está editando) */
export function fillCfg() {
  CFG_FIELDS.forEach(f => {
    const el = document.getElementById(f);
    if (el && el !== document.activeElement && el.value !== state.cfg[f]) el.value = state.cfg[f];
  });
}

export function renderDatos() {
  const nI = Object.keys(state.cat).length, nS = Object.keys(state.scat).length, nD = Object.keys(state.dcs).length, nH = state.progs.length;
  const lb = ultimoRespaldo(), dd = lb ? Math.floor((Date.now() - lb) / 864e5) : -1;
  const ult = lb ? (dd < 1 ? 'Último respaldo: <b>hoy</b>.' : `Último respaldo: hace <b>${dd} día${plural(dd)}</b>.`) : '<b style="color:var(--red)">Aún no has descargado ningún respaldo en este navegador.</b>';
  $('#bkInfo').innerHTML = `Hoy tienes <b>${nI}</b> isla${plural(nI)}, <b>${nS}</b> serie${plural(nS)} NEX, <b>${nD}</b> DC y <b>${nH}</b> programaci${nH === 1 ? 'ón' : 'ones'} en el historial. El respaldo incluye todo eso más la programación del día.<br>${ult}${!online() ? ' Los datos viven solo en este navegador: descarga un respaldo seguido.' : ''}`;
  const row = (k, t, sub) => `<div class="r"><b>${esc(t)}</b><small>${esc(sub)}</small><button data-dd="${esc(k)}">Quitar</button></div>`;
  $('#dbList').innerHTML =
    `<h3>Islas</h3>` + (Object.values(state.cat).sort((a, b) => a.L < b.L ? -1 : 1).map(o => row('islas/' + o.L, 'Isla ' + o.L, `${o.ref} = ${o.refId} · ${o.L}1 = ${o.base}`)).join('') || '<small class="next">Ninguna</small>')
    + `<h3>Series NEX</h3>` + (Object.values(state.scat).map(o => row('sacas/' + o.serie, 'NEX ' + (DIAS[o.refNum / 10000 | 0] || ''), `n.º ${nf.format(o.refNum)} = ID ${o.refId}`)).join('') || '<small class="next">Ninguna</small>')
    + `<h3>DC</h3>` + (Object.values(state.dcs).sort((a, b) => a.num - b.num).map(o => row('dcs/' + o.num, 'DC ' + o.num, 'ID ' + o.id)).join('') || '<small class="next">Ninguno</small>');
}

/* recordatorio en Programación: solo si hay catálogos que perder y el último respaldo es viejo (o no existe) */
export function renderAvisoRespaldo() {
  const lb = ultimoRespaldo(), dd = Math.floor((Date.now() - lb) / 864e5), box = $('#bkAv');
  const datos = Object.keys(state.cat).length + Object.keys(state.scat).length + Object.keys(state.dcs).length;
  box.hidden = !datos || avisoPospuesto() || (lb > 0 && dd < DIAS_RESPALDO);
  if (!box.hidden) $('#bkAvT').textContent = lb ? `Hace ${dd} días que no descargas un respaldo.` : 'Aún no has descargado un respaldo en este navegador.';
}

export const setBackupMsg = html => { $('#bkMsg').innerHTML = html; };

export function backupPreview(p) {
  const n = k => Object.keys(p[k]).length;
  const ext = [p.prog ? 'la programación del día' : '', p.hist ? p.hist.length + ' programaciones del historial' : ''].filter(Boolean).join(' y ');
  setBackupMsg(`<div class="hit">Respaldo del <b>${esc(p.fecha)}</b>: ${n('islas')} islas, ${n('sacas')} series NEX y ${n('dcs')} DC${ext ? ', además de ' + esc(ext) : ''}.
    <div class="bt"><button class="pri" data-bk="merge">Agregar a lo actual</button><button data-bk="replace">Reemplazar todo</button><button data-bk="no">Cancelar</button></div>
    <small class="next">"Agregar" suma los catálogos y el historial del respaldo a lo actual. "Reemplazar todo" deja todo igual que en el respaldo, incluida la programación del día y los ajustes: úsalo al cambiar de navegador o de PC.</small></div>`);
}

export function backupResult(r, rep, p) {
  setBackupMsg(`<div class="hit ${r.fail ? 'cf' : 'ya'}">${r.fail
    ? `Restaurado con ${r.fail} error(es): revisa la conexión y vuelve a intentarlo.`
    : `✓ Respaldo restaurado: ${r.writes} registros de catálogo${r.dels ? `, ${r.dels} quitados` : ''}${p.hist && p.hist.length ? `, ${p.hist.length} programaciones del historial` : ''}${rep && p.prog ? ' y la programación del día' : ''}.`}</div>`);
}
