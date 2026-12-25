/* Bus de eventos mínimo: los modelos avisan cambios, los controladores reaccionan.
   Eventos usados:
   - 'changed' (qué)   → algo del modelo cambió: 'isl' | 'cfg' | 'cat' | 'scat' | 'dcs' | 'progs' | 'all'
   - 'toast' (texto)   → mensaje breve al usuario
   - 'pendiente' (pi, ri) → ir a la primera ruta sin asignar después de esa
   - 'sync' (texto, clase)  → estado de conexión con la base
   - 'saveState' (clave)    → estado de guardado de la programación */
const handlers = new Map();
export function on(ev, fn) {
  if (!handlers.has(ev)) handlers.set(ev, []);
  handlers.get(ev).push(fn);
}
export function emit(ev, ...args) {
  (handlers.get(ev) || []).forEach(fn => fn(...args));
}
