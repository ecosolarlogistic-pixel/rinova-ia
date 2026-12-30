# Videos comerciales para redes

Tres comerciales hechos con las funciones 3D reales de la plataforma. Se ven, se descargan y se publican desde
**Portal › Dirección › Videos comerciales** (`sitio/assets/js/videos-comerciales.js`; archivos en `sitio/assets/comerciales/`).

| Clave | Comercial | Dura |
|---|---|---|
| v1 | La plataforma (`plataforma-*`) | 36 s |
| v2 | Crear boceto (`crear-boceto-*`) | 43 s |
| v3 | Crear fraccionamiento (`crear-fraccionamiento-*`) | 40 s |

Cada uno sale en `vertical` 1080×1920, `muro` 1080×1350 (recorte del vertical) y `horizontal` 1920×1080, con su portada `.jpg`.

## Cómo se producen

Necesitan Node con `playwright` y `ffmpeg`. Los archivos de trabajo van en la carpeta `TMP_VIDEO` (por omisión `../trabajo`, fuera del repositorio).

1. **Fondo 3D**, cuadro por cuadro a 30 por segundo, con los motores del sitio y la sesión de ejemplo de `manual-video/mock.js`:
   `node toma-casa.js v1|v2 1080x1920` y `node toma-fraccionamiento.js 1080x1920` (repetir con `1920x1080`).
   Con tres números más (desde, hasta, paso) se graba solo un tramo o una muestra.
2. **Láminas y datos reales** (planos, cuadro de áreas y partidas del presupuesto): `node laminas.js`.
3. **Composición y audio**: `node monta.js v1|v2|v3 v|c|h` escribe `salida/`. `node monta.js v1 v prueba` guarda un cuadro por segundo para revisar.
4. **Versión para el sitio y portadas**: `bash publica.sh`.

| Archivo | Qué hace |
|---|---|
| `escena.js`, `control.js` | abren la plataforma y toman el control del reloj y de las cámaras |
| `casa3d.js`, `escenas-casa.js` | la casa en sus tres motores y la cámara de cada segundo de v1 y v2 |
| `toma-fraccionamiento.js` | la secuencia de v3: terreno, calles, lotes y casas |
| `composicion.js` | títulos, subtítulos por palabra, fichas y cierre de marca |
| `tiempos.json` | segundo en que se dice cada palabra |

La casa sale del boceto de muestra (`v/doc.json`, hecho con `video-boceto/prepara.js`) y el fraccionamiento, del ejemplo incluido en el módulo.
La voz, la música y los efectos se generaron con Creative Claw y están en `audio/` de la carpeta de trabajo.

En «Cambias una medida» (v1) el frente de la casa se ensancha en la escena para ilustrar el cambio; no es una grabación del formulario.

Al reemplazar un video hay que subir `VER` en `videos-comerciales.js`: la CDN guarda los archivos por dirección.

Prueba del apartado del portal: `node prueba-portal.js` (menú por rol, los 9 videos, descarga, copiar, compartir y celular).
