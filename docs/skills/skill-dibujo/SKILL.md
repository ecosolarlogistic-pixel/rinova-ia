---
name: skill-dibujo
description: Agrega a una web el botón «Crear boceto» con un editor de planos tipo AutoCAD (muros, curvas, puertas, ventanas, capas, escalas) que exporta PDF, DXF, PNG y SVG.
---

# Skill dibujo: boceto CAD en el navegador

Un botón **Crear boceto** abre una ventana a pantalla completa para dibujar un plano a escala, sin servidor,
sin librerías y sin clave. JavaScript y SVG puros; funciona en computadora, tableta y celular.

## Archivos

| Archivo | Qué es |
|---|---|
| `boceto-motor.js` | Motor sin interfaz: geometría, capas, bloques, lámina, PDF y conversión a distribución (`window.BocetoMotor`, también Node) |
| `boceto.js` | La ventana de dibujo (`window.BocetoCAD`) |
| `boceto.css` | Estilos de la ventana, escritorio y celular |
| `svg-multiformato.js` | Convierte el SVG a DXF 1:1 en metros (`window.RinovaMultiformato`), opcional |
| `boceto-app.js` | Ejemplo real de integración con un proyecto (RINOVAIA) |
| `demo.html` | Página mínima: ábrela en el navegador y dibuja |

Vienen en `assets/` junto a este archivo (en el .zip). Si esa carpeta no está, tómalos del repositorio
`rinova-ia`: `sitio/assets/js/` y `sitio/assets/css/`. **No reescribas el editor desde cero.** Si no hay acceso a
ninguna de las dos fuentes, pide el .zip a la persona.

## Instalar en una web

1. Copia los archivos y cárgalos en este orden: `svg-multiformato.js`, `boceto-motor.js`, `boceto.js`.
2. Pon el botón donde lo pidan y ábrelo así:

```html
<link rel="stylesheet" href="boceto.css">
<button type="button" id="crearBoceto">Crear boceto</button>
<script src="svg-multiformato.js"></script>
<script src="boceto-motor.js"></script>
<script src="boceto.js"></script>
<script>
  var guardado = JSON.parse(localStorage.getItem('boceto') || 'null');
  document.getElementById('crearBoceto').addEventListener('click', function () {
    BocetoCAD.abrir({
      doc: guardado,                       // null = boceto nuevo
      titulo: 'Casa Valle',
      logo: 'logo.svg',                    // opcional
      meta: { proyecto: 'Casa Valle' },    // datos del cuadro de la lámina
      textoUsar: 'Usar este plano',
      alGuardar: function (doc) { guardado = doc; localStorage.setItem('boceto', JSON.stringify(doc)); },
      alUsar: function (doc) {             // devuelve { error: '…' } para no cerrar la ventana
        var r = BocetoMotor.aDistribucion(doc); if (r.error) return r;
        guardado = doc; console.log(r.sk); return { ok: true };
      },
      aDxf: function (svg) { return RinovaMultiformato.svgToDxf(svg).bytes; }
    });
  });
</script>
```

3. Si la web usa service worker, agrega los archivos a la precarga y sube la versión.
4. Guarda el documento donde viva el proyecto (columna `jsonb`, por ejemplo). Es JSON puro y al abrirlo se
   valida solo con `sanear`, así que un dato dañado no rompe la ventana.

## Qué puede hacer la persona

- **Dibujo:** línea, polilínea, rectángulo, círculo, arco por tres puntos y curva suave.
- **Construcción:** muro con espesor, cuarto, muro curvo, puertas (abatible, doble, corrediza, portón, vano) y
  ventanas que se pegan al muro, lo recortan y se mueven con él.
- **Edición:** mover, copiar, girar, espejo, desfase, recortar, borrar, deshacer y rehacer.
- **Anotación:** espacios con área neta automática, textos, cotas y «Acotar todos los muros».
- **Capas** (visible, bloqueada, color, nuevas): arquitectura, estructura, eléctrica, hidrosanitaria, IT (red, WiFi
  y CCTV), solar, y marketing y señalización, cada una con sus bloques.
- **Precisión:** rejilla, orto, referencia a objetos y línea de comandos.
- **Escalas** de 1:10 a 1:500 y hojas Carta, A4, Doble carta, A3, A2, Arch D y A1, con cuadro de datos y escala gráfica.

| Comando | Herramienta | Comando | Herramienta |
|---|---|---|---|
| `L` `PL` `REC` | Línea, polilínea, rectángulo | `P` `V` `I` | Puerta, ventana, bloque |
| `C` `A` `SPL` | Círculo, arco, curva | `ES` `T` `CO` `DI` | Espacio, texto, cota, medir |
| `MU` `CU` `MC` | Muro, cuarto, muro curvo | `M` `CP` `RO` `MI` `O` `TR` `E` | Mover, copiar, girar, espejo, desfase, recortar, borrar |

Coordenadas: `#x,y` absoluta, `4,3` o `@4,3` relativa, `@4<90` polar, y un número solo es la distancia hacia el
cursor. En lo que se escribe, **Y crece hacia arriba**.

## Documento

Metros, con **Y hacia abajo** (abajo = calle). `doc = { v, esc, hoja, meta, capas, capa, niveles, ents }`. Los tipos
de `ents` están descritos en la cabecera de `boceto-motor.js`.

`aDistribucion(doc)` devuelve `{ sk: { W, D, levels: [{ rooms, doors, wins }] }, avisos, sinNombre }` para alimentar
un generador de planos, o `{ error }` si no hay cuartos cerrados.

## Personalizar

- Colores de la ventana: variables `--b0 --b1 --b2 --ln --tx --mu --or` en `dialog.bo`.
- Capas y bloques: `CAPAS` y `BLOQUES` en `boceto-motor.js`. Conserva ids de capa en mayúsculas y sin acentos: son los del DXF.
- Todo texto de la persona pasa por `esc()` antes de llegar al HTML. Mantenlo así.

## Límites que hay que decir

- Entrega DXF, no DWG: AutoCAD lo abre y lo guarda como DWG.
- Al pasar a distribución, los muros inclinados y curvos se aproximan a rectos. El boceto y sus archivos los conservan.
- Es un boceto: un profesional responsable debe revisar y firmar el plano ejecutivo.

## Verificar antes de entregar

1. Abre la ventana, dibuja un cuarto `CU` con `#0,0` y `4,3`, una puerta y una ventana. El espacio debe marcar 10.97 m².
2. Mueve un muro: la puerta va con él. Deshaz y rehaz.
3. Oprime Esc dos veces: la ventana sigue abierta.
4. Guarda, recarga la página y reabre: el dibujo está completo.
5. Exporta los cuatro formatos. En el DXF una pared de 4 m mide 4.00 y cada capa conserva su nombre.
6. Repite en un celular de 390 px: dibujar con un dedo, acercar con dos y abrir «Capas y bloques», sin desborde horizontal.
