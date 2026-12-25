/* Constantes de negocio y valores por defecto */
export const DIAS = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
/* color por día de la serie NEX (índice = n.º / 10.000) */
export const DCOL = ['#555', '#2563eb', '#16a34a', '#ea580c', '#7c3aed', '#dc2626', '#0891b2'];
export const DCGRIS = '#475569'; // DC: gris pizarra, distinto de los seis días y del rojo de error

export const NEX_MIN = 10000;
export const NEX_MAX = 70000; // exclusivo
export const MAX_SACAS = 3;
export const DEFAULT_FAC = 'STM1';

/* Campos de numeración (Ajustes + día). Cada uno tiene un <input>/<select> con el mismo id. */
export const CFG_FIELDS = ['cic', 'cStep', 'dia', 'diaF', 'sNum', 'sNStep', 'sId', 'sStep', 'dNum', 'dNStep', 'dId', 'dStep'];
export const CFG_DEFAULTS = {
  cic: 'AM1', cStep: '7', dia: '1', diaF: '', sNum: '10000',
  sNStep: '100', sId: '100', sStep: '7',
  dNum: '515', dNStep: '1', dId: '1', dStep: '7',
};

/* Contenedor: LETRA + número + _ + ciclo, p. ej. G5_AM1 */
export const NM = /^([A-Z]+)(\d+)_([A-Z0-9]+)$/;

export const VIEWS = ['programar', 'planilla', 'islas', 'sacas', 'qr', 'ajustes'];

export const HEAD = 'Isla\tRuta\tRuta madre\tContenedor\tID contenedor\tTipo\tN.º saca\tID saca';
export const BACKUP_APP = 'rutas-y-sacas';
export const JSQR_URL = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js';
/* días sin descargar un respaldo antes de recordarlo */
export const DIAS_RESPALDO = 7;
export const HTML2CANVAS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';

/* Ruta nueva: c contenedores, s NEX, d DC */
export const R = (c, s, d) => ({ c, s, d });
/* la app arranca sin islas: el usuario agrega las suyas */
export const DEFAULT_ISLAS = () => [];
