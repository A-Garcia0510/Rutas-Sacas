# Rutas y Sacas

Herramienta web para programar la asignación diaria de islas, rutas, contenedores y sacas (NEX y DC), con catálogos de IDs, lector de QR, planilla imprimible y generador de etiquetas.

Es un sitio estático: HTML + CSS + JavaScript con módulos ES nativos. No hay build ni dependencias que instalar.

## Ejecutar en local

Los módulos ES no cargan si abres `index.html` con doble clic (`file://`). Hay que servirlo:

```bash
python3 -m http.server 8000
# abrir http://localhost:8000
```

## Publicar en GitHub Pages

1. Sube el repositorio a GitHub.
2. En **Settings → Pages**, elige *Deploy from a branch*, rama `main`, carpeta `/ (root)`.
3. Queda en `https://<usuario>.github.io/Rutas-Sacas/`.

Las rutas son relativas y la navegación usa `#hash`, así que funciona sin configuración extra. El archivo `.nojekyll` evita que GitHub procese el sitio con Jekyll.

> **Datos:** en GitHub Pages todo se guarda en el `localStorage` del navegador. Usa *Ajustes → Descargar respaldo* para no perder datos o para pasarlos a otro PC.

## Importar islas desde Excel

En *Programación → Importar CSV*. *Plantilla* descarga un ejemplo. Una fila por ruta, con títulos en la primera fila:

| Isla | Ruta | Contenedores | Desde | NEX | DC |
|------|------|--------------|-------|-----|----|
| A    | 1    | 5            |       | 12  | 2  |

Solo *Isla* es obligatoria. NEX y DC son los totales de la ruta; las sacas se agregan después. Acepta `;`, `,` o tabulación, y muestra una vista previa antes de guardar.

## Estructura (MVC)

```
index.html              Solo el marcado de las secciones
css/                    Estilos por sección (se cargan en este orden)
  base.css  header.css  programar.css  rutas.css  catalogos.css
  planilla.css  historial.css  qr.css  zoom.css  ajustes.css
js/
  main.js               Punto de entrada: inicia controladores y primer render
  config/constants.js   Constantes de negocio y valores por defecto
  core/                 Utilidades sin lógica de negocio
    dom.js              $, esc, toast, copy…
    bus.js              Bus de eventos (on / emit)
    storage.js          Lectura/escritura en localStorage
    fechas.js
  services/             Integraciones externas
    remote.js           Base de datos remota (hoy: la de Claude; en Pages queda desactivada)
    files.js            Descargas
    camara.js           Lectura de QR con la cámara del celular
  models/               Estado y reglas de negocio. No tocan el DOM.
    state.js            Estado central + persistencia local
    programacion.model.js  Cálculo de la planilla y edición de rutas/sacas
    config.model.js     Numeración y día
    islas.model.js      Catálogo de islas (IDs de contenedores)
    sacas.model.js      Series NEX y DC
    lector.model.js     Lectura de QR y registro en catálogos
    etiquetas.model.js  Datos de las etiquetas QR
    historial.model.js  Historial e índice de búsqueda
    backup.model.js     Respaldo y restauración
    importar.model.js   Importación de islas desde CSV
    export.model.js     Exportación a texto tabulado
    lecturas.model.js   Sacas ya escaneadas hoy (avance y marcado automático de rutas)
    marks.model.js      Marcas de "copiado / asignado"
  views/                Generan HTML o canvas a partir del estado
    *.view.js           Una por sección
    components.js       Piezas compartidas (celdas, botón QR, tablas)
    qr-canvas.js        Dibujo de etiquetas en <canvas>
  controllers/          Escuchan el DOM, llaman a los modelos
    render.controller.js  Agrupa los cambios y redibuja solo lo afectado
    router.controller.js  Navegación por #hash
    *.controller.js       Uno por sección
```

### Flujo

```
evento del DOM → controlador → modelo (cambia el estado y emite 'changed')
                                      ↓
                 render.controller (agrupa cambios) → vistas
```

Los modelos nunca tocan el DOM y las vistas nunca cambian el estado. Si mantienes esa regla, cada parte se puede cambiar sin romper las otras.

### Dónde hacer cambios

| Quiero…                                   | Archivo                                    |
|-------------------------------------------|--------------------------------------------|
| Cambiar cómo se numeran contenedores/sacas | `models/programacion.model.js` → `computePlan` |
| Cambiar el formato de los QR              | `models/lector.model.js`, `models/etiquetas.model.js` |
| Cambiar el diseño de una etiqueta         | `views/qr-canvas.js`                       |
| Conectar otra base de datos (Firebase, Supabase…) | `services/remote.js` (misma interfaz) |
| Agregar una sección nueva                 | `<section data-v="…">` en `index.html`, su vista y su controlador, y el nombre en `VIEWS` de `config/constants.js` |
| Adaptar la importación a otro CSV         | `models/importar.model.js` → `COLUMNAS`    |
| Valores por defecto                       | `config/constants.js`                      |
