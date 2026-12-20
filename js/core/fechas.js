const p2 = n => String(n).padStart(2, '0');
/* Marca del día usada para saber si el "día de programación" guardado es de hoy */
export const hoy = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
export const fechaISO = (d = new Date()) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
export const stamp = (d = new Date()) => fechaISO(d) + ' ' + p2(d.getHours()) + p2(d.getMinutes());
/* Lunes=1 … Sábado=6; el domingo cuenta como lunes */
export const diaSemana = () => { const w = new Date().getDay(); return w === 0 ? 1 : w; };
