/* Persistencia local (localStorage). Todas las claves cuelgan de K para no chocar con otras apps. */
export const K = 'qrasigna.v5';
const key = s => s ? K + '.' + s : K;

export function read(s, fallback) {
  try { return JSON.parse(localStorage.getItem(key(s))) || fallback; } catch (e) { return fallback; }
}
export function write(s, value) {
  try { localStorage.setItem(key(s), JSON.stringify(value)); } catch (e) { /* cuota llena o modo privado */ }
}
export function readRaw(s) {
  try { return localStorage.getItem(key(s)); } catch (e) { return null; }
}
export function writeRaw(s, value) {
  try { localStorage.setItem(key(s), value); } catch (e) { /* idem */ }
}
export function remove(s) {
  try { localStorage.removeItem(key(s)); } catch (e) { /* idem */ }
}
