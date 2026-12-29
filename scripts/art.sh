#!/bin/sh
# Optional packaging step for new atlases. Retain the master PNGs and each
# sprite's original dimensions and alpha. No image tools are needed to play.
set -eu
cd "$(dirname "$0")/.."
mkdir -p public/art
for master in artwork/*.png; do
  name=$(basename "$master" .png)
  out="public/art/$name.webp"
  if test ! -f "$out" || test "$master" -nt "$out"; then
    ffmpeg -loglevel error -nostdin -y -i "$master" -c:v libwebp -compression_level 6 -quality 92 "$out"
  fi
done
