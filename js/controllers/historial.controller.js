/* Controlador de "Historial" */
import { $, copy, toast } from '../core/dom.js';
import { state } from '../models/state.js';
import { loadProg } from '../models/programacion.model.js';
import * as historialView from '../views/historial.view.js';
import { go } from './router.controller.js';

export function init() {
  $('#hq').addEventListener('input', historialView.render);
  $('#hl').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset, h = i => state.progs[+i];
    if (d.h) copy(h(d.h).txt, 'Programación copiada');
    if (d.ho) { loadProg(h(d.ho), false); go('programar'); toast('Programación abierta'); }
    if (d.hp) { loadProg(h(d.hp), false); go('planilla'); }
    if (d.hb) { loadProg(h(d.hb), true); go('programar'); toast('Copiada como base: mismas rutas y sacas, numeradas para hoy'); }
  });
}
