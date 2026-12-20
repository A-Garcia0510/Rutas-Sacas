/* Controlador de "Planilla": descarga como imagen y copia como texto */
import { $, toast, copy, loadScript } from '../core/dom.js';
import { state } from '../models/state.js';
import { planillaTxt } from '../models/export.model.js';
import { saveFile, canvasToBlob } from '../services/files.js';
import { DIAS, HTML2CANVAS_URL } from '../config/constants.js';
import * as planillaView from '../views/planilla.view.js';
import * as zoomView from '../views/zoom.view.js';

const loadH2C = () => window.html2canvas ? Promise.resolve() : loadScript(HTML2CANVAS_URL);

async function descargarImagen() {
  if (!state.plan.length) { toast('No hay rutas en la planilla'); return; }
  planillaView.setBusy(true);
  try {
    await loadH2C();
    const sec = $('#plSec'), bg = getComputedStyle(document.body).backgroundColor;
    planillaView.setCapturing(true);
    const cv = await html2canvas(sec, { backgroundColor: bg, scale: 2, useCORS: true, windowWidth: 1280, ignoreElements: el => el.tagName === 'BUTTON' });
    planillaView.setCapturing(false);
    const d = new Date(), f = `Planilla ${DIAS[+state.cfg.dia] || ''} ${d.getDate()}-${d.getMonth() + 1}-${d.getFullYear()}.png`;
    if (await saveFile(f, await canvasToBlob(cv), 'image/png')) toast('Imagen descargada');
    else zoomView.showImage(cv.toDataURL('image/png'), 'Clic derecho en la imagen → Guardar imagen');
  } catch (e) { console.warn(e); toast('No se pudo generar la imagen'); }
  finally { planillaView.setCapturing(false); planillaView.setBusy(false); }
}

export function init() {
  $('#plImg').addEventListener('click', descargarImagen);
  $('#plCopy').addEventListener('click', () => copy(planillaTxt(), 'Planilla copiada'));
}
