#!/bin/bash
# Room A, views B to E: finishes a run of tools/run-view.sh that stopped after the tag measures (run D 2 stopped at a
# line that only printed two records' last lines). It runs the steps that were left, on the same frozen copy, into the
# same records folder: nothing that is there is written over. The cost measure comes last, with nothing else running.
# Three records are made with this working copy's tools on the frozen page, because the tools are newer than the
# frozen copy: the guard's test with the station tags' cases, the heads each visitor shows, and the on-stage edges of
# whoever comes in by the stage's side.
# Usage: bash tools/run-view-rest.sh <view> <n> <the code hash the run printed> [crew ids who come in by the side]
set -euo pipefail
cd "$(dirname "$0")/.."
V="$1"; N="$2"; HASH="$3"; SIDE="${4:-}"; SNAP="tools/out/snap-$V$N"; REC="tools/out/rec-$V$N"
for f in cap tiles tags.json tags-402.json cost.json code.sha256 guard-test.txt heads.json; do if [ -e "$REC/$f" ]; then echo "$REC/$f is already there"; exit 1; fi; done
node tools/guard-test.mjs "$SNAP/page" | tee "$REC/guard-test.txt" | tail -1 | cut -c1-300
node tools/heads-record.mjs "$SNAP" "$V" "$REC/heads.json" | tail -5 | cut -c1-300
for id in $SIDE; do for phone in 390x844 402x742 430x932; do node tools/walker-pixels.mjs "$SNAP" "$V" "$id" stocked "$phone" "$REC/pixels/walker-pixels-on-stage-$phone-$id.json" all > "$REC/pixels/walker-pixels-on-stage-$phone-$id.txt"; grep "of the part on the stage\|nothing of the drawing\|PROBLEMS\|no errors" "$REC/pixels/walker-pixels-on-stage-$phone-$id.txt" | cut -c1-260 || true; done; done
node "$SNAP/tools/review-capture.mjs" "$SNAP" "$REC/cap" "$V" "$SNAP/tools/review-plan-$V.json" 390x844 1 | tail -1
python3 -I "$SNAP/tools/review-compose.py" "$REC/cap" "$REC/tiles" 0.5 25000 | head -1
node "$SNAP/tools/review-tags.mjs" "$SNAP" "$REC/tags.json" "$V" "$SNAP/tools/review-plan-$V.json" 390x844 100 | tail -1
node "$SNAP/tools/review-tags.mjs" "$SNAP" "$REC/tags-402.json" "$V" "$SNAP/tools/review-plan-$V.json" 402x742 100 | tail -1
echo "== 2b. what a visit costs to draw (ratios; nothing else may be running on this machine)"
uptime
node "$SNAP/tools/cost.mjs" "$SNAP" "views.html?view=$V" "$V" 3 "$REC/cost.json" | tail -12 | cut -c1-400
uptime
HASH2=$(node tools/files-view.mjs "$SNAP/page" "$V" | python3 -I -c "import sys,json; print(json.load(sys.stdin)['codeHash'])")
if [ "$HASH" != "$HASH2" ]; then echo "THE CODE IS NOT THE RUN'S: $HASH2"; exit 1; fi
echo "$HASH" > "$REC/code.sha256"
echo "done: $SNAP  $REC  code $HASH"
