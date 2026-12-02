#!/usr/bin/env bash
# A fixed room's sheet (FC, FH, FJ or FP), the whole build: the guides (guideF.mjs, rendered by render.cjs), a PNG whose bytes spell a
# word on the Designer team's scan list by chance re-encoded losslessly (scanfixF.py), the masks and kit (kitF.py), the camera report
# (reportF.mjs, from the plan page's checks), the extended test's map for FC and FP (edgesmapF.py), the phone crops (cropsF.py), the colour check's calibration on the guides
# (colour-check-f1.py), the manifest and publishing folder (buildF.mjs), the dry run (dryrunF.sh) and the page (sheetF.mjs). Calls no
# service; generates no picture. Usage: bash makeF.sh <FC|FH|FJ|FP>
set -euo pipefail
cd "$(dirname "$0")"
X="$1"; x=$(echo "$X" | tr 'A-Z' 'a-z'); SCAN=../../roomb/pv8/_scan-words.txt
node guideF.mjs "$X" > /dev/null
svgs=$(ls $x-empty.svg $x-guide-s2.svg $x-regions.svg $x-empty-regions.svg $x-furniture.svg $x-stations.svg $x-openings.svg $x-empty-annotated.svg $x-preview.svg $x-guide.svg $x-capsule.svg $x-capsule-label.svg 2>/dev/null || true)
node render.cjs $svgs
python3 -I scanfixF.py $SCAN $x-*.png
# from FP version 4 (the Lead, 29 November): the long edges as step 1's accepted picture paints them, for the extended test
STEP1=$(case "$X" in FP) echo ../_dl-fp2/img/FP-1.png;; FC) echo ../_dl-fc2/img/FC-1v3.png;; esac)
if [ -n "$STEP1" ]; then [ -f "$STEP1" ] || { echo "STOP: step 1's picture $STEP1 is missing"; exit 1; }; python3 -I fitedgesF.py "$X" "$STEP1" edges-$x-painted.json > /dev/null; fi
python3 -I kitF.py "$X" > /dev/null
if [ "$X" = FC ] || [ "$X" = FP ]; then python3 -I edgesmapF.py "$X" > /dev/null; python3 -I scanfixF.py $SCAN $x-edges.png; fi
if [ "$X" = FC ]; then python3 -I capsulecropF.py > /dev/null; python3 -I scanfixF.py $SCAN fc-capsule-v4.png; fi
python3 -I scanfixF.py $SCAN $x-place*.png $x-split*.png
node reportF.mjs "$X" > /dev/null
python3 -I cropsF.py $x > /dev/null
python3 -I scanfixF.py $SCAN $x-phone-*.png
for pair in "empty empty-regions" "guide-s2 regions"; do set -- $pair; python3 -I colour-check-f1.py "$X" $x-$1.png $x-$2.png --json _cal-$x-$1.json > /dev/null || { echo "STOP: the colour check fails on the guide $x-$1.png"; exit 1; }; done
if [ -f $x-guide.png ]; then python3 -I colour-check-f1.py "$X" $x-guide.png $x-regions.png --json _cal-$x-guide.json > /dev/null || { echo "STOP: the colour check fails on the guide $x-guide.png"; exit 1; }; fi
node buildF.mjs "$X"
bash dryrunF.sh "$X" > /dev/null
node sheetF.mjs "$X"
python3 -I -c "import json; s=json.load(open('pub-$x/_dry/summary.json')); print('dry run:', 'pass' if s['pass'] else 'FAIL', '|', s['check'], '| prompts', s['promptsAsManifest'], '| alphas', s['alphas'], '| lifted', s['lifted'], '| missing', s['missing'], '| colours', s['colours'])"
