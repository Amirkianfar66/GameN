#!/bin/bash
# Room A view A: freezes the page's code, runs every record on the frozen copy, builds the page from the records, and
# checks the built page again. Nothing is deleted and no earlier snapshot is written over: each run has its own number.
# Usage: bash tools/run-a.sh <n> "<status words for the page>"
#   the frozen copy: tools/out/snap-a<n>   the records: tools/out/rec-a<n>
set -euo pipefail
cd "$(dirname "$0")/.."
N="$1"; STATUS="$2"; SNAP="tools/out/snap-a$N"; REC="tools/out/rec-a$N"
if [ -e "$SNAP" ] || [ -e "$REC" ]; then echo "$SNAP or $REC is already there: take the next number"; exit 1; fi
mkdir -p "$SNAP/tools" "$REC"

echo "== 1. the boxes the tags use, from the working copy (they are code), then the freeze"
node tools/measure-a.mjs . "$REC/measure-working.json" module/room-a-views/measured-a.mjs | tail -2
# The walkers' heads as this view draws them, and each walker's drawing as the view shows it, on the three stages
# (the view's own files: its tags go by them).
node tools/measure-heads.mjs . A > "$REC/measure-heads.txt"
tail -2 "$REC/measure-heads.txt"
node tools/measure-outlines.mjs . A > "$REC/measure-outlines.txt"
tail -2 "$REC/measure-outlines.txt"
cp -rL page "$SNAP/page"
cp tools/*.mjs tools/*.js tools/*.html tools/*.py tools/*.sh tools/*.json "$SNAP/tools/"
HASH=$(node tools/files-view-a.mjs "$SNAP/page" "" "" | python3 -I -c "import sys,json; print(json.load(sys.stdin)['codeHash'])")
echo "code $HASH"

echo "== 2. the records, on the frozen copy"
node "$SNAP/tools/guard-test.mjs" "$SNAP/page" | tee "$REC/guard-test.txt"
node "$SNAP/tools/measure-a.mjs" "$SNAP" "$REC/measure.json" "" | tail -2
node "$SNAP/tools/face-clear-a.mjs" "$SNAP" "$REC/face.json" | tail -10
node "$SNAP/tools/check-a.mjs" "$SNAP" dev.html "$REC/measure.json" "$REC/check.json" > "$REC/check.txt"
tail -8 "$REC/check.txt" | cut -c1-400
node "$SNAP/tools/shots-a.mjs" "$SNAP" dev.html "$REC/shots" | tail -2
# Every walker's drawn pixels through the visit, and the tags against them (the Lead's two measures of 30 November,
# for every view from now on).
IDS=$(node --input-type=module -e "import {VISITS} from './$SNAP/page/people/room-a-views/visits-a.mjs'; console.log(Object.keys(VISITS.views.A.walks).join(' '))")
echo "walkers: $IDS"
mkdir -p "$REC/pixels"
for phone in 390x844 402x742 430x932; do
  for id in $IDS; do node "$SNAP/tools/walker-pixels.mjs" "$SNAP" A "$id" stocked "$phone" "$REC/pixels/walker-pixels-$phone-$id.json" all > "$REC/pixels/walker-pixels-$phone-$id.txt"; head -1 "$REC/pixels/walker-pixels-$phone-$id.txt" | cut -c1-200; grep "measured outline" "$REC/pixels/walker-pixels-$phone-$id.txt" | cut -c1-200; done
done
node "$SNAP/tools/tags-over-walker.mjs" "$SNAP" A "$REC/tags-over-walker-100.json" 100 > "$REC/tags-over-walker-100.txt"
node "$SNAP/tools/tags-over-walker.mjs" "$SNAP" A "$REC/tags-over-walker-200.json" 200 > "$REC/tags-over-walker-200.txt"
tail -n 2 "$REC/tags-over-walker-100.txt" | cut -c1-500; tail -n 2 "$REC/tags-over-walker-200.txt" | cut -c1-500
node "$SNAP/tools/heads-record.mjs" "$SNAP" A "$REC/heads.json" | tail -1
node "$SNAP/tools/kept-once.mjs" "$SNAP" A "$REC/kept-once.json" | tail -1
node "$SNAP/tools/pass-cover.mjs" "$SNAP" "$REC/pass-cover.json" A all > "$REC/pass-cover.txt"
tail -2 "$REC/pass-cover.txt" | cut -c1-300
# The review's captures, parts and tags (a review goes to the Lead as text): the stills on the plan's phone (the 430
# phone: its stage shows the most of the painting, so a still can be laid on any of the three stages), at full size;
# the tags on each phone, at 100% and at 200% text.
CAP=$(python3 -I -c "import json,sys; print(json.load(open(sys.argv[1])).get('phone', '390x844'))" "$SNAP/tools/review-plan-A.json")
node "$SNAP/tools/review-capture.mjs" "$SNAP" "$REC/cap" A "$SNAP/tools/review-plan-A.json" "$CAP" 1 | tail -1
python3 -I "$SNAP/tools/review-compose.py" "$REC/cap" "$REC/tiles" 1 25000 | head -1
node "$SNAP/tools/review-tags.mjs" "$SNAP" "$REC/tags.json" A "$SNAP/tools/review-plan-A.json" 390x844 100 | tail -1
node "$SNAP/tools/review-tags.mjs" "$SNAP" "$REC/tags-402.json" A "$SNAP/tools/review-plan-A.json" 402x742 100 | tail -1
node "$SNAP/tools/review-tags.mjs" "$SNAP" "$REC/tags-430.json" A "$SNAP/tools/review-plan-A.json" 430x932 100 | tail -1
node "$SNAP/tools/review-tags.mjs" "$SNAP" "$REC/tags-200.json" A "$SNAP/tools/review-plan-A.json" 390x844 200 | tail -1
node "$SNAP/tools/review-tags.mjs" "$SNAP" "$REC/tags-402-200.json" A "$SNAP/tools/review-plan-A.json" 402x742 200 | tail -1
node "$SNAP/tools/review-tags.mjs" "$SNAP" "$REC/tags-430-200.json" A "$SNAP/tools/review-plan-A.json" 430x932 200 | tail -1
echo "== 2b. what a visit costs to draw (ratios; nothing else may be running on this machine)"
uptime
node "$SNAP/tools/cost-a.mjs" "$SNAP" dev.html 3 "$REC/cost.json" > "$REC/cost.txt"
tail -12 "$REC/cost.txt" | cut -c1-400
uptime

echo "== 3. the page, built into the frozen copy from the records"
node "$SNAP/tools/build-view-a.mjs" "$SNAP/page" "$REC/measure.json" "$REC/check.json" "$REC/face.json" "$REC/shots" "$HASH" "$STATUS" "$SNAP/page/room-a-view-a.html" "$REC/guard-test.txt" "$REC/cost.json"
mkdir -p "$SNAP/page/records"
cp "$REC/measure.json" "$SNAP/page/records/measure.json"
cp "$REC/check.json" "$SNAP/page/records/check.json"
cp "$REC/face.json" "$SNAP/page/records/face.json"
cp "$REC/cost.json" "$SNAP/page/records/cost.json"

echo "== 4. the built page, checked again"
node "$SNAP/tools/check-a.mjs" "$SNAP" room-a-view-a.local.html "$REC/measure.json" "$REC/check-final.json" | tail -12
python3 -I - "$REC/check.json" "$REC/check-final.json" <<'PY'
import json, sys
a, b = (json.load(open(f)) for f in sys.argv[1:3])
for d in (a, b): d.pop('page', None); d.pop('root', None)
print('the built page gives the same record as the dev page' if a == b else 'THE BUILT PAGE GIVES A DIFFERENT RECORD')
if a != b:
    for k in a:
        if a[k] != b.get(k): print('  differs:', k)
PY
HASH2=$(node tools/files-view-a.mjs "$SNAP/page" room-a-view-a.html "$REC/files.json" | tee "$REC/files-summary.json" | python3 -I -c "import sys,json; print(json.load(sys.stdin)['codeHash'])")
cat "$REC/files-summary.json"
if [ "$HASH" != "$HASH2" ]; then echo "THE CODE CHANGED DURING THE RUN"; exit 1; fi
sha256sum "$SNAP/page/room-a-view-a.html" | tee "$REC/page.sha256"
echo "$HASH" > "$REC/code.sha256"
echo "done: $SNAP  $REC  code $HASH"
