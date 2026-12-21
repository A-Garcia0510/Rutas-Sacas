/* Adaptador de base de datos remota: Firebase Firestore con sesión anónima automática
   (cada navegador obtiene una sesión invisible; el usuario no tiene que iniciar sesión).
   El SDK se carga desde la CDN de Google (sin npm ni compilación), así GitHub Pages lo sirve tal cual.
   Si Firebase no responde (sin internet) la app trabaja solo con localStorage y estas funciones quedan en no-op.

   Firestore no acepta arrays dentro de arrays (p. ej. slots: [['N','D:515'], …]) ni valores undefined.
   Por eso cada documento se guarda así: los campos simples (texto, número, booleano) quedan tal cual
   —legibles en la consola de Firebase y ordenables, como ts— y los campos compuestos (objetos/arrays)
   van como JSON dentro del mapa _j. enc()/dec() lo hacen de forma transparente para el resto de la app. */
import { FIREBASE_CONFIG, FIREBASE_VERSION } from '../config/firebase.js';

const CDN = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/`;
let fs = null, db = null, au = null, auth = null, user = null;

/* ---------- codificación ---------- */
const simple = v => v === null || typeof v !== 'object';
function enc(o) {
  const out = {}, j = {};
  for (const [k, v] of Object.entries(o || {})) {
    if (v === undefined) continue;
    if (simple(v)) out[k] = v; else j[k] = JSON.stringify(v);
  }
  if (Object.keys(j).length) out._j = j;
  return out;
}
function dec(o) {
  if (!o) return o;
  const { _j, ...r } = o;
  if (_j) for (const [k, s] of Object.entries(_j)) { try { r[k] = JSON.parse(s); } catch (e) { /* campo dañado */ } }
  return r;
}
const wrapDoc = sn => ({ id: sn.id, exists: sn.exists(), data: () => dec(sn.data()), metadata: sn.metadata });
const wrapQuery = qs => ({ empty: qs.empty, metadata: qs.metadata, docs: qs.docs.map(wrapDoc) });

/* ---------- conexión y sesión ---------- */
export async function connect() {
  try {
    const [app, a, f] = await Promise.all([
      import(CDN + 'firebase-app.js'), import(CDN + 'firebase-auth.js'), import(CDN + 'firebase-firestore.js'),
    ]);
    const fa = app.getApps().length ? app.getApp() : app.initializeApp(FIREBASE_CONFIG);
    au = a; auth = a.getAuth(fa);
    await auth.authStateReady();
    if (!auth.currentUser) await a.signInAnonymously(auth);
    user = auth.currentUser;
    fs = f;
    db = f.initializeFirestore(fa, {
      ignoreUndefinedProperties: true,
      localCache: f.persistentLocalCache({ tabManager: f.persistentMultipleTabManager() }),
    });
  } catch (e) { console.warn('Firebase no disponible:', e); db = null; }
  return db;
}
export const online = () => !!db;
/* deja de escribir en la base (p. ej. antes de recargar la página) */
export const desconectar = () => { db = null; };

/* ---------- lectura / escritura ---------- */
export const set = (path, data) => db ? fs.setDoc(fs.doc(db, path), enc(data)) : Promise.resolve();
export const del = path => db ? fs.deleteDoc(fs.doc(db, path)) : Promise.resolve();

export const onDoc = (path, ok, err) =>
  fs.onSnapshot(fs.doc(db, path), { includeMetadataChanges: true }, sn => ok(wrapDoc(sn)), err);

export function onCollection(name, ok, err, { orderBy, limit } = {}) {
  const c = [];
  if (orderBy) c.push(fs.orderBy(orderBy[0], orderBy[1]));
  if (limit) c.push(fs.limit(limit));
  return fs.onSnapshot(fs.query(fs.collection(db, name), ...c), qs => ok(wrapQuery(qs)), err);
}
