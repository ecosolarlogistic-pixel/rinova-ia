# RINOVAIA · plataforma web

**Diseña. Construye. Administra.** Arquitectura, ingeniería, control de obra y administración de proyectos
en una sola plataforma. Identidad aplicada según el *Manual de Marca RINOVAIA v1.0* (ver [`docs/MARCA.md`](docs/MARCA.md)).

Este repositorio contiene la **versión premium de la maqueta funcional**: sitio público, plataforma de
proyectos, portal de distribuidores y app instalable, lista para publicarse en Hostinger.

## Qué hay

| Pantalla | Archivo | Qué hace hoy |
|---|---|---|
| Sitio público | `sitio/index.html` | Hero con la promesa de marca, pilares de servicio, módulos de la plataforma, proceso de la idea a la entrega, RINOVAIA AI, roles, distribuidores, planes Básico / Profesional / Empresarial, preguntas y formulario de cotización (guarda prospectos en Supabase). |
| Plataforma | `sitio/app.html` | **Proyectos** (cartera con etapa, avance y presupuesto), **Estudio de diseño** (parámetros que recalculan visualización, estructura, planos y presupuesto), **Planos** (capas, unifilar, archivos y versiones con «Subir planos»), **Estructuras**, **Obra** (programa de obra, bitácora, «Registrar avance», «Agregar incidencia», «Generar reporte»), **Administración** (presupuesto por partidas MXN/USD), **RINOVAIA AI** (asistente con respuestas a partir de los datos del proyecto) y modo presentación con envío por WhatsApp. |
| Portal de distribuidores | `sitio/distribuidores.html` | Rango y avance, comisiones, enlace de referido, ranking, prospectos, árbol de red, agenda, kit de presentación y plan de compensación. |
| Acceso y portal interno | `sitio/acceso.html`, `sitio/interno.html` | Alta e inicio de sesión con Supabase; portal con roles (Admin ve todo), tablero de resumen, calendario de obras por etapa, prospectos, usuarios @rinovaia.com, chatbot del sitio y asistente interno. Ver [`docs/PORTAL.md`](docs/PORTAL.md). |
| Catálogo de obra | `sitio/catalogo.html` | Solo personal interno (portal). **Catálogo de conceptos** por partida con análisis de precio unitario (materiales, mano de obra, equipo), **insumos** con precio editable que recalcula todos los conceptos, y **presupuestos por obra** armados desde el catálogo con factores de indirectos, financiamiento, utilidad e IVA. Exporta a PDF (presupuesto, resumen, explosión de insumos, APU y firmas) y Excel con fórmulas. Ver [`docs/CATALOGO.md`](docs/CATALOGO.md). |
| Guías públicas (SEO y GEO) | `sitio/planos-arquitectonicos.html`, `presupuesto-de-obra.html`, `control-de-obra.html`, `glosario-construccion.html` | Contenido indexable con respuesta directa, tablas, preguntas y datos estructurados JSON-LD. Al cambiar una pregunta, cámbiala también en su JSON-LD; al agregar una página, súmala a `sitemap.xml`. |
| App instalable | `sitio/manifest*.webmanifest`, `sitio/sw.js`, `sitio/pwa.js` | Funciona sin conexión para lo ya visitado y muestra el botón "Instalar app". |

> Los cálculos son **fórmulas simplificadas de demostración** (marcadas en pantalla) y RINOVAIA AI es una
> demostración con reglas. La bitácora, incidencias y archivos se guardan solo en el navegador. En producción
> los sustituyen los módulos de `docs/ARQUITECTURA.md` y las tablas de Supabase.

## Estructura

