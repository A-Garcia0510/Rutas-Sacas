/* Adaptador de base de datos remota.
   Hoy usa el almacenamiento compartido de Claude (window.claude.use('db')), que solo existe
   cuando la página corre como artefacto de claude.ai. En GitHub Pages no hay base: la app
   trabaja solo con localStorage y todas estas funciones quedan en no-op.
   Para conectar otro backend (Firebase, Supabase, API propia…) basta con reimplementar
   este archivo manteniendo la misma interfaz: doc(path).set/delete/onSnapshot y collection(). */
let db = null;

export async function connect() {
  try { db = window.claude ? await window.claude.use('db') : null; } catch (e) { db = null; }
  return db;
}
export const online = () => !!db;
export const set = (path, data) => db ? db.doc(path).set(data) : Promise.resolve();
export const del = path => db ? db.doc(path).delete() : Promise.resolve();
export const onDoc = (path, ok, err) => db.doc(path).onSnapshot(ok, err);
export function onCollection(name, ok, err, { orderBy, limit } = {}) {
  let q = db.collection(name);
  if (orderBy) q = q.orderBy(orderBy[0], orderBy[1]);
  if (limit) q = q.limit(limit);
  return q.onSnapshot(ok, err);
}
