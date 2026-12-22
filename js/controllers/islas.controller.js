/* Controlador de "Islas": escaneo, alta manual y catálogo */
import { $, esc, toast, copy } from '../core/dom.js';
import { state } from '../models/state.js';
import { parseQR, registerQR } from '../models/lector.model.js';
import { deleteIsla, listaTxt, largoCatalogo, quitarExcepcion } from '../models/islas.model.js';
import { NM } from '../config/constants.js';
import { regHtml } from '../views/lector.view.js';
import * as islasView from '../views/islas.view.js';
import { accionResultado } from './shared.controller.js';
import { abrirGenerador } from './qr.controller.js';

function escanear() {
  const raw = $('#caScan').value.trim(); if (!raw) return;
  const q = parseQR(raw);
  if (q && q.kind === 'cont') islasView.setMsg(regHtml(registerQR(q)));
  else if (q) islasView.setMsg('Ese QR es de una saca: escanéalo en la pestaña Sacas o en Programación.');
  else islasView.setMsg(`No reconozco <b>${esc(raw.slice(0, 80))}</b> como etiqueta de contenedor. Puedes ingresarla abajo a mano.`);
  $('#caScan').select();
}

function guardarManual() {
  const m = NM.exec($('#caN').value.trim().toUpperCase()), id = +$('#caI').value;
  if (!m || !id) { toast('Escribe un contenedor como G5_AM1 y su ID'); return; }
  if (!Number.isInteger(id) || id <= 0 || +m[2] < 1) { toast('El ID y el número del contenedor deben ser enteros positivos'); return; }
  const r = registerQR({ kind: 'cont', L: m[1], n: +m[2], cic: m[3], id, fac: '' });
  islasView.setMsg(regHtml(r));
  if (r.st === 'saved') { $('#caN').value = ''; $('#caI').value = ''; }
}

export function init() {
  $('#caScan').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); escanear(); } });
  $('#caScanGo').addEventListener('click', escanear);
  $('#caGo').addEventListener('click', guardarManual);
  $('#cat').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (accionResultado(b)) return;
    if (b.dataset.genqr) return abrirGenerador(b.dataset.genqr);
    if (b.dataset.cl) {
      const o = state.cat[b.dataset.cl];
      copy(listaTxt(o, Math.max(15, largoCatalogo(o))), 'Lista copiada');
    }
    if (b.dataset.cdel) deleteIsla(b.dataset.cdel);
    if (b.dataset.cexc) { const [L, n] = b.dataset.cexc.split(':'); quitarExcepcion(L, n); toast(`${L}${n} vuelve a seguir la enumeración`); }
  });
}
