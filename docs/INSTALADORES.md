# Aplicación instalable (Windows, Mac y Android)

Instaladores con la plataforma completa adentro. Abren y trabajan **sin internet desde el primer arranque**, sin cuenta y sin activar nada.
Se descargan en el portal, en **Dirección › Aplicación fuera de línea**.

| Sistema | Archivo | Cómo está hecho |
|---|---|---|
| Windows 10/11 (64 bits) | `RINOVAIA-Windows.exe` | Electron, instalador NSIS por usuario |
| Mac (chip Apple o Intel, macOS 12+) | `RINOVAIA-Mac.dmg` | Electron universal |
| Android 8+ | `RINOVAIA-Android.apk` | WebView nativo, sin dependencias |
| iPhone y iPad | No hay archivo | Apple solo permite App Store y TestFlight en México; se usa **Agregar a inicio** |

## Cómo funciona

- `app/prepara.js` copia `sitio/` dentro del instalador (sin los videos comerciales, y con la capacitación en 720p) y agrega `app/nativo.js`.
- Los archivos se sirven con el origen `https://www.rinovaia.com` sin tocar la red. Supabase, mapas y asistentes siguen por internet.
- **Trabajar sin internet:** en `acceso.html`, sin cuenta. Usa el catálogo de referencia (`assets/datos/catalogo-base.json`, lo genera
  `app/catalogo-base.js` desde las migraciones). No contiene datos de la empresa ni de clientes. Lo guardado así no lleva contraseña
  hasta que alguien entra con su cuenta.
- **Entrar con cuenta:** la primera vez necesita internet. Sube lo hecho en el equipo, descarga lo que ese nivel puede ver y lo cifra con su
  contraseña. Después entra igual con o sin internet. Aplica a cualquier nivel, no solo a Dirección. El motor es `sitio/assets/js/local.js`.

## Publicar una versión nueva

La aplicación instalada **no cambia sola cuando cambia el sitio**: hay que generar instaladores nuevos.

1. Sube `version` en `app/escritorio/package.json` (y en `package-lock.json`). La usan los tres sistemas.
2. Al subir el cambio, `.github/workflows/instaladores.yml` genera los tres, los instala en Windows, Mac y un emulador de Android,
   los prueba sin red y los deja en un **borrador** de Releases `app-v<versión>`.
3. Firma el APK (siempre con la misma llave: con otra, Android no deja actualizar y habría que desinstalar, perdiendo lo no sincronizado):
   `python3 app/android/firma.py RINOVAIA-Android-sin-firma.apk <carpeta de la llave>` firma en el equipo y guarda en `app/android/firma/`
   solo la firma. Al subirla, `.github/workflows/firma-android.yml` la une al APK del borrador, comprueba que sea válida y deja `RINOVAIA-Android.apk`.
   La llave y su contraseña están en los archivos del proyecto (`rinova-ia/firma-android/`), **nunca en este repositorio, que es público**.
4. Publica el release y actualiza `sitio/assets/datos/descargas.json`.
   Las aplicaciones instaladas leen ese archivo y avisan que hay versión nueva.

## Avisos del sistema al instalar

No hay firma de Microsoft ni de Apple, así que Windows muestra «Windows protegió su PC» y macOS pide «Abrir de todos modos».
Para quitarlos: certificado de firma de código (Windows) y Apple Developer Program (Mac; el mismo permite publicar en iPhone y iPad).
