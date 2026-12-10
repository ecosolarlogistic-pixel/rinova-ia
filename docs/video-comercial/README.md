# Video comercial «Nosotros»

Video de venta de 1:11 con todos los servicios de RINOVAIA: arquitectura, ingeniería, control de obra,
administración, fachada desde foto, planos, render 3D, recorrido virtual, energía solar, AutoCAD,
presupuesto, bitácora, RINOVAIA AI, red de distribuidores, planes y llamada a cotizar.

- Voz: Creative Claw · ElevenLabs v4, «Ramón el Locutor» (locutor mexicano). Música: Lyria 3.5, instrumental.
- Subtítulos palabra por palabra integrados en la imagen (sirven con el sonido apagado en redes).
- Todo se sirve desde el propio hosting: `sitio/assets/video/` (no depende del servidor de Creative Claw).

| Archivo | Uso |
|---|---|
| `sitio/assets/video/rinovaia-comercial.mp4` | 1280×720, landing en PC/tablet (~6 MB) |
| `sitio/assets/video/rinovaia-comercial-vertical.mp4` | 720×1280, landing en celular vertical (~6 MB) |
| `portada-comercial*.jpg` | portadas |

Versiones 1080p para redes (horizontal 1920×1080 y vertical 1080×1920 para Reels/TikTok/Shorts) se entregan
aparte, no se publican en el sitio.

En la landing (`sitio/index.html`): botón **Nosotros** en el menú, en el menú del celular y en el hero (abre una
ventana a pantalla completa), y la sección `#nosotros` con el video embebido. Código: `assets/js/nosotros.js`
y `assets/css/nosotros.css`. No descarga nada hasta que se presiona Reproducir.

## Regenerar
`composicion.html` es la animación (escenas por segundo de la voz, `tiempos-voz.txt`). Pon las imágenes en
`img/`, las fuentes junto al HTML, reemplaza `__PHRASES__` y renderiza con `node render.js h salida.mp4 30`
(o `v` para vertical); luego mezcla voz + música con ffmpeg. Sube `VER` en `nosotros.js` al cambiar el video.
