/* Marcas de "ya asignado / ya copiado" sobre IDs y nombres */
import { state, persist } from './state.js';

/* los IDs se copian y quedan marcados; nombres y n.º de saca alternan la marca */
export function toggleMark(key, isCopy) {
  if (isCopy) state.marks.add(key);
  else state.marks.has(key) ? state.marks.delete(key) : state.marks.add(key);
  persist.marks();
  return state.marks.has(key);
}
export const hasMark = key => state.marks.has(key);
export function clearMarks() { state.marks.clear(); persist.marks(); }
export function setMarks(list) { state.marks = new Set(list); persist.marks(); }
