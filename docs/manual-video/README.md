# Manual de uso en video

Botón **Manual de uso** en el encabezado de *Mi panel* (`sitio/interno.html`). Abre una ventana a pantalla
completa con 8 temas (2½ min) narrados en español por una voz de hombre (Creative Claw · ElevenLabs v4,
voz «Enrique M. Nieto», acento mexicano) y subtítulos sincronizados.

- Reproductor: `sitio/assets/js/manual-uso.js` y `sitio/assets/css/manual-uso.css`. No descarga nada hasta que se abre.
- Videos: `sitio/assets/manual/escena-1..8.mp4` y `portada.jpg` (1280×720, ~3.5 MB en total).
- Voz: se sirve desde el CDN de Creative Claw (URL por escena en `manual-uso.js`). Si un día se copian los
  MP3 a `sitio/assets/manual/voz-N.mp3`, pon `local: true` en cada escena. Sin voz, usa la del navegador.
- El service worker deja pasar video y audio directo a la red (piden por rangos).

## Regrabar (método de la skill «capacitación en video»)
1. Cambia el texto en `guion-texto.json`, genera las voces y arma `tiempos.json` (inicio de cada palabra).
2. Ajusta los segundos de cada acción en `guion.js` (cada acción ocurre cuando la voz nombra el botón).
3. Sirve `sitio/` en `127.0.0.1:8765` con soporte Range y graba con `grabador.js configA.json` (temas 1–7)
   y `configB.json` (tema 8, aparte porque el recorrido virtual satura el navegador sin GPU).
   `mock.js` sustituye a Supabase con datos de ejemplo.
4. Corta con `cortar.py`, copia los MP4 y sube `VERSION` en `manual-uso.js`.
