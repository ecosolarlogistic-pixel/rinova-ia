# Video de capacitación de «Crear fraccionamiento»

Traza un clúster y después un fraccionamiento de tres clústers con el editor real, y cierra con el conjunto de
ejemplo. Primero se graba la voz y después la pantalla: cada clic cae en el segundo en que la narración lo nombra.

| Archivo | Qué es |
|---|---|
| `guion-texto.json` | Los 11 temas y lo que dice la voz |
| `tiempos.json` | Segundo de cada palabra; `tiempos.py` lo estima con los silencios del audio |
| `guion.js` | Estado del trazo al empezar cada tema y qué hace el cursor, por palabra |
| `cuenta.js` | Cuenta simulada en memoria, para guardar y traer casas sin tocar datos reales |
| `grabador.js` | Graba un tema cuadro por cuadro con el reloj controlado |
| `croquis.js` | Plano topográfico inventado que se sube y se calca en el tema 3 |
| `portada.js` | Imágenes de la portada y el cierre |
| `montar.py` | Acercamientos, cursor, rótulos, voz, música, subtítulos y los dos tamaños de video |

```bash
export NODE_PATH=$(npm root -g)       # Playwright
# /tmp/f/voz/v1.mp3 … v11.mp3 y musica.mp3 (no se guardan en el repositorio)
node croquis.js; node portada.js
node grabador.js 5 0 99 25            # ensayo: un cuadro por segundo
for n in $(seq 2 11); do node grabador.js $n 0 99 3; done   # el 9 (vista 3D) con paso 2
for n in $(seq 1 11); do python3 montar.py escena $n; done
python3 montar.py une                 # escribe sitio/assets/capacitacion/ y los temas de fracc-video.js
```

Al regrabar, sube `V` en `sitio/assets/js/fracc-video.js` para que nadie vea el video anterior. Los planos reales
que sirvieron de referencia no se guardan aquí: el ejemplo público va sin nombres, colindancias ni ubicación.
