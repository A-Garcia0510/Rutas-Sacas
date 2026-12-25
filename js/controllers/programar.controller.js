/* Controlador de "Programación": edición de islas, rutas y sacas */
import { $, $$, copy, toast, confirmClick, ofrecerDeshacer, reducedMotion, altoCabecera } from '../core/dom.js';
import { readRaw, writeRaw } from '../core/storage.js';
import { on } from '../core/bus.js';
import { state } from '../models/state.js';
import * as P from '../models/programacion.model.js';
import { setDia, saveCfg } from '../models/config.model.js';
import { clearMarks } from '../models/marks.model.js';
import { limpiar as limpiarLecturas } from '../models/lecturas.model.js';
import { guardarHoy } from '../models/historial.model.js';
import { rutaConCabecera, todoTxt } from '../models/export.model.js';
import { itemFromPlan } from '../models/etiquetas.model.js';
import { vista, rKey, editando, tieneQR, renderRutas, setFiltro, setDensidad, irCoincidencia } from '../views/programar.view.js';
import { parseQR, qrTexto } from '../models/lector.model.js';
import { cellClick, accionResultado } from './shared.controller.js';
import { alternarOk } from './marcar.controller.js';
import { go } from './router.controller.js';
import { openZoom } from './zoom.controller.js';

const ids = s => s.split('.').map(Number);

function irAIsla(k) {
  if (vista.flt !== 'all' || vista.fq) { vista.fq = ''; $('#fq').value = ''; setFiltro('all'); renderRutas(); }
  const el = $('#isla-' + k); if (!el) return;
  const y = el.getBoundingClientRect().top + scrollY - (altoCabecera() + 12);
  scrollTo({ top: y, behavior: reducedMotion() ? 'auto' : 'smooth' });
  el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1200);
}

/* desplaza la pantalla hasta un elemento y lo resalta un momento */
function enfocar(el) {
  const y = el.getBoundingClientRect().top + scrollY - (altoCabecera() + 70);
  scrollTo({ top: y, behavior: reducedMotion() ? 'auto' : 'smooth' });
  el.classList.add('goto'); setTimeout(() => el.classList.remove('goto'), 1800);
}

/* abre la ruta (aunque esté plegada o filtrada) y resalta el contenedor */
export function irAContenedor(pi, ri, k) {
  const p = state.plan[pi]; if (!p) return;
  vista.fq = ''; $('#fq').value = ''; setFiltro('all');
  vista.openR.add(rKey(p.L, ri));
  renderRutas();
  go('programar');
  const el = $(`#c-${pi}-${ri}-${k}`) || $('#isla-' + pi);
  if (el) enfocar(el);
}

/* lleva a la primera ruta sin asignar después de (pi, ri) y resalta su encabezado */
function irAPendiente(pi, ri) {
  const s = P.pendienteTras(pi, ri); if (!s) return toast('No quedan rutas pendientes');
  vista.ult = [s.pi, s.ri];
  vista.fq = ''; $('#fq').value = ''; if (vista.flt === 'ok') setFiltro('all');
  renderRutas(); go('programar');
  const el = $(`.rh[data-pi="${s.pi}"][data-ri="${s.ri}"]`); if (!el) return;
  scrollTo({ top: el.getBoundingClientRect().top + scrollY - (altoCabecera() + 12), behavior: reducedMotion() ? 'auto' : 'smooth' });
  el.classList.add('goto'); setTimeout(() => el.classList.remove('goto'), 1800);
}

/* dentro del filtro: si la fila está a la vista solo se enfoca, sin quitar el filtro */
function irSinFiltrar(pi, ri, k) {
  const el = $(`#c-${pi}-${ri}-${k}`);
  el ? enfocar(el) : irAContenedor(pi, ri, k);
}

function agregarIsla() {
  const L = $('#newL').value.trim().toUpperCase();
  if (!L) { $('#newL').focus(); return; }
  const k = P.addIsla(L);
  $('#newL').value = '';
  setTimeout(() => { const el = $('#isla-' + k); if (el) el.scrollIntoView({ block: 'center' }); });
}

