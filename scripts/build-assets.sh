#!/usr/bin/env bash
# Reproducible media pipeline for the scroll journey.
#
#   scripts/build-assets.sh [SRC_DIR]
#
# Downloads the source footage (CC BY 3.0, see LICENSES.md) from Wikimedia Commons into SRC_DIR
# (default: .media-src, git-ignored), then builds everything in public/media/:
#
#   raw-{1080,720}.{mp4,webm}      original footage, trimmed, no grade / captions / cuts
#   edited-{1080,720}.{mp4,webm}   sample edit of the SAME 8 s timeline: grade,
#                                   punch-ins, B-roll cutaways, burned-in captions
#   journey.{mp4,webm}             atlas for the WebGL canvas: raw | edited | b-roll,
#                                   720x1280 per panel (frame-locked by construction)
#   journey-mobile.{mp4,webm}      same atlas at 480x854 per panel
#   *.jpg / *.webp                 posters
#
# Requires: ffmpeg (libx264, libvpx-vp9, libass), curl, Noto Sans Black.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="${1:-$ROOT/.media-src}"
OUT="$ROOT/public/media"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$SRC" "$OUT"

UA="reels-in-minutes-asset-build/1.0"
# "Festival d'été de Québec" by Wilfredo Rodríguez, CC BY 3.0 (1080p transcode of the Commons file).
SRC_URL="https://upload.wikimedia.org/wikipedia/commons/transcoded/6/6b/Festival_d%27%C3%A9t%C3%A9_de_Qu%C3%A9bec.webm/Festival_d%27%C3%A9t%C3%A9_de_Qu%C3%A9bec.webm.1080p.vp9.webm"
[ -s "$SRC/concert.webm" ] || curl -sSL -A "$UA" -o "$SRC/concert.webm" "$SRC_URL"

FPS=24              # output frame rate
LEN=8.0             # loop length (s)
FONT_DIR="/usr/share/fonts/truetype/noto"

H264=(-c:v libx264 -preset slow -profile:v high -pix_fmt yuv420p -g 24 -movflags +faststart -an)
VP9=(-c:v libvpx-vp9 -row-mt 1 -deadline good -cpu-used 2 -pix_fmt yuv420p -g 24 -an)

# The source is a 16:9 montage. Each shot is cropped to 9:16.
#  MAIN: one continuous shot (crowd, hands up, purple stage light), 230.9–234.5 s (59.94 fps source), slowed to 8 s.
#        The top 140 px are cropped so the sponsor banner above the stage stays out of frame.
#  RINGS: one continuous shot (walking through a light-ring tunnel), 237.5–258 s.
MAIN_CROP="crop=528:940:696:140"
RINGS_CROP="crop=608:1080:656:0"
norm() { # in, ss, src-len, crop, speed (output = src-len * speed), out
  ffmpeg -v error -y -ss "$2" -i "$1" -t "$3" \
    -vf "$4,setpts=$5*PTS,fps=$FPS,scale=1080:1920:flags=lanczos,hqdn3d=1:1:4:4,setsar=1" -an -t "$(python3 -c "print($3*$5)")" \
    -c:v libx264 -crf 12 -preset fast -pix_fmt yuv420p "$6"
}

echo "• normalising sources"
norm "$SRC/concert.webm" 230.9 3.6 "$MAIN_CROP"  2.222223 "$TMP/raw.mp4"     # 8.0 s
norm "$SRC/concert.webm" 241.0 1.2 "$RINGS_CROP" 1.0      "$TMP/brollA.mp4"   # cutaway 1
norm "$SRC/concert.webm" 251.0 1.0 "$RINGS_CROP" 1.0      "$TMP/brollB.mp4"   # cutaway 2
norm "$SRC/concert.webm" 242.0 8.0 "$RINGS_CROP" 1.0      "$TMP/broll.mp4"    # continuous b-roll panel for the atlas

# ── Captions (ASS): words appear one by one, active word in the accent colour ──
python3 - "$TMP/captions.ass" <<'PY'
import sys
lines = [  # (start, end, words) on the shared 8 s timeline
    (0.25, 2.30, ["FESTIVAL", "NIGHT"]),
    (2.55, 5.45, ["HANDS", "IN", "THE", "AIR"]),
    (5.75, 7.85, ["WHAT", "A", "NIGHT"]),
]
def ts(t):
    h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return f"{h}:{m:02d}:{s:05.2f}"
ACC, WHITE = r"{\c&H1F6AFF&}", r"{\c&HF5F2F2&}"
out = ["[Script Info]", "ScriptType: v4.00+", "PlayResX: 1080", "PlayResY: 1920", "WrapStyle: 0", "",
       "[V4+ Styles]",
       "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
       "Style: Cap,Noto Sans Black,92,&H00F5F2F2,&H00F5F2F2,&H000A0707,&H64000000,0,0,0,0,100,100,1,0,1,5,3,2,90,90,430,1",
       "Style: Tag,Noto Sans Black,34,&H00F5F2F2,&H00F5F2F2,&H000A0707,&H96000000,0,0,0,0,100,100,6,0,3,14,0,7,70,70,110,1",
       "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"]
