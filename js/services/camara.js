/* Lectura de QR con la cámara. Usa el lector del navegador (BarcodeDetector) y, donde no existe
   (iPhone, Firefox), la librería jsQR, que se descarga solo la primera vez. */
import { loadScript } from '../core/dom.js';
import { JSQR_URL } from '../config/constants.js';

let turno = 0, stream = null;

async function crearLector() {
  if ('BarcodeDetector' in window) {
    try {
      if ((await BarcodeDetector.getSupportedFormats()).includes('qr_code')) {
        const d = new BarcodeDetector({ formats: ['qr_code'] });
        return async v => ((await d.detect(v))[0] || {}).rawValue || '';
      }
    } catch (_) { /* se usa jsQR */ }
  }
  if (!window.jsQR) await loadScript(JSQR_URL);
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  return async v => {
    const k = Math.min(1, 800 / Math.max(v.videoWidth, v.videoHeight));
    c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
    g.drawImage(v, 0, 0, c.width, c.height);
    const r = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'dontInvert' });
    return r ? r.data : '';
  };
}

const MOTIVO = {
  NotAllowedError: 'No hay permiso para usar la cámara. Actívalo en los ajustes del navegador para este sitio.',
  NotFoundError: 'Este equipo no tiene cámara.',
  NotReadableError: 'La cámara está ocupada por otra aplicación.',
};

/* muestra la cámara en el <video> y llama a onCodigo(texto) con cada QR. El mismo código no se repite
   mientras siga a la vista. Lanza Error con un mensaje para el usuario si no se puede abrir */
export async function iniciar(video, onCodigo) {
  detener();
  const t = ++turno;
  if (!navigator.mediaDevices) throw new Error('Este navegador no permite usar la cámara aquí.');
  let s, lector;
  try { s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 } } }); }
  catch (e) { throw new Error(MOTIVO[e.name] || 'No se pudo abrir la cámara.'); }
  if (t !== turno) { s.getTracks().forEach(x => x.stop()); return; }   // se cerró mientras pedía permiso
  stream = s;
  video.srcObject = s;
  try { lector = await crearLector(); }
  catch (_) { if (t === turno) detener(); throw new Error('No se pudo cargar el lector de QR. Revisa la conexión.'); }
  if (t !== turno) return;
  await video.play().catch(() => {});
  let ultimo = '', visto = 0;
  const ciclo = async () => {
    if (t !== turno) return;
    try {
      const txt = video.readyState >= 2 && video.videoWidth ? await lector(video) : '';
      if (t !== turno) return;
      if (txt) {
        const nuevo = txt !== ultimo || Date.now() - visto > 2000;
        ultimo = txt; visto = Date.now();
        if (nuevo) onCodigo(txt);
      }
    } catch (_) { /* cuadro ilegible: se intenta con el siguiente */ }
    setTimeout(ciclo, 120);
  };
  ciclo();
}

export function detener() {
  turno++;
  if (stream) stream.getTracks().forEach(x => x.stop());
  stream = null;
}
