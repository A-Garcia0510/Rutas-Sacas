/* Controlador del modal de vista ampliada */
import { $, toast } from '../core/dom.js';
import { toggleOk, isOk } from '../models/programacion.model.js';
import * as zoomView from '../views/zoom.view.js';

let item = null, mode = 'scan', lista = [], rango = null;

const render = () => zoomView.render(item, mode, item.ctx && isOk(item.ctx.pi, item.ctx.ri));

const renderNav = () => {
  zoomView.renderNav(lista.indexOf(item), lista.length, item.label);
  zoomView.renderRango(rango && rango.vecinos());
};

/* saca desde la programación → modo escaneo; etiqueta del generador → ficha.
   xs: etiquetas que se pueden recorrer deslizando (p. ej. DESDE y HASTA de un rango)
   rg: { vecinos() → { ant, sig }, mover(dir) → etiquetas del nuevo rango } para cambiar de rango sin cerrar */
export function openZoom(x, xs = [], rg = null) {
  item = x; lista = xs; rango = rg; mode = x.ctx ? 'scan' : 'ficha';
  zoomView.arrastrar(0); render(); renderNav(); zoomView.open();
}

/* dir 1 = siguiente, -1 = anterior. Da la vuelta: con dos QR, deslizar a cualquier lado muestra el otro */
function mover(dir) {
  if (lista.length < 2) return;
  item = lista[(lista.indexOf(item) + dir + lista.length) % lista.length];
  render(); renderNav(); zoomView.entrar(dir);
}

/* pasa al rango anterior o siguiente y parte siempre en DESDE */
function moverRango(dir) {
  const xs = rango.mover(dir); if (!xs.length) return;
  lista = xs; item = xs[0];
  render(); renderNav(); zoomView.entrar(dir);
}

/* deslizar con el dedo (o arrastrar con el mouse). Devuelve si el último gesto fue un arrastre,
   para que el clic que viene después no cierre el visor */
function initDeslizar(zm) {
  let g = null, arrastro = false;
  const soltar = () => { g = null; zoomView.arrastrar(0); };
  zm.addEventListener('pointerdown', e => {
    arrastro = false;
    if (!e.isPrimary) { soltar(); return; }          /* dos dedos: es un pellizco */
    if (lista.length > 1 && $('#zmNav').hidden === false && !e.target.closest('button')) g = { x: e.clientX, y: e.clientY, on: false };
  });
  zm.addEventListener('pointermove', e => {
    if (!g || !e.isPrimary) return;
    const dx = e.clientX - g.x;
    if (!g.on && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - g.y)) g.on = arrastro = true;
    if (g.on) zoomView.arrastrar(dx);
  });
  zm.addEventListener('pointerup', e => {
    if (!g || !e.isPrimary) return;
    const dx = e.clientX - g.x, on = g.on; soltar();
    if (on && Math.abs(dx) > 45) mover(dx < 0 ? 1 : -1);
  });
  zm.addEventListener('pointercancel', soltar);
  return () => arrastro;
}

export function init() {
  const fueArrastre = initDeslizar($('#zm'));
  $('#zm').addEventListener('click', e => {
    const n = e.target.closest('[data-zn]'); if (n) { mover(+n.dataset.zn); return; }
    const r = e.target.closest('[data-zr]'); if (r) { moverRango(+r.dataset.zr); return; }
    if (e.target.closest('#zmX') || !(e.target.closest('#zmTools,#zmNav,#zmRng') || fueArrastre())) zoomView.close();
  });
  $('#zmTools').addEventListener('click', e => {
    if (e.target.closest('#zmOk') && item && item.ctx) {
      const { pi, ri, ruta, isla } = item.ctx;
      const ok = toggleOk(pi, ri); [item, ...lista].forEach(x => { if (x.ctx) x.ctx.ok = ok; });
      render();
      toast(ok ? 'Ruta ' + ruta + ' de ' + isla + ' marcada como asignada' : 'Ruta desmarcada');
      return;
    }
    const b = e.target.closest('[data-zmm]'); if (!b) return;
    mode = b.dataset.zmm; render();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && zoomView.isOpen()) zoomView.close(); });
  document.addEventListener('keydown', e => {
    if (zoomView.isOpen() && !$('#zmNav').hidden && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); mover(e.key === 'ArrowRight' ? 1 : -1); }
  });
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && zoomView.isOpen()) $('#zm').hidden = true; });
}
