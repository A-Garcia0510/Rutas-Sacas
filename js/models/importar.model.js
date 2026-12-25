/* Importación de las islas del día desde un CSV de Excel. No toca el estado: solo lee, valida y arma las islas
   (las aplica programacion.model → importarIslas).
   Una fila por ruta. El orden de las columnas da igual: se reconocen por su título.
   Para adaptarse a otro archivo basta con agregar sus títulos en COLUMNAS (sin tildes, espacios ni signos). */
import { MAX_SACAS } from '../config/constants.js';
import { normL } from './islas.model.js';

const COLUMNAS = {
  isla: ['isla', 'islas', 'letra', 'letraisla'],
  ruta: ['ruta', 'nruta', 'noruta', 'nderuta', 'numeroruta', 'numeroderuta'],
  c: ['contenedores', 'cont', 'ncontenedores', 'nocontenedores', 'cantcontenedores', 'cantidadcontenedores', 'cantidaddecontenedores', 'totalcontenedores'],
  ini: ['desde', 'inicio', 'primercontenedor', 'contenedorinicial'],
  tn: ['nex', 'sacasnex', 'totalnex', 'cantidadnex'],
  td: ['dc', 'sacasdc', 'totaldc', 'cantidaddc'],
};
const NUMEROS = { c: ['Contenedores', 0], ini: ['Desde', 1], tn: ['NEX', 0], td: ['DC', 0] };   // [título, mínimo]
const FILAS_TITULO = 10;   // los títulos pueden venir después de un encabezado del archivo

/* con «;» y BOM: así Excel en español lo abre en columnas y con las tildes bien */
export const PLANTILLA = '\ufeff' + ['Isla;Ruta;Contenedores;Desde;NEX;DC', 'A;1;5;;12;2', 'A;2;4;;10;0', 'B;1;6;;15;1'].join('\r\n') + '\r\n';

const clave = s => String(s).normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');

/* Excel guarda el CSV en UTF-8 o en Windows-1252 según la opción elegida, y el «Texto Unicode» en UTF-16 */
export function decodificar(buf) {
  const b = new Uint8Array(buf);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); }
  catch (_) { return new TextDecoder('windows-1252').decode(b); }
}

/* texto → [{ n: línea del archivo, v: [celdas] }]; respeta comillas, con separadores o saltos adentro */
function filas(txt, sep) {
  const out = []; let v = [], x = '', q = false, linea = 1, ini = 1;
  const cerrar = () => { v.push(x.trim()); if (v.some(Boolean)) out.push({ n: ini, v }); v = []; x = ''; };
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (ch === '\n') linea++;
    if (q) {
      if (ch !== '"') x += ch;
      else if (txt[i + 1] === '"') { x += '"'; i++; }
      else q = false;
    } else if (ch === '"' && !x.trim()) { q = true; x = ''; }
    else if (ch === sep) { v.push(x.trim()); x = ''; }
    else if (ch === '\n') { cerrar(); ini = linea; }
    else x += ch;
  }
  cerrar();
  return out;
}

/* busca la fila de títulos: { i, col: { isla: 0, … }, ignoradas } o null */
function titulos(fs) {
  for (let i = 0; i < Math.min(fs.length, FILAS_TITULO); i++) {
    const col = {}, ignoradas = [];
    fs[i].v.forEach((t, k) => {
      const f = Object.keys(COLUMNAS).find(c => COLUMNAS[c].includes(clave(t)));
      if (f && col[f] == null) col[f] = k; else if (t) ignoradas.push(t);
    });
    if (col.isla != null) return { i, col, ignoradas };
  }
  return null;
}

/* devuelve { error } o { islas: [{ l, r: [{ c, ini, tn, td }] }], omitidas, avisos, ignoradas } */
export function leerCSV(txt) {
  txt = txt.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n').replace(/^sep=.\n/i, '');
  /* separador: el que deja reconocer más columnas */
  let mejor = null;
  for (const sep of [';', ',', '\t']) {
    const fs = filas(txt, sep), t = titulos(fs);
    if (t && (!mejor || Object.keys(t.col).length > Object.keys(mejor.t.col).length)) mejor = { fs, t };
  }
  if (!mejor) return { error: 'No encontré la columna «Isla». La primera fila debe traer los títulos: Isla, Ruta, Contenedores, Desde, NEX y DC.' };

  const { fs, t: { i, col, ignoradas } } = mejor, porIsla = new Map(), omitidas = [], avisos = [];
  let ultima = '';
  for (const { n, v } of fs.slice(i + 1)) {
    const celda = f => col[f] == null ? '' : v[col[f]] || '';
    const omitir = motivo => omitidas.push(`Fila ${n}: ${motivo}`);
    if (!Object.keys(col).some(celda)) continue;
    /* celdas combinadas en Excel: la isla solo viene en su primera ruta */
    const escrita = celda('isla');
    if (!escrita && !(ultima && celda('ruta'))) { omitir('sin isla'); continue; }
    const L = escrita ? normL(escrita).replace(/^ISLA\s+/, '') : ultima;
    if (!/^[A-Z]{1,3}$/.test(L)) { ultima = ''; omitir(`isla «${escrita}» no válida (1 a 3 letras)`); continue; }
    ultima = L;

    const rt = /^(?:ruta|r)?\s*0*([1-9]\d?)$/i.exec(celda('ruta'));
    if (celda('ruta') && !rt) { omitir(`ruta «${celda('ruta')}» no válida`); continue; }
    const r = {}; let mal = '';
    for (const [f, [titulo, min]] of Object.entries(NUMEROS)) {
      const x = celda(f); if (!x) continue;
      if (!/^\d{1,2}$/.test(x) || +x < min) { mal = `${titulo} «${x}» debe ser un entero de ${min} a 99`; break; }
      r[f] = +x;
    }
    if (mal) { omitir(mal); continue; }
    r.c ??= 1;   // igual que al agregar una ruta a mano

    const rs = porIsla.get(L) || [], num = rt ? +rt[1] : Math.max(0, ...rs.map(x => x.num)) + 1;
    if (rs.some(x => x.num === num)) { omitir(`la ruta ${num} de ${L} está repetida`); continue; }
    rs.push({ num, r }); porIsla.set(L, rs);
  }
  if (!porIsla.size) return { error: 'No hay ninguna fila válida para importar.' + (omitidas.length ? ' ' + omitidas.slice(0, 3).join('; ') + '.' : '') };

  const islas = [...porIsla].map(([l, rs]) => {
    rs.sort((a, b) => a.num - b.num);
    if (rs.some((x, k) => x.num !== k + 1)) avisos.push(rs.length === 1 ? `Isla ${l}: la ruta ${rs[0].num} quedará como ruta 1` : `Isla ${l}: las rutas ${rs.map(x => x.num).join(', ')} quedarán numeradas de 1 a ${rs.length}`);
    rs.forEach(({ r }, k) => {
      const s = (r.tn || 0) + (r.td || 0);
      if (s > r.c * MAX_SACAS) avisos.push(`${l} R${k + 1}: ${s} sacas no caben en ${r.c} contenedor${r.c === 1 ? '' : 'es'} (máx. ${MAX_SACAS} por contenedor)`);
    });
    return { l, r: rs.map(x => x.r) };
  });
  return { islas, omitidas, avisos, ignoradas };
}