/* mientras se edita una ruta sus controles no se esconden, aunque deje de estar vacía */
const seguirEditando = (pi, ri) => { const p = state.plan[pi]; if (p) vista.edit.set(rKey(p.L, ri), true); };

/* QR de la ruta que se pueden recorrer deslizando: sus sacas, o sus contenedores si se abrió uno */
function abrirQR(pi, ri, k, j) {
  const cont = state.plan[pi].rutas[ri].cont, esSaca = j != null && !isNaN(j), xs = [];
  let actual = null;
  const add = (k2, j2) => {
    const x = itemFromPlan(pi, ri, k2, j2); if (!x) return;
    if (k2 === k && (!esSaca || j2 === j)) actual = x;
    xs.push(x);
  };
  cont.forEach((c, k2) => { if (esSaca) c.sac.forEach((s, j2) => { if (tieneQR(s)) add(k2, j2); }); else add(k2); });
  if (actual) openZoom(actual, xs);
}

function onOutClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.key) return cellClick(b);
  if (d.open) { vista.openR.add(d.open); return renderRutas(); }
  if (d.close) { vista.openR.delete(d.close); return renderRutas(); }
  if (d.ed) {
    const [pi, ri] = ids(b.closest('.rh').dataset.pi + '.' + b.closest('.rh').dataset.ri);
    vista.edit.set(d.ed, !editando(d.ed, state.plan[pi].rutas[ri]));
    return renderRutas();
  }
  if (d.addr) return P.addRuta(+d.addr);
  if (d.del) {
    const html = b.innerHTML;
    if (!confirmClick(b, '¿Quitar?', 3000, x => { x.innerHTML = html; })) return;
    const L = state.plan[+d.del].L;
    return ofrecerDeshacer(`Isla ${L} quitada`, P.removeIsla(+d.del));
  }
  if (d.ok) {
    const [pi, ri] = ids(d.ok), L = state.plan[pi].L;
    if (alternarOk(pi, ri, b, x => { x.textContent = 'Marcar asignada'; }) === null) return;
    vista.openR.delete(rKey(L, ri)); vista.edit.delete(rKey(L, ri));
    return;
  }
  if (d.cr) { const [pi, ri] = ids(d.cr); return copy(rutaConCabecera(pi, ri), 'Ruta ' + (ri + 1) + ' de ' + state.plan[pi].L + ' copiada'); }
  if (d.qz) {
    if (typeof qrcode !== 'function') return toast('Cargando el generador de QR, intenta de nuevo');
    const [pi, ri, k, j] = ids(d.qz);
    return abrirQR(pi, ri, k, j);
  }
  if (d.add) seguirEditando(+d.pi, +d.ri);
  if (d.rm || d.tp) seguirEditando(+(d.rm || d.tp), +d.ri);
  if (d.add) return P.addSaca(+d.pi, +d.ri, +d.k, d.add);
  if (d.rm) return ofrecerDeshacer('Saca quitada', P.removeSaca(+d.rm, +d.ri, +d.k, +d.j));
  if (d.tp) return P.toggleTipo(+d.tp, +d.ri, +d.k, +d.j);
  /* botones del encabezado de ruta */
  const rh = b.closest('.rh'); if (!rh) return;
  const pi = +rh.dataset.pi, ri = +rh.dataset.ri;
  if (d.st || d.mv) seguirEditando(pi, ri);
  if (d.delr) vista.edit.clear();   /* las rutas siguientes cambian de número */
  if (d.st) { const un = P.stepCont(pi, ri, +d.st); if (un) ofrecerDeshacer('Contenedor quitado con sus sacas', un); return; }
  if (d.mv) return P.toggleMadre(pi, ri);
  if (d.delr) return ofrecerDeshacer(`Ruta ${+d.delr + 1} de ${state.plan[pi].L} quitada`, P.removeRuta(pi, +d.delr));
}

