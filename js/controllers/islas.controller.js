/* Controlador de "Islas": escaneo, alta manual y catálogo */
import { $, $$, esc, toast, copy, reducedMotion, confirmClick, ofrecerDeshacer } from '../core/dom.js';
import { state } from '../models/state.js';
import { parseQR, registerQR } from '../models/lector.model.js';
import { deleteIsla, listaTxt, maxVerificado, quitarExcepcion, quitarTramo } from '../models/islas.model.js';
import { conDeshacer } from '../models/backup.model.js';
import { NM } from '../config/constants.js';
import { regHtml } from '../views/lector.view.js';
import * as islasView from '../views/islas.view.js';
import { accionResultado } from './shared.controller.js';
import { abrirGenerador } from './qr.controller.js';
import * as verif from '../models/verificar.model.js';

/* durante una verificación, los contenedores de esa isla se anotan como lectura (no se guardan aún) */
function lecturaVer(q) {
  const v = verif.activa(); if (!v || q.L !== v.L) return false;
  verif.leer(q.n, q.id);
  const { filas, pend } = verif.analizar(), f = filas.find(x => x.n === q.n), nm = `${q.L}${q.n}`;
  const sig = pend.length ? ` Siguiente: <b>${esc(q.L + pend[0])}</b>.` : ' No falta nada: pulsa «Aplicar».';
  islasView.setMsg(f.id === f.reg
    ? `<div class="hit ya"><b>✓ ${esc(nm)}</b> · ID <b>${q.id}</b> coincide con el catálogo.${sig}</div>`
    : `<div class="hit cf"><b>✗ ${esc(nm)}</b> · ID <b>${q.id}</b> — el catálogo dice ${f.reg} (diferencia ${q.id - f.reg > 0 ? '+' : ''}${q.id - f.reg}). Anotado; se guarda al aplicar.${sig}</div>`);
  return true;
}

function escanear() {
  const raw = $('#caScan').value.trim(); if (!raw) return;
  const q = parseQR(raw);
  if (q && q.kind === 'cont') { if (!lecturaVer(q)) islasView.setMsg(regHtml(registerQR(q))); }
  else if (q) islasView.setMsg('Ese QR es de una saca: escanéalo en la pestaña Sacas o en Programación.');
  else islasView.setMsg(`No reconozco <b>${esc(raw.slice(0, 80))}</b> como etiqueta de contenedor. Puedes ingresarla abajo a mano.`);
  $('#caScan').select();
}

function guardarManual() {
  const m = NM.exec($('#caN').value.trim().toUpperCase()), id = +$('#caI').value;
  if (!m || !id) { toast('Escribe un contenedor como G5_AM1 y su ID'); return; }
  if (!Number.isInteger(id) || id <= 0 || +m[2] < 1) { toast('El ID y el número del contenedor deben ser enteros positivos'); return; }
  const q = { kind: 'cont', L: m[1], n: +m[2], cic: m[3], id, fac: '' };
  if (lecturaVer(q)) { $('#caN').value = ''; $('#caI').value = ''; $('#caN').focus(); return; }
  const r = registerQR(q);
  islasView.setMsg(regHtml(r));
  if (r.st === 'saved') { $('#caN').value = ''; $('#caI').value = ''; }
}

export function init() {
  $('#caVer').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.verdel) verif.borrarLectura(+b.dataset.verdel);
    if (b.dataset.verfin) {
      const v = verif.activa();
      if (v && Object.keys(v.lect).length && !confirm(`¿Terminar sin guardar? Se pierden ${Object.keys(v.lect).length} lecturas de la isla ${v.L}.`)) return;
      verif.terminar(); islasView.setMsg('');
    }
    if (b.dataset.verapl) {
      const L = verif.activa().L, r = verif.aplicar();
      if (r) islasView.setMsg(`<div class="hit ok2"><b>Isla ${esc(L)} guardada.</b> ${r.leidos} contenedor${r.leidos === 1 ? '' : 'es'} verificado${r.leidos === 1 ? '' : 's'} · ${r.cambios ? `${r.cambios} ID corregido${r.cambios === 1 ? '' : 's'}` : 'sin cambios de ID'} · la isla queda con ${r.tramos} tramo${r.tramos === 1 ? '' : 's'} y ${r.exc} excepci${r.exc === 1 ? 'ón' : 'ones'}.</div>`);
      verif.terminar();
    }
  });
  $('#caVer').addEventListener('change', e => {
    if (e.target.id === 'verHasta') verif.setHasta(e.target.value);
    if (e.target.id === 'verPaso') verif.setPaso(e.target.value);
  });
  $('#caScan').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); escanear(); } });
  $('#caScanGo').addEventListener('click', escanear);
  $('#caGo').addEventListener('click', guardarManual);
  $('#catIdx').addEventListener('click', e => {
    const b = e.target.closest('[data-irisla]'); if (!b) return;
    const c = $$('#cat [data-isla]').find(x => x.dataset.isla === b.dataset.irisla);
    if (c) c.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
  });
  $('#cat').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (accionResultado(b)) return;
    if (b.dataset.genqr) return abrirGenerador(b.dataset.genqr);
    if (b.dataset.cl) {
      const o = state.cat[b.dataset.cl], max = maxVerificado(o);
      if (max) copy(listaTxt(o, max), `Lista copiada hasta ${o.L}${max}`); else toast('No hay contenedores verificados');
    }
    if (b.dataset.cdel) {
      if (!confirmClick(b, '¿Seguro? Quitar', 4000, x => { x.textContent = 'Quitar'; x.classList.remove('sure'); })) { b.classList.add('sure'); return; }
      const L = b.dataset.cdel;
      ofrecerDeshacer(`Isla ${L} quitada del catálogo`, conDeshacer('islas/' + L, () => deleteIsla(L)));
    }
    if (b.dataset.cver) {
      const v = verif.activa();
      if (v && Object.keys(v.lect).length && !confirm(`Hay una verificación de la isla ${v.L} sin aplicar. ¿Descartarla y verificar la isla ${b.dataset.cver}?`)) return;
      verif.iniciar(b.dataset.cver); islasView.setMsg(''); $('#caVer').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); $('#caScan').focus(); }
    if (b.dataset.cexc) { const [L, n] = b.dataset.cexc.split(':'); ofrecerDeshacer(`Excepción ${L}${n} quitada`, conDeshacer('islas/' + L, () => quitarExcepcion(L, n))); }
    if (b.dataset.ctra) {
      const [L, n] = b.dataset.ctra.split(':');
      if (confirm(`¿Quitar el tramo desde ${L}${n}? Esos contenedores vuelven a seguir la serie anterior.`)) ofrecerDeshacer(`Tramo desde ${L}${n} quitado`, conDeshacer('islas/' + L, () => quitarTramo(L, n)));
    }
  });
}
