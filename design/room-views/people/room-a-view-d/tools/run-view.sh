#!/bin/bash
# Room A, views B to E: freezes the page's code and runs every record on the frozen copy. Nothing is deleted and no
# earlier snapshot is written over: each run has its own number.
# Usage: bash tools/run-view.sh <view> <n>
#   the frozen copy: tools/out/snap-<view><n>   the records: tools/out/rec-<view><n>
set -euo pipefail
cd "$(dirname "$0")/.."
V="$1"; N="$2"; SNAP="tools/out/snap-$V$N"; REC="tools/out/rec-$V$N"
if [ -e "$SNAP" ] || [ -e "$REC" ]; then echo "$SNAP or $REC is already there: take the next number"; exit 1; fi
mkdir -p "$SNAP/tools" "$REC"

echo "== 1. the boxes the tags use, from the working copy (they are code), then the freeze"
node tools/measure.mjs . "$REC/measure-working.json" "$V" module/room-a-views/measured.mjs | tail -2
# The walkers' heads as this view draws them (the view's own file: its tags go by it).
node tools/measure-heads.mjs . "$V" > "$REC/measure-heads.txt"
tail -2 "$REC/measure-heads.txt"
# And each walker's drawing as this view shows it, on the three stages (the station tags that hide under a walker go by it).
node tools/measure-outlines.mjs . "$V" > "$REC/measure-outlines.txt"
tail -2 "$REC/measure-outlines.txt"
cp -rL page "$SNAP/page"
cp tools/*.mjs tools/*.js tools/*.html tools/*.py tools/*.sh tools/*.json "$SNAP/tools/"
HASH=$(node tools/files-view.mjs "$SNAP/page" "$V" "$REC/files.json" | python3 -I -c "import sys,json; print(json.load(sys.stdin)['codeHash'])")
echo "code $HASH"

echo "== 2. the records, on the frozen copy"
node "$SNAP/tools/guard-test.mjs" "$SNAP/page" | tee "$REC/guard-test.txt" | tail -1 | cut -c1-300
node "$SNAP/tools/measure.mjs" "$SNAP" "$REC/measure.json" "$V" | tail -2
node "$SNAP/tools/check-view.mjs" "$SNAP" "views.html?view=$V" "$V" "$REC/measure.json" "$REC/check.json" > "$REC/check.txt"
tail -2 "$REC/check.txt" | cut -c1-600
node "$SNAP/tools/visit-boxes.mjs" "$SNAP" "$V" all stocked "$REC/walks.json" > "$REC/walks.txt"
grep -c "drawings" "$REC/walks.txt"
node "$SNAP/tools/face-clear.mjs" "$SNAP" "$REC/face.json" "$V" all stocked | tail -10 | cut -c1-300
# The view's own extras: the moments of the monitors' stills (seconds), and a walker whose drawn feet are held
# against a painted piece that stands on the deck beside the path (the Lead, 30 November 2026).
MON=""; FEET_ID=""; FEET_PIECE=""
case "$V" in
  D) MON="0 1.6 3"; FEET_ID=c1; FEET_PIECE="E toolbox";;
esac
IDS=$(node --input-type=module -e "import {VISITS} from './$SNAP/page/people/room-a-views/visits-a.mjs'; console.log(Object.keys(VISITS.views['$V'].walks).join(' '))")
echo "walkers: $IDS"
if [ -n "$MON" ]; then
  node "$SNAP/tools/monitors-dark.mjs" "$SNAP" "$V" "$REC/monitors-dark.json" | tail -1
  node "$SNAP/tools/monitors-stills.mjs" "$SNAP" "$V" 390x844 "$REC/monitors-stills.json" $MON | tail -1
  node "$SNAP/tools/monitors-clear.mjs" "$SNAP" "$V" "$REC/monitors-clear.json" | tail -1
fi
if [ -n "$FEET_ID" ]; then node "$SNAP/tools/feet-clear.mjs" "$SNAP" "$V" "$FEET_ID" "$FEET_PIECE" "$REC/feet-clear.json" | tail -3; fi
# Every walker's drawn pixels through the visit, and the tags against them.
mkdir -p "$REC/pixels"
for phone in 390x844 402x742 430x932; do
  for id in $IDS; do node "$SNAP/tools/walker-pixels.mjs" "$SNAP" "$V" "$id" stocked "$phone" "$REC/pixels/walker-pixels-$phone-$id.json" all > "$REC/pixels/walker-pixels-$phone-$id.txt"; head -1 "$REC/pixels/walker-pixels-$phone-$id.txt" | cut -c1-200; grep "lowest drawn pixel\|nothing of the drawing\|PROBLEMS" "$REC/pixels/walker-pixels-$phone-$id.txt" | cut -c1-200 || true; done
done
node "$SNAP/tools/tags-over-walker.mjs" "$SNAP" "$V" "$REC/tags-over-walker-100.json" 100 > "$REC/tags-over-walker-100.txt"
node "$SNAP/tools/tags-over-walker.mjs" "$SNAP" "$V" "$REC/tags-over-walker-200.json" 200 > "$REC/tags-over-walker-200.txt"
tail -n 1 "$REC/tags-over-walker-100.txt"; tail -n 1 "$REC/tags-over-walker-200.txt"
node "$SNAP/tools/heads-record.mjs" "$SNAP" "$V" "$REC/heads.json" | tail -1
# What a station keeps while its person is away is drawn once in every drawing; and how much a visitor drawn over a person at a station covers of them.
node "$SNAP/tools/kept-once.mjs" "$SNAP" "$V" "$REC/kept-once.json" | tail -1
node "$SNAP/tools/pass-cover.mjs" "$SNAP" "$REC/pass-cover.json" "$V" all | tail -2
# The review's captures, parts and tags: the stills on the plan's phone (390 where it names none), at full size; the
# tags on each phone at 100% text, and at 200% text on the 390 and 402 phones.
CAP=$(python3 -I -c "import json,sys; print(json.load(open(sys.argv[1])).get('phone', '390x844'))" "$SNAP/tools/review-plan-$V.json")
node "$SNAP/tools/review-capture.mjs" "$SNAP" "$REC/cap" "$V" "$SNAP/tools/review-plan-$V.json" "$CAP" 1 | tail -1
python3 -I "$SNAP/tools/review-compose.py" "$REC/cap" "$REC/tiles" 1 25000 | head -1
node "$SNAP/tools/review-tags.mjs" "$SNAP" "$REC/tags.json" "$V" "$SNAP/tools/review-plan-$V.json" 390x844 100 | tail -1
node "$SNAP/tools/review-tags.mjs" "$SNAP" "$REC/tags-402.json" "$V" "$SNAP/tools/review-plan-$V.json" 402x742 100 | tail -1
node "$SNAP/tools/review-tags.mjs" "$SNAP" "$REC/tags-430.json" "$V" "$SNAP/tools/review-plan-$V.json" 430x932 100 | tail -1
node "$SNAP/tools/review-tags.mjs" "$SNAP" "$REC/tags-200.json" "$V" "$SNAP/tools/review-plan-$V.json" 390x844 200 | tail -1
node "$SNAP/tools/review-tags.mjs" "$SNAP" "$REC/tags-402-200.json" "$V" "$SNAP/tools/review-plan-$V.json" 402x742 200 | tail -1
node "$SNAP/tools/review-tags.mjs" "$SNAP" "$REC/tags-430-200.json" "$V" "$SNAP/tools/review-plan-$V.json" 430x932 200 | tail -1

echo "== 2b. what a visit costs to draw (ratios; nothing else may be running on this machine)"
uptime
node "$SNAP/tools/cost.mjs" "$SNAP" "views.html?view=$V" "$V" 3 "$REC/cost.json" | tail -12 | cut -c1-400
uptime

HASH2=$(node tools/files-view.mjs "$SNAP/page" "$V" | python3 -I -c "import sys,json; print(json.load(sys.stdin)['codeHash'])")
if [ "$HASH" != "$HASH2" ]; then echo "THE CODE CHANGED DURING THE RUN"; exit 1; fi
echo "$HASH" > "$REC/code.sha256"
echo "done: $SNAP  $REC  code $HASH"
