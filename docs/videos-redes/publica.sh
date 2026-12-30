#!/usr/bin/env bash
# Pasa los videos terminados (TMP_VIDEO/salida) a sitio/assets/comerciales, ligeros para el sitio, con su portada.
set -e
cd "$(dirname "$0")"; T="${TMP_VIDEO:-../../../trabajo}/salida"; D=../../sitio/assets/comerciales; mkdir -p "$D"
uno(){ v=$1; f=$2; case $v in v1) n=plataforma; s=2.15;; v2) n=crear-boceto; s=21.9;; v3) n=crear-fraccionamiento; s=15.6;; esac
  case $f in v) k=vertical;; c) k=muro;; h) k=horizontal;; esac
  ffmpeg -v error -y -i "$T/$v-$f.mp4" -c:v libx264 -preset medium -crf 25 -maxrate 3200k -bufsize 6400k -profile:v high -pix_fmt yuv420p -threads 6 -c:a copy -movflags +faststart "$D/$n-$k.mp4"
  ffmpeg -v error -y -ss $s -i "$D/$n-$k.mp4" -frames:v 1 -vf "scale=iw*0.6667:-2" -q:v 4 "$D/$n-$k.jpg"; }
for x in ${@:-v1-v v1-c v1-h v2-v v2-c v2-h v3-v v3-c v3-h}; do uno ${x%-*} ${x#*-}; done; ls -la "$D"