```
sitio/                      ← lo único que se publica en public_html
  index.html  app.html  distribuidores.html  offline.html
  manifest.webmanifest  instalar.html  sw.js  pwa.js  favicon.ico  .htaccess
  assets/css/rinova.css           sistema visual: tokens de color, tipografía, botones y estados del manual
  assets/js/facade.js             generador paramétrico de fachadas (SVG), con anochecer y concreto aparente
  assets/js/estudio.js            lógica del Estudio, proyectos y presentación
  assets/js/fachada.js            mejora de fachada: estilos, materiales, elementos, alzado a color y costo
  assets/js/render3d.js           render 3D con giro 360°, captura y video (three.js en assets/js/vendor, MIT)
  assets/js/azotea3d.js           azotea dibujada en el boceto: cuarto eléctrico, escalera, pérgola solar, tinacos y equipo (Render 3D y recorrido)
  assets/js/fachada-ui.js         vistas Mejorar fachada y Render 3D dentro de Planos
  assets/js/fachada-detalle.js    fachada detallada desde la foto de una construcción real (lectura, alzado con cotas, ajuste del proyecto)
  assets/js/fachada-detalle-ui.js panel «Fachada detallada desde una foto real» dentro de Mejorar fachada
  assets/js/recorrido.js          recorrido virtual del interior por planta: muros, puertas, ventanas, escalera y mobiliario PBR
  assets/js/recorrido-ui.js       vista Recorrido virtual: exterior (plaza, modelo de la foto) y, por la puerta principal, el interior de los planos
  assets/js/planta3d.js         vista Plantas 3D: render de cada nivel como maqueta sin techo (motor del recorrido en modo maqueta), con imagen por planta
  assets/js/planos-pantalla.js    pantalla completa de Planos: botón flotante y menú desplegable para cambiar de función y de planta sin salir
  assets/js/ficha.js              ficha técnica obligatoria (ubicación, suelo, terreno, alturas, programa, fachada y planos; sin planos pide las medidas del terreno) antes del primer boceto
  assets/js/boceto-motor.js       Boceto CAD: geometría (muros unidos, espacios y áreas, recorte, desfase), lámina a escala, PDF vectorial y paso a planos
  assets/js/boceto.js             Boceto CAD: ventana «Crear boceto» con herramientas, capas, niveles, bloques y línea de comandos
  assets/js/boceto-muebles.js     Boceto CAD: catálogo de muebles, equipo solar y piezas a la medida
  assets/js/boceto-video.js       Boceto CAD: botón «Video capacitación» (temas y subtítulos; se genera con docs/video-boceto/)
  assets/js/boceto-app.js         conexión del boceto con la ficha, los planos y la cuenta (p.boceto → p.sk)
  assets/js/fracc-motor.js        Fraccionamientos: geometría (cuadro de construcción, reparto en clústers, lotificación, calles, áreas y casas)
  assets/js/fracc.js              Fraccionamientos: ventana «Crear fraccionamiento» con herramientas, cinco pasos y línea de comandos
  assets/js/fracc-plano.js        Fraccionamientos: plano, láminas a escala y exportación (PDF, DXF, Excel, PNG y SVG)
  assets/js/fracc-3d.js           Fraccionamientos: vista 3D del conjunto y recorrido por sus calles
  assets/js/fracc-ejemplo.js      Fraccionamientos: conjunto de ejemplo de 210 lotes, sin nombres ni ubicación
  assets/js/fracc-video.js        Fraccionamientos: botón «Video capacitación» (se genera con docs/video-fraccionamiento/)
  assets/js/fracc-app.js          botón «Crear fraccionamiento», envío de casas al trazo y guardado en la cuenta (p.fracc)
  assets/js/local.js              aplicación fuera de línea: copia cifrada en el dispositivo, cola de cambios y sincronización (docs/APP-INSTALABLE.md)
  assets/js/fuera-linea.js        portal › Dirección › Aplicación fuera de línea: instalar, activar y ver el estado
  assets/js/videos-comerciales.js portal › Dirección › Videos comerciales: ver, descargar, compartir y copiar el texto (se producen con docs/videos-redes/)
  assets/js/catalogo.js           catálogo de conceptos, insumos, presupuestos por obra y exportación PDF
  assets/js/xlsx-lite.js          generador de Excel (.xlsx) sin dependencias
  assets/js/plataforma.js         Obra, archivos de planos y RINOVAIA AI
  assets/fonts/*.woff2            Montserrat e Inter autoalojadas (+ licencias OFL)
  assets/img/                     isotipo (color, claro, blanco, negro, plata), logo circular, iconos, hero y OG
supabase/migrations/        esquema de datos
docs/MARCA.md               cómo se aplicó el manual de marca
docs/APP-INSTALABLE.md      app instalable en PC, Mac, Android, iPhone y iPad (PWA) y siguientes pasos a tiendas
docs/ARQUITECTURA.md        módulos, API y cómo encaja el prompt maestro
docs/DESPLIEGUE.md          GitHub → Hostinger paso a paso
docs/capturas/              capturas de escritorio y móvil
.github/workflows/          copia sitio/ a la rama produccion (Hostinger la publica sola)
```

Sin frameworks ni build: HTML, CSS y JavaScript puro. Se abre con doble clic o con cualquier servidor estático.

## Verlo en tu computadora

```bash
cd sitio
python3 -m http.server 8080
# abre http://localhost:8080
```

## Publicar

Publicado en https://www.rinovaia.com. Cada cambio en `sitio/` que llega a `main` se copia a la rama
`produccion`, y Hostinger la publica sola. Detalles en [`docs/DESPLIEGUE.md`](docs/DESPLIEGUE.md).

## Reglas del proyecto

1. Cero secretos en el código. En el navegador solo van la URL de Supabase y su llave pública (anon).
2. Nada sale a producción sin respaldo, confirmación y verificación en vivo.
3. `main` es la fuente de verdad: lo publicado se puede reconstruir desde aquí.
4. La seguridad vive en la base de datos (RLS), no en ocultar botones.
5. Todo texto dinámico pasa por `esc()` antes de entrar a `innerHTML`.
