#!/usr/bin/env bash
# Emulador en modo avión desde antes de instalar: primer arranque sin internet
set -euo pipefail
cd "$(dirname "$0")"
adb shell cmd connectivity airplane-mode enable; adb shell svc wifi disable; adb shell svc data disable; sleep 3
adb shell settings put global hide_error_dialogs 1 # avisos de otras apps del emulador
adb install -r "$1"
adb shell am start -W -n com.rinovaia.app/.MainActivity; sleep 8
r=0; timeout 200 node instalada.js android "$2" || r=$?
adb exec-out screencap -p > "$2/android-pantalla.png" || true
echo "Descargas:"; adb shell ls -la /sdcard/Download/
adb shell ls /sdcard/Download/ | grep -q "prueba.csv" && echo "ok    el archivo exportado quedó en Descargas" || { echo "FALLA archivo exportado"; r=1; }
# La versión que se entrega (release), firmada aquí con una llave de prueba: abre sin internet
if [ -n "${3:-}" ]; then
  adb uninstall com.rinovaia.app; adb install "$3"; adb shell am start -W -n com.rinovaia.app/.MainActivity
  v=no; for i in $(seq 10); do sleep 4; adb shell uiautomator dump /sdcard/v.xml >/dev/null 2>&1 || true; adb shell cat /sdcard/v.xml | grep -q "Trabajar sin internet" && { v=si; break; }; done
  adb exec-out screencap -p > "$2/android-entregable.png" || true
  [ $v = si ] && echo "ok    la versión que se entrega abre sin internet" || { echo "FALLA la versión que se entrega no abrió"; r=1; }
fi
[ $r = 0 ] || adb logcat -d -t 300 | grep -iE "rinovaia|chromium|AndroidRuntime" | tail -60
[ -f "$2/0-diag.png" ] && { echo FOTO; convert "$2/0-diag.png" -resize 900x -quality 45 jpg:- | base64 -w0; echo; }
exit $r
