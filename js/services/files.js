/* Descarga de archivos: dentro de Claude usa su descargador; en el navegador, un <a download>. */
export async function saveFile(name, data, type) {
  const dl = window.claude && await window.claude.use('downloads').catch(() => null);
  if (dl) {
    try { await dl.save({ filename: name, data }); return true; }
    catch (e) { if (e && e.code === 'declined') return false; }
  }
  try {
    const blob = data instanceof Blob ? data : new Blob([data], { type: type || 'application/octet-stream' });
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = name; a.style.display = 'none';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
    return true;
  } catch (e) { console.warn(e); return false; }
}
export const canvasToBlob = c => new Promise(r => c.toBlob(r, 'image/png'));
