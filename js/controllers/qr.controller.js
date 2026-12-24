/* Controlador del "Generador QR" */
import { $, $$, esc, copy, toast, plural } from '../core/dom.js';
import { on } from '../core/bus.js';
import * as E from '../models/etiquetas.model.js';
import { saveFile, canvasToBlob } from '../services/files.js';
import { DEFAULT_FAC } from '../config/constants.js';
import * as qrView from '../views/qr.view.js';
import { qPrint } from '../views/qr-canvas.js';
import { openZoom } from './zoom.controller.js';
import { current, go } from './router.controller.js';
import { state } from '../models/state.js';
import { maxVerificado } from '../models/islas.model.js';
import { num } from '../models/config.model.js';

let qt = 'cont', items = [];
/* rango del handheld: ancho = hasta − desde (10000 a 10005 → 5); parte en la base NEX del día hasta que se edite */
let rAncho = 5, rTocado = false;

function rangoDelDia() {
  if (rTocado) return;
  const b = num('sNum', 10000); qrView.setRango(b, b + rAncho);
}

function moverRango(dir) {
  const { rDe, rSalto } = qrView.form(), de = rDe + dir * rSalto;
  if (de < 1) { toast('No hay un rango anterior'); return; }
  rTocado = true; $('#qQ').value = '';
  qrView.setRango(de, de + rAncho); generar();
}

/* cambio de rango desde el visor: mueve el mismo formulario, así al cerrar queda en el rango que se veía */
const rangoZoom = {
  vecinos() {
    const { rDe, rHa, rSalto } = qrView.form(), t = de => de > 0 ? `${de} a ${de + rHa - rDe}` : '';
    return { ant: t(rDe - rSalto), sig: t(rDe + rSalto) };
  },
  mover(dir) { moverRango(dir); return items; },
};

