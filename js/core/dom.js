/* Utilidades de DOM y de interfaz compartidas por todas las vistas */
export const $ = s => document.querySelector(s);
export const $$ = s => [...document.querySelectorAll(s)];

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const nf = new Intl.NumberFormat('es-CL');
export const plural = (n, s = 's') => n === 1 ? '' : s;
export const reducedMotion = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

/* alto de la cabecera cuando queda fija arriba (en móvil se va con la página: 0) */
export const altoCabecera = () => { const h = $('#top'); return getComputedStyle(h).position === 'sticky' ? h.offsetHeight : 0; };

let toastT;
export function toast(t) {
  const e = $('#toast');
  e.textContent = t;
  e.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => e.classList.remove('on'), 1400);
}

export async function copy(t, msg) {
  try { await navigator.clipboard.writeText(t); toast(msg); }
  catch (e) {
    const a = document.createElement('textarea');
    a.value = t; document.body.append(a); a.select();
    try { document.execCommand('copy'); toast(msg); } catch (_) { toast('No se pudo copiar'); }
    a.remove();
  }
}

export function loadScript(src) {
  return new Promise((ok, ko) => {
    const sc = document.createElement('script');
    sc.src = src; sc.onload = ok; sc.onerror = ko;
    document.head.appendChild(sc);
  });
}

/* Botón de confirmación en dos clics: el primero arma, el segundo ejecuta */
export function confirmClick(b, armedText, ms, restore) {
  if (b.dataset.sure === '1') return true;
  b.dataset.sure = '1'; b.textContent = armedText;
  setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; restore(b); } }, ms);
  return false;
}
