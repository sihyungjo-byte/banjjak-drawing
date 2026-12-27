#!/bin/bash
# sheet.sh out.png cols W H t1 t2 ...   contact sheet of times
cd "$(dirname "$0")"; out=$1; cols=$2; W=$3; H=$4; shift 4; d=$(mktemp -d); ./moon timeline.txt $W $H $d "$@" 2>$d/log; tail -1 $d/log; n=$(ls $d/*.ppm | wc -l); rows=$(( (n+cols-1)/cols ))
ffmpeg -y -loglevel error -pattern_type glob -i "$d/f*.ppm" -vf "tile=${cols}x${rows}:padding=4" -frames:v 1 -update 1 $out; rm -r $d
