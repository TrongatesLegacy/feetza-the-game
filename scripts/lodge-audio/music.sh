#!/bin/bash
# Download Kevin MacLeod's "Achaidh Cheide" (CC-BY 4.0, incompetech.com) and cut the Alpine Lodge's music loop.
#   bash music.sh WORKDIR            # writes WORKDIR/music/music_lodge.mp3 and its .log; copy it to public/audio
# A warm Celtic folk tune for the log cabin's hearth and tartan; its steady loudness loops better than Frost Waltz's
# quiet start and big crescendo (when it was chosen, `musicloop.py cut` matched its seam at corr 0.93, Frost Waltz's
# best at 0.03). Cut with the finale's loop tool: 60–100 s inside 2–130 s of the source (it finds 13.75 s to 88.42 s,
# 74.67 s), levelled to -16.5 LUFS, 128 kb/s stereo.
set -e
W=${1:?workdir}
HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$W/dl" "$W/music"
src="$W/dl/Achaidh Cheide.mp3"
[ -s "$src" ] || curl -sf -o "$src" 'https://incompetech.com/music/royalty-free/mp3-royaltyfree/Achaidh%20Cheide.mp3'
python3 -I "$HERE/../finale-audio/musicloop.py" cut "$src" "$W/music/music_lodge.mp3" 60 100 2 130 > "$W/music/music_lodge.log" 2>&1
cat "$W/music/music_lodge.log"
