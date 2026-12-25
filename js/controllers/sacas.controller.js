/* Controlador de "Sacas": escaneo, alta manual y catálogo */
import { $, esc, nf, toast, confirmClick, ofrecerDeshacer } from '../core/dom.js';
import { parseQR, skParse, registerQR } from '../models/lector.model.js';
import { deleteDc, deleteSerie, esNex, skId, serieNex } from '../models/sacas.model.js';
import * as verif from '../models/verificar-sacas.model.js';
import { conDeshacer } from '../models/backup.model.js';
import { state } from '../models/state.js';
import { regHtml } from '../views/lector.view.js';
import * as sacasView from '../views/sacas.view.js';
import { accionResultado } from './shared.controller.js';
import { abrirGenerador } from './qr.controller.js';

/* durante una verificación, las NEX de esa serie se anotan como lectura (no cambian la serie) */
function lecturaVer(q) {
  if (q.kind !== 'nex' || !verif.leer(q.num, q.id)) return false;
  const dif = q.id - skId(state.scat[serieNex(q.num)], q.num), nm = nf.format(q.num), { pend } = verif.analizar();
  const sig = pend.length ? ` Siguiente: <b>${esc(nf.format(pend[0]))}</b>.` : ' No falta ninguna.';
  sacasView.setMsg(dif
    ? `<div class="hit cf"><b>✗ ${esc(nm)}</b> · ID <b>${q.id}</b> — lo calculado es ${q.id - dif} (diferencia ${dif > 0 ? '+' : ''}${dif}). Anotado; la serie no cambió.${sig}</div>`
    : `<div class="hit ya"><b>✓ ${esc(nm)}</b> · ID <b>${q.id}</b> coincide con lo calculado.${sig}</div>`);
  return true;
}

function escanear() {
  const raw = $('#skScan').value.trim(); if (!raw) return;
  const q = parseQR(raw);
  if (q && q.kind !== 'cont') { if (!lecturaVer(q)) sacasView.setMsg(regHtml(registerQR(q))); }
  else if (q) sacasView.setMsg(`Ese QR es del contenedor <b>${esc(q.L + q.n + '_' + q.cic)}</b>. Escanéalo en Programación o regístralo en Islas.`);
  else {
    const r = skParse(raw);
    if (!r) { sacasView.setMsg('No encontré números en ese código.'); return; }
    sacasView.fillForm({ tipo: r.dc || (r.num != null && r.num < 10000) ? 'DC' : 'NEX', n: r.num ?? '', id: r.id ?? '' });
    sacasView.setMsg(`Leído: <code>${esc(raw.slice(0, 160))}</code><br>Revisa tipo, n.º e ID y presiona <b>Guardar saca</b>.`);
  }
  $('#skScan').select();
}

function guardarManual() {
  const t = $('#skT').value, n = +$('#skN').value, i = +$('#skI').value;
  if (!n || !i) { toast('Completa el n.º y el ID de la saca'); return; }
  if (!Number.isInteger(n) || !Number.isInteger(i) || n <= 0 || i <= 0) { toast('El n.º y el ID deben ser enteros positivos'); return; }
  if (t === 'NEX' && !esNex(n)) { toast('Una NEX va entre 10.000 y 69.999'); return; }
  const q = { kind: t === 'DC' ? 'dc' : 'nex', num: n, id: i, fac: '' };
  if (lecturaVer(q)) { sacasView.fillForm({ n: '', id: '' }); $('#skN').focus(); return; }
  const r = registerQR(q);
  sacasView.setMsg(regHtml(r));
  if (r.st === 'saved') { sacasView.fillForm({ n: '', id: '' }); $('#skScan').value = ''; }
}

export function init() {
  $('#skScan').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); escanear(); } });
  $('#skScanGo').addEventListener('click', escanear);
  /* el tipo se deduce del número: 10.000–69.999 es NEX */
  $('#skN').addEventListener('input', () => { const n = +$('#skN').value; if (n) $('#skT').value = esNex(n) ? 'NEX' : 'DC'; });
  $('#skGo').addEventListener('click', guardarManual);
  $('#skVer').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.skvdel) verif.borrarLectura(+b.dataset.skvdel);
    if (b.dataset.skvfin) { verif.terminar(); sacasView.setMsg(''); }
  });
  $('#skVer').addEventListener('change', e => {
    if (e.target.id === 'skVHasta') verif.setHasta(e.target.value);
    if (e.target.id === 'skVCada') verif.setCada(e.target.value);
  });
  $('#skCat').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (accionResultado(b)) return;
    if (b.dataset.genqr) return abrirGenerador(b.dataset.genqr);
    if (b.dataset.skver) { verif.iniciar(b.dataset.skver); sacasView.setMsg(''); $('#skScan').focus(); return; }
    if (b.dataset.dcdel) { const n = b.dataset.dcdel; return ofrecerDeshacer(`DC ${n} quitado`, conDeshacer('dcs/' + n, () => deleteDc(n))); }
    if (b.dataset.skdel) {
      if (!confirmClick(b, '¿Seguro? Quitar', 4000, x => { x.textContent = 'Quitar'; x.classList.remove('sure'); })) { b.classList.add('sure'); return; }
      const k = b.dataset.skdel;
      ofrecerDeshacer(`Serie ${k} quitada`, conDeshacer('sacas/' + k, () => deleteSerie(k)));
    }
  });
}
