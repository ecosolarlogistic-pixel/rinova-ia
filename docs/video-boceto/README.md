# Video de capacitación de «Crear boceto»

Construye paso a paso la «Casa estilo Mexicana» (proyecto RV-1011) con el editor real. Primero se graba la voz y
después la pantalla: cada clic cae en el segundo en que la narración lo nombra.

| Archivo | Qué es |
|---|---|
| `guion-texto.json` | Los 15 temas y lo que dice la voz |
| `tiempos.json` | Segundo de cada palabra. `tiempos.py` lo estima con los silencios del audio; si el generador entrega tiempos por palabra, usa esos |
| `casa.js` | La casa en metros: muros, puertas, ventanas, muebles, espacios, azotea e instalaciones |
| `prepara.js` | Dibuja la casa completa y guarda el avance al final de cada tema |
| `guion.js` | Qué hace el cursor en cada tema, por palabra |
| `grabador.js` | Graba un tema cuadro por cuadro con el reloj controlado |
| `fotos.js` | Imágenes de la casa terminada para la portada |
| `reusa.py` | Para regrabar solo algunos temas: toma del video publicado los que no cambian, sin volver a comprimirlos |
| `montar.py` | Acercamientos, cursor, rótulos, voz, música, subtítulos y los dos tamaños de video |

```bash
export NODE_PATH=$(npm root -g)       # Playwright
# /tmp/v/voz/v1.mp3 … v15.mp3 y musica.mp3 (no se guardan en el repositorio)
node prepara.js
node grabador.js 5 0 99 50            # ensayo: un cuadro cada 2 segundos
for n in $(seq 2 15); do node grabador.js $n; done
node fotos.js 3d; node fotos.js plantas; node fotos.js plano
for n in $(seq 1 15); do python3 montar.py escena $n; done
python3 montar.py une                 # escribe sitio/assets/capacitacion/ y los temas de boceto-video.js
```

Para cambiar solo algunos temas, corre `reusa.py` con los que se quedan igual y graba y monta únicamente los demás
(así se rehicieron 1, 10, 13, 14 y 15 cuando los paneles pasaron a ser el techo de la pérgola).

Al regrabar, sube `V` en `sitio/assets/js/boceto-video.js` para que nadie vea el video anterior. Los arquitectos
se citan como referencia de estilo; no participaron ni avalan el proyecto.