for start, end, words in lines:
    step = (end - start) / (len(words) + 1)
    for i in range(len(words)):
        a = start + i * step
        b = start + (i + 1) * step if i < len(words) - 1 else end
        text = " ".join((ACC if j == i else WHITE) + w for j, w in enumerate(words[: i + 1]))
        out.append(f"Dialogue: 0,{ts(a)},{ts(b)},Cap,,0,0,0,,{text}")
out.append(f"Dialogue: 1,{ts(0)},{ts(8.0)},Tag,,0,0,0,,SAMPLE EDIT")
open(sys.argv[1], "w").write("\n".join(out) + "\n")
PY

echo "• building the sample edit"
GRADE="eq=contrast=1.1:saturation=1.22:brightness=0.02:gamma=1.05,\
colorbalance=rs=0.06:bs=-0.03:rm=0.04:bm=-0.02:rh=0.03:bh=-0.02,\
curves=master='0/0 0.25/0.2 0.72/0.79 1/1',vignette=angle=PI/5"
PUNCH() { echo "crop=iw/$1:ih/$1:(iw-ow)/2:(ih-oh)*0.58,scale=1080:1920:flags=lanczos,setsar=1"; }

ffmpeg -v error -y -i "$TMP/raw.mp4" -i "$TMP/brollA.mp4" -i "$TMP/brollB.mp4" -filter_complex "
  [0:v]trim=0:2.4,setpts=PTS-STARTPTS[s1];
  [1:v]trim=0:1.2,setpts=PTS-STARTPTS,$(PUNCH 1.05)[s2];
  [0:v]trim=3.6:5.6,setpts=PTS-STARTPTS,$(PUNCH 1.22)[s3];
  [2:v]trim=0:1.0,setpts=PTS-STARTPTS,$(PUNCH 1.08)[s4];
  [0:v]trim=6.6:8.0,setpts=PTS-STARTPTS,$(PUNCH 1.1)[s5];
  [s1][s2][s3][s4][s5]concat=n=5:v=1:a=0,$GRADE,ass=$TMP/captions.ass:fontsdir=$FONT_DIR[v]" \
  -map "[v]" -an -c:v libx264 -crf 12 -preset fast -pix_fmt yuv420p "$TMP/edited.mp4"

encode() { # in, basename, width, height, kbps-cap   (8 s x cap ≈ file size)
  ffmpeg -v error -y -i "$1" -vf "scale=$3:$4:flags=lanczos" "${H264[@]}" -crf 24 -maxrate "${5}k" -bufsize "$(( $5 * 2 ))k" "$OUT/$2.mp4"
  ffmpeg -v error -y -i "$1" -vf "scale=$3:$4:flags=lanczos" "${VP9[@]}" -crf 40 -b:v "$(( $5 * 80 / 100 ))k" -maxrate "${5}k" "$OUT/$2.webm"
}

echo "• encoding deliverables"
for n in raw edited; do
  encode "$TMP/$n.mp4" "$n-1080" 1080 1920 3600
  encode "$TMP/$n.mp4" "$n-720" 720 1280 1900
done

echo "• building the atlas (raw | edited | b-roll)"
atlas() { # basename, panelW, panelH, kbps-cap
  ffmpeg -v error -y -i "$TMP/raw.mp4" -i "$TMP/edited.mp4" -i "$TMP/broll.mp4" -filter_complex "
    [0:v]scale=$2:$3:flags=lanczos[a];[1:v]scale=$2:$3:flags=lanczos[b];[2:v]scale=$2:$3:flags=lanczos[c];
    [a][b][c]hstack=inputs=3[v]" -map "[v]" "${H264[@]}" -crf 24 -maxrate "${4}k" -bufsize "$(( $4 * 2 ))k" "$OUT/$1.mp4"
  ffmpeg -v error -y -i "$OUT/$1.mp4" "${VP9[@]}" -crf 40 -b:v "$(( $4 * 80 / 100 ))k" -maxrate "${4}k" "$OUT/$1.webm"
}
atlas journey 720 1280 3700
atlas journey-mobile 480 854 2300

echo "• posters"
poster() { # in, time, basename, width
  ffmpeg -v error -y -ss "$2" -i "$1" -frames:v 1 -vf "scale=$4:-2:flags=lanczos" -q:v 3 "$OUT/$3.jpg"
  ffmpeg -v error -y -ss "$2" -i "$1" -frames:v 1 -vf "scale=$4:-2:flags=lanczos" -quality 78 "$OUT/$3.webp"
}
poster "$TMP/raw.mp4" 0.0 raw 720
poster "$TMP/edited.mp4" 4.2 edited 720
poster "$OUT/journey.mp4" 0.0 journey 2160
poster "$OUT/journey-mobile.mp4" 0.0 journey-mobile 1440

ls -la "$OUT"