/* arma las etiquetas del tipo elegido y su texto de ayuda */
function generar() {
  const f = qrView.form(), fac = f.fac || DEFAULT_FAC, q = $('#qQ').value.trim();
  let info;
  $('#qQX').hidden = !q;
  if (q) {
    /* búsqueda puntual: cualquier contenedor o saca de los catálogos, sin importar el tipo ni el rango */
    items = E.buscarEtiquetas(q).map(x => x.kind === 'cont' ? x : { ...x, fac });
    const qd = /[{:]/.test(q) ? 'el QR leído' : `<b>${esc(q)}</b>`;
    info = items.length
      ? `${items.length} resultado${plural(items.length)} para ${qd}. Borra la búsqueda para volver a la lista.`
      : `<span style="color:var(--red)">No encontré ${qd} entre lo registrado y verificado.</span> Prueba con A15, 10.500, DC 515 o un ID.`;
  } else if (qt === 'cont') {
    const r = E.itemsContenedor({ L: f.L, de: f.de, ha: f.ha, fac }); items = r.items;
    info = r.o ? (r.max ? `Isla <b>${esc(f.L)}</b>: QR hasta <b>${esc(f.L)}${r.max}</b>, el último verificado. En esta lista: <b>${items.filter(x => x.ver).length} verificados</b> y <b>${items.filter(x => !x.ver).length} calculados</b> (placa blanca con marco a franjas). Verifica más en Islas y se actualizan solos.`
      : `<span style="color:var(--red)">La isla ${esc(f.L)} no tiene contenedores verificados.</span> Escanea sus etiquetas en Islas → Verificar.`) : 'No hay islas en el catálogo: registra una en la pestaña Islas.';
  } else if (qt === 'nex') {
    const r = E.itemsNex({ de: f.nDe, cant: f.nCant, salto: f.nSalto, fac }); items = r.items;
    info = r.miss.length ? `<span style="color:var(--red)">Falta registrar la serie NEX de ${esc(r.miss.join(', '))} en Sacas.</span>` : `${items.length} etiquetas NEX. Formato supuesto: assignment = número de la saca.`;
  } else if (qt === 'cus') {
    const r = E.itemsCustom({ raw: f.raw, porLinea: f.porLinea, titulo: f.titulo }); items = r.items;
    info = r.vacio ? 'Escribe o escanea un texto: cada QR se arma al tiro.'
      : `${items.length} QR personalizado${plural(items.length)}.` + (r.largos ? ` <span style="color:var(--red)">${r.largos} texto${plural(r.largos)} muy largo${plural(r.largos)} (máx. 1.200 caracteres).</span>` : '');
  } else if (qt === 'rng') {
    const r = E.itemsRango({ de: f.rDe, ha: f.rHa }), sig = f.rDe + f.rSalto; items = r.items;
    info = r.ok ? `Escanea <b>DESDE</b> y luego <b>HASTA</b>: son <b>${r.cant}</b> etiqueta${plural(r.cant)}, de ${f.rDe} a ${f.rHa}. Siguiente rango: <b>${sig} a ${sig + f.rHa - f.rDe}</b>.`
      : '<span style="color:var(--red)">Revisa el rango:</span> «Hasta» debe ser igual o mayor que «Desde».';
  } else {
    const r = E.itemsDc({ sel: f.sel, fac }); items = r.items;
    info = r.total ? `${items.length} etiquetas DC.` : 'No hay DC registrados: agrégalos en la pestaña Sacas.';
  }
  qrView.setInfo(info);
  qrView.renderList(items);
}

async function guardar(name, canvas) {
  toast(await saveFile(name, await canvasToBlob(canvas), 'image/png') ? 'Descargada' : 'No se pudo descargar');
}

/* hoja con todas las etiquetas en columnas, lista para imprimir */
function descargarTodas() {
  if (!items.length) { toast('No hay etiquetas'); return; }
  const k0 = items[0].kind, sk = k0 !== 'cont';
  const cols = Math.min(items.length, k0 === 'dc' ? 4 : sk ? 3 : 2);
  const w = k0 === 'custom' ? 680 : k0 === 'dc' ? 520 : sk ? 760 : 1200;
  const h = k0 === 'custom' ? 860 : k0 === 'dc' ? 760 : sk ? 420 : 340;
  const gap = 40, rows = Math.ceil(items.length / cols), c = document.createElement('canvas');
  c.width = cols * w + (cols + 1) * gap; c.height = rows * h + (rows + 1) * gap;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  items.forEach((x, i) => g.drawImage(qPrint(x), gap + (i % cols) * (w + gap), gap + Math.floor(i / cols) * (h + gap)));
  const t = qt === 'cont' ? 'Contenedores ' + $('#qIsla').value : qt === 'nex' ? 'Sacas NEX' : qt === 'cus' ? 'Custom' : qt === 'rng' ? items.map(x => x.text).join(' a ') : 'Sacas DC';
  guardar(`Etiquetas QR ${t}.png`, c);
}

/* abre el generador ya configurado desde un catálogo. ref: 'cont:G' | 'nex:10000' | 'dc' */
export function abrirGenerador(ref) {
  const [t, a] = ref.split(':');
  qt = t; qrView.setTipo(t);
  qrView.fillSelects();
  if (t === 'cont' && state.cat[a]) {
    $('#qIsla').value = a; $('#qFac').dataset.touched = $('#qHa').dataset.touched = ''; $('#qDe').value = 1; qrView.fillSelects();
  }
  if (t === 'nex') { $('#qNDe').value = a; $('#qNCa').value = 10; $('#qNSt').value = num('sNStep', 100); }
  if (t === 'dc') [...$('#qDcs').options].forEach(o => { o.selected = false; });
  if (current() === 'qr') generar(); else go('qr');
}

/* refresca selects y, si la pestaña está abierta, las etiquetas */
export function refresh() { qrView.fillSelects(); if (current() === 'qr') generar(); }

export function init() {
  $$('[data-qt]').forEach(b => b.addEventListener('click', () => { qt = b.dataset.qt; $('#qQ').value = ''; qrView.setTipo(qt); generar(); }));
  let tq;
  $('#qQ').addEventListener('input', () => { clearTimeout(tq); tq = setTimeout(generar, 150); });
  $('#qQ').addEventListener('keydown', e => {
    if (e.key === 'Escape') { $('#qQ').value = ''; generar(); }
    if (e.key === 'Enter') { e.preventDefault(); clearTimeout(tq); generar(); if (items.length === 1) openZoom(items[0]); }
  });
  $('#qQX').addEventListener('click', () => { $('#qQ').value = ''; generar(); $('#qQ').focus(); });
  ['#qIsla', '#qDe', '#qHa', '#qNDe', '#qNCa', '#qNSt', '#qDcs', '#qFac'].forEach(id =>
    $(id).addEventListener(id === '#qIsla' || id === '#qDcs' ? 'change' : 'input', () => {
      if (id === '#qFac') $('#qFac').dataset.touched = 1;
      if (id === '#qHa') { const o = state.cat[$('#qIsla').value]; $('#qHa').dataset.touched = o && +$('#qHa').value < maxVerificado(o) ? 1 : ''; }
      if (id === '#qIsla') { $('#qFac').dataset.touched = $('#qHa').dataset.touched = ''; qrView.fillSelects(); }
      generar();
    }));
  /* al cambiar «Desde», «Hasta» lo sigue con el mismo ancho */
  $('#qRDe').addEventListener('input', () => { rTocado = true; const de = +$('#qRDe').value; if (de > 0) $('#qRHa').value = de + rAncho; generar(); });
  $('#qRHa').addEventListener('input', () => { rTocado = true; const { rDe, rHa } = qrView.form(); if (rDe > 0 && rHa >= rDe) rAncho = rHa - rDe; generar(); });
  $('#qRSt').addEventListener('input', generar);
  $('#qRPrev').addEventListener('click', () => moverRango(-1));
  $('#qRNext').addEventListener('click', () => moverRango(1));
  let t;
  ['#qCX', '#qCT'].forEach(id => $(id).addEventListener('input', () => { clearTimeout(t); t = setTimeout(generar, 250); }));
  $('#qCL').addEventListener('change', generar);
  $('#qCC').addEventListener('click', () => { $('#qCX').value = ''; $('#qCT').value = ''; generar(); $('#qCX').focus(); });
  $('#qCF').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (f.size > 200000) { toast('El archivo es muy grande'); return; }
    const txt = await f.text();
    $('#qCX').value = txt;
    if (!$('#qCT').value) $('#qCT').value = f.name.replace(/\.txt$/i, '').slice(0, 40);
    if (txt.includes('\n')) $('#qCL').checked = true;
    generar(); toast('Archivo cargado');
  });
  $('#qList').addEventListener('click', e => {
    const cv = e.target.closest('canvas[data-zi]'); if (cv) { const x = items[+cv.dataset.zi]; return openZoom(x, items, x.rango ? rangoZoom : null); }
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.qc) copy(E.qPayload(items[+b.dataset.qc]), 'Texto del QR copiado');
    if (b.dataset.qd) { const x = items[+b.dataset.qd]; guardar(`QR ${x.label.replace(/[^A-Za-z0-9 ._-]/g, '')}.png`, qPrint(x)); }
  });
  $('#qCopy').addEventListener('click', () => {
    if (!items.length) { toast('No hay etiquetas'); return; }
    copy(items.map(E.qPayload).join('\n'), items.length + ' textos copiados');
  });
  $('#qSheet').addEventListener('click', descargarTodas);

  on('etiquetas:refresh', refresh);
  on('route', v => { if (v === 'qr') { qrView.fillSelects(); rangoDelDia(); generar(); } });
  /* las fuentes afectan el dibujo del canvas; la librería QR se carga con defer */
  if (document.fonts) document.fonts.ready.then(() => { if (current() === 'qr') generar(); });
  addEventListener('load', () => { if (current() === 'qr') generar(); });
  /* al pasar de escritorio a móvil (o al girar la pantalla) cambian los dibujos */
  matchMedia('(max-width: 700px)').addEventListener('change', () => { if (current() === 'qr') generar(); });
}