/* los números se aplican al salir del campo o con Enter */
function onOutChange(e) {
  const t = e.target;
  if (t.matches('select.dcs')) return P.setDc(+t.dataset.dpi, +t.dataset.ri, +t.dataset.k, +t.dataset.j, t.value);
  if (t.dataset.il != null) return P.renameIsla(+t.dataset.il, t.value);
  const f = t.dataset.f, rh = t.closest('.rh'); if (!f || !rh) return;
  seguirEditando(+rh.dataset.pi, +rh.dataset.ri);
  const warn = P.setRutaField(+rh.dataset.pi, +rh.dataset.ri, f, t.value);
  if (warn) toast(warn);
}

/* filtro de la lista: escribe o escanea; Enter / Shift+Enter recorre los resultados, Esc limpia */
function initFiltro() {
  const fq = $('#fq');
  let t;
  const aplicar = v => { clearTimeout(t); vista.fq = v; renderRutas(); };
  fq.addEventListener('input', () => {
    clearTimeout(t);
    if (/[{}"]/.test(fq.value)) return;          // QR a medio leer: esperar el Enter del lector
    t = setTimeout(() => aplicar(fq.value), 120);
  });
  fq.addEventListener('keydown', e => {
    if (e.key === 'Escape') { fq.value = ''; aplicar(''); return; }
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const q = parseQR(fq.value);
    if (q) fq.value = qrTexto(q);               // QR escaneado → se filtra por su contenedor/saca
    if (fq.value !== vista.fq) { aplicar(fq.value); irCoincidencia(1); }
    else irCoincidencia(e.shiftKey ? -1 : 1);
  });
  $('#fqP').addEventListener('click', () => irCoincidencia(-1));
  $('#fqS').addEventListener('click', () => irCoincidencia(1));
  $('#fqInfo').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) accionResultado(b, { goto: irSinFiltrar, irIsla: pi => irSinFiltrar(pi, 0, 0) });
  });
}

export function init() {
  $('#isl').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) irAIsla(b.dataset.go); });
  $('#out').addEventListener('click', onOutClick);
  $('#out').addEventListener('change', onOutChange);
  $('#out').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.rh input,.ih input')) e.target.blur(); });

  $('#sigP').addEventListener('click', () => irAPendiente(...vista.ult));
  on('pendiente', irAPendiente);
  $('#hubMas').addEventListener('click', () => {
    $('#hubMas').setAttribute('aria-expanded', $('.hub').classList.toggle('on'));
  });
  $('#addI').addEventListener('click', agregarIsla);
  $('#newL').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); agregarIsla(); } });
  $('#nuevo').addEventListener('click', () => {
    const b = $('#nuevo'), normal = x => { x.textContent = 'Vaciar sacas'; x.classList.remove('sure'); };
    if (!confirmClick(b, '¿Seguro? Vaciar todas', 4000, normal)) { b.classList.add('sure'); return; }
    b.dataset.sure = ''; normal(b);
    ofrecerDeshacer('Sacas vaciadas', P.vaciarSacas()); });
  $('#clrMk').addEventListener('click', () => { clearMarks(); limpiarLecturas(); $$('.c.done').forEach(e => e.classList.remove('done')); toast('Marcas limpiadas'); });
  $('#copyAll').addEventListener('click', () => copy(todoTxt(), 'Programación completa copiada'));
  $('#save').addEventListener('click', async () => {
    const btn = $('#save'); btn.disabled = true;
    const r = await guardarHoy();
    btn.disabled = false;
    toast(r.ok ? (r.existed ? 'Programación del día actualizada' : 'Programación del día guardada') : r.error);
  });

  $$('#flt [data-fl]').forEach(b => b.addEventListener('click', () => { setFiltro(b.dataset.fl); renderRutas(); }));
  initFiltro();

  const dn = readRaw('dens') || 'c';
  setDensidad(dn);
  $$('#dens [data-dn]').forEach(b => b.addEventListener('click', () => { setDensidad(b.dataset.dn); writeRaw('dens', b.dataset.dn); }));

  $('#dia').addEventListener('change', () => { setDia(+$('#dia').value); P.autoSave(); saveCfg(true); });
}
