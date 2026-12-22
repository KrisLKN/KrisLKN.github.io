#!/bin/sh
# Télécharge l'historique ATP/WTA 2000-2026 (environ 155 Mo). Licence CC BY-NC-SA 4.0, Jeff Sackmann / Tennis Abstract.
cd "$(dirname "$0")" && mkdir -p data/atp data/wta && cd data
A=https://raw.githubusercontent.com/Aneeshers/tennis-sackmann-archive/HEAD
for y in $(seq 2000 2026); do for f in atp/atp_matches_$y atp/atp_matches_qual_chall_$y wta/wta_matches_$y wta/wta_matches_qual_itf_$y; do echo "$A/$f.csv $f.csv"; done; done |
xargs -P 8 -L1 sh -c 'curl -sfL --retry 2 "$0" -o "$1" || echo "échec : $1"'
