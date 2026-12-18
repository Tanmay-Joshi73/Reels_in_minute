#!/usr/bin/env bash
# Builds the canvas atlas (raw | edited | b-roll) from the VIVO reel, so the comparison screen and
# the delivery phone after the Craft row show the same reel as the row's last card.
#
#   scripts/build-vivo-atlas.sh "/path/to/Copy of VIVO FINALCUT.mp4"
#   Current source: "Caffienen Addict.mp4" (the Caffeine Addict reel, also public/media/reels/caffeine-addict.mp4).
#
# Outputs (public/media): journey-vivo{,-mobile}.{mp4,webm,jpg,webp}
#   edited  = the delivered VIVO reel, 0-8 s
#   raw     = the same 8 s made flat and washed out (stands in for the ungraded camera footage)
#   b-roll  = VIVO 8-16 s
set -euo pipefail

SRC="${1:?usage: $0 <vivo reel>}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/public/media"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

FPS=24
LEN=8.041667 # same loop length as the original atlas
H264=(-c:v libx264 -preset slow -profile:v high -pix_fmt yuv420p -g 24 -movflags +faststart -an)
VP9=(-c:v libvpx-vp9 -row-mt 1 -deadline good -cpu-used 2 -pix_fmt yuv420p -g 24 -an)
NORM="fps=$FPS,scale=1080:1920:flags=lanczos,setsar=1"

echo "• cutting panels"
ffmpeg -v error -y -ss 0 -t "$LEN" -i "$SRC" -vf "$NORM" -an -c:v libx264 -crf 12 -preset fast -pix_fmt yuv420p "$TMP/edited.mp4"
ffmpeg -v error -y -ss 0 -t "$LEN" -i "$SRC" -vf "$NORM,eq=contrast=0.8:saturation=0.55:brightness=0.035:gamma=1.06" -an -c:v libx264 -crf 12 -preset fast -pix_fmt yuv420p "$TMP/raw.mp4"
ffmpeg -v error -y -ss 8 -t "$LEN" -i "$SRC" -vf "$NORM" -an -c:v libx264 -crf 12 -preset fast -pix_fmt yuv420p "$TMP/broll.mp4"

atlas() { # basename, panelW, panelH, kbps-cap
  ffmpeg -v error -y -i "$TMP/raw.mp4" -i "$TMP/edited.mp4" -i "$TMP/broll.mp4" -filter_complex "
    [0:v]scale=$2:$3:flags=lanczos[a];[1:v]scale=$2:$3:flags=lanczos[b];[2:v]scale=$2:$3:flags=lanczos[c];
    [a][b][c]hstack=inputs=3[v]" -map "[v]" "${H264[@]}" -crf 24 -maxrate "${4}k" -bufsize "$(( $4 * 2 ))k" "$OUT/$1.mp4"
  ffmpeg -v error -y -i "$OUT/$1.mp4" "${VP9[@]}" -crf 40 -b:v "$(( $4 * 80 / 100 ))k" -maxrate "${4}k" "$OUT/$1.webm"
  ffmpeg -v error -y -i "$OUT/$1.mp4" -frames:v 1 -q:v 3 "$OUT/$1.jpg"
  ffmpeg -v error -y -i "$OUT/$1.mp4" -frames:v 1 -quality 78 "$OUT/$1.webp"
}
echo "• building atlases"
atlas journey-vivo 720 1280 3700 &
atlas journey-vivo-mobile 480 854 2300 &
wait
echo "done"
