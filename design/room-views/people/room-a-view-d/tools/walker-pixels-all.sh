#!/bin/bash
# Room A, views B to E: every visitor's drawn pixels through the stocked visit, on the three phones
# (tools/walker-pixels.mjs), and, when a move is given, the same for one visitor with one point of the walk moved.
# Usage: bash tools/walker-pixels-all.sh <root folder> <view> <out folder> "<crew ids>" [<crew id> <index>,<dx>,<dz>]
set -u
root=$1; view=$2; out=$3; ids=$4; alt_id=${5:-}; alt_move=${6:-}
mkdir -p "$out"
for phone in 390x844 402x742 430x932; do
  for id in $ids; do
    node tools/walker-pixels.mjs "$root" "$view" "$id" stocked "$phone" "$out/walker-pixels-$phone-$id.json" all
  done
  if [ -n "$alt_id" ]; then
    node tools/walker-pixels.mjs "$root" "$view" "$alt_id" stocked "$phone" "$out/walker-pixels-moved-$phone-$alt_id.json" all "$alt_move"
  fi
done
echo "done: $out"
