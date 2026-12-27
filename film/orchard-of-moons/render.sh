#!/bin/bash
# full film: picture in resumable segments, then sound, then the final mux.  usage: render.sh workdir [out.mp4]
set -eo pipefail; cd "$(dirname "$0")"; D=${1:?workdir}; OUT=${2:-orchard-of-moons.mp4}; mkdir -p "$D"
[ -x moon ] || ./build.sh
TOTAL=$(awk '$1=="END"{printf "%d",$2*60+.5}' timeline.txt); STEP=184; : > "$D/list.txt"
for ((a=0;a<TOTAL;a+=STEP)); do b=$((a+STEP<TOTAL?a+STEP:TOTAL)); f="$D/seg$(printf %05d $a).mkv"
  [ -s "$f" ] || { ./moon timeline.txt 1920 1080 - range $a $b 2>>"$D/render.log" | ffmpeg -y -loglevel error -f rawvideo -pix_fmt rgb24 -s 1920x1080 -r 60 -i - -vf scale=out_color_matrix=bt709:out_range=tv -pix_fmt yuv444p -c:v libx264 -preset veryfast -crf 8 -threads 2 "$f.tmp.mkv" && mv "$f.tmp.mkv" "$f"; }
  echo "file '$(realpath "$f")'" >> "$D/list.txt"; done
./moon timeline.txt 64 36 x info 2>/dev/null | grep -v '^cam' > "$D/info.txt"; python3 sound.py "$D/info.txt" "$D/sound.wav"
ffmpeg -y -loglevel error -f concat -safe 0 -i "$D/list.txt" -i "$D/sound.wav" -vf "scale=in_color_matrix=bt709:in_range=tv:out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -preset slow -crf ${CRF:-23} -tune animation -maxrate 40M -bufsize 60M -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -c:a aac -b:a 256k -movflags +faststart "$OUT"
