#!/bin/bash
# Room A, views B to E: the records a review file needs beyond the checks, on a frozen copy: every walker's drawn
# pixels, the tags against the walkers' drawings at both text sizes, the monitors' states and stills, a walk tried
# with a point moved, and the review's captures, parts and tags (on the stills' phone and on the 402 phone).
# Usage: bash tools/review-records.sh <frozen root> <records folder> <view> "<crew ids>" [<crew id> <index> <dx> <piece>]
set -u
SNAP=$1; REC=$2; V=$3; IDS=$4; ALT_ID=${5:-}; ALT_INDEX=${6:-}; ALT_DX=${7:-}; ALT_PIECE=${8:-}
node tools/tags-over-walker.mjs "$SNAP" "$V" "$REC/tags-over-walker-100.json" 100
node tools/tags-over-walker.mjs "$SNAP" "$V" "$REC/tags-over-walker-200.json" 200
node tools/review-capture.mjs "$SNAP" "$REC/cap" "$V" "tools/review-plan-$V.json" 390x844 1 | tail -1
python3 -I tools/review-compose.py "$REC/cap" "$REC/tiles" 0.5 25000
node tools/review-tags.mjs "$SNAP" "$REC/tags.json" "$V" "tools/review-plan-$V.json" 390x844 100 | tail -12 | cut -c1-300
node tools/review-tags.mjs "$SNAP" "$REC/tags-402.json" "$V" "tools/review-plan-$V.json" 402x742 100 | tail -12 | cut -c1-300
echo "done: review records in $REC"
