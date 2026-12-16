#!/usr/bin/env bash
# Builds the "Every stage" card reels (section 08) from the source edits on the Desktop:
# a 12 s loop of each, 720p H.264, no audio, plus a webp poster of the first frame.
set -euo pipefail
SRC="${SRC:-$HOME/Desktop}"
OUT="$(dirname "$0")/../public/media/stage"
mkdir -p "$OUT"
HDR="zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,"

enc() { # name source start extra-filter size
  local name=$1 src=$2 start=$3 pre=$4 size=$5
  ffmpeg -y -loglevel error -ss "$start" -t 12 -i "$SRC/$src" -an \
    -vf "${pre}scale=${size}:flags=lanczos,fps=30,format=yuv420p" \
    -c:v libx264 -preset slow -crf 23 -profile:v high -movflags +faststart \
    -color_primaries bt709 -color_trc bt709 -colorspace bt709 "$OUT/$name.mp4"
  ffmpeg -y -loglevel error -ss 0.3 -i "$OUT/$name.mp4" -frames:v 1 -c:v libwebp -quality 78 "$OUT/$name.webp"
  echo "$name: $(du -h "$OUT/$name.mp4" | cut -f1)"
}

enc household  "hosue (1).mov"                  0   ""     720:-2
enc expo       "Engiexpo-v4f.mp4"               4   ""     -2:720
enc corporate  "VJ setup aftermovie.mp4"        15  ""     -2:720
enc festival   "flames university concert.mp4"  0   ""     720:-2
enc retail     "Style union .mp4"               8   ""     720:-2
enc b2b        "IMG_2466.mp4"                   10  "$HDR" 720:-2
