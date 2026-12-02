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
cp -rL page "$SNAP/page"
cp tools/*.mjs tools/*.js tools/*.html tools/*.py tools/*.sh "$SNAP/tools/"
HASH=$(node tools/files-view-a.mjs "$SNAP/page" "" "" | python3 -I -c "import sys,json; print(json.load(sys.stdin)['codeHash'])")
echo "code $HASH"

echo "== 2. the records, on the frozen copy"
node "$SNAP/tools/guard-test.mjs" "$SNAP/page" | tee "$REC/guard-test.txt"
node "$SNAP/tools/measure-a.mjs" "$SNAP" "$REC/measure.json" "" | tail -2
node "$SNAP/tools/face-clear-a.mjs" "$SNAP" "$REC/face.json" | tail -10
node "$SNAP/tools/check-a.mjs" "$SNAP" dev.html "$REC/measure.json" "$REC/check.json" | tail -40
node "$SNAP/tools/shots-a.mjs" "$SNAP" dev.html "$REC/shots" | tail -2
echo "== 2b. what a visit costs to draw (ratios; nothing else may be running on this machine)"
uptime
node "$SNAP/tools/cost-a.mjs" "$SNAP" dev.html 3 "$REC/cost.json" | tail -12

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
echo "done: $SNAP  $REC  code $HASH"
