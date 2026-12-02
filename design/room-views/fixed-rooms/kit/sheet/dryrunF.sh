#!/usr/bin/env bash
# A fixed room's dry run: the sheet's own tool on its guides, with no picture made. The empty guide stands in for step 1's picture,
# the step-2 guide for step 2's raw edit and the full guide for step 3's: each step's input, mask and prompt are staged, the edits
# kept, the pieces lifted, and the colour check run on all three. It shows the kit works end to end and that every piece can be
# lifted; it says nothing about a painted picture. Usage: bash dryrunF.sh <FC|FH|FJ|FP> (from the sheet folder's parent).
set -euo pipefail
X="$1"; x=$(echo "$X" | tr 'A-Z' 'a-z'); cd "$(dirname "$0")/pub-$x"; rm -rf _dry; mkdir _dry
T="python3 -I f1_tools.py"
$T check > _dry/check.txt
$T s1 "$X" _dry/$x > _dry/s1.json
$T s2 "$X" img/$x-empty.png _dry/$x > _dry/s2.json
$T keep "$X" img/$x-empty.png img/$x-guide-s2.png _dry/$x-kept2.png > _dry/keep2.json
$T lift "$X" img/$x-empty.png _dry/$x-kept2.png _dry/$x-l2 > _dry/lift2.out
$T colours "$X" 1 img/$x-empty.png _dry/c1 > _dry/colours1.out
$T colours "$X" 2 _dry/$x-kept2.png _dry/c2 > _dry/colours2.out
if [ -f img/$x-place3.png ]; then
  $T s3 "$X" _dry/$x-kept2.png _dry/$x > _dry/s3.json
  $T keep3 "$X" _dry/$x-kept2.png img/$x-guide.png _dry/$x-kept3.png > _dry/keep3.json
  $T lift3 "$X" _dry/$x-kept2.png _dry/$x-kept3.png _dry/$x-l3 > _dry/lift3.out
  $T colours "$X" 3 _dry/$x-kept3.png _dry/c3 > _dry/colours3.out
fi
python3 -I - "$X" "$x" <<'PY'
import json, sys, glob, os
X, x = sys.argv[1], sys.argv[2]; M = json.load(open(glob.glob('sheet-*.json')[0])); V = M['kit']['views'][X]
s = {'check': open('_dry/check.txt').read().strip().splitlines()[-1], 'promptsAsManifest': {}, 'alphas': {}, 'lifted': {}, 'missing': [], 'colours': {}}
for step in V['prompts']:
    j = json.load(open(f'_dry/{step}.json')); s['promptsAsManifest'][step] = j['prompt']['sha256'] == V['prompts'][step]['sha256']
    if step != 's1': s['alphas'][step] = j['rawMaskAlpha'] == V['expected'][step]['rawMaskAlpha']
for f, step in (('_dry/' + x + '-l2-lift.json', 's2'), ('_dry/' + x + '-l3-lift3.json', 's3')):
    if os.path.exists(f): j = json.load(open(f)); s['lifted'][step] = {k: v['px'] for k, v in j['pieces'].items()}; s['missing'] += j['missing']
for n in (1, 2, 3):
    f = f'_dry/c{n}-colours.json'
    if os.path.exists(f): s['colours'][n] = json.load(open(f))['pass']
s['pass'] = s['check'] == 'all files and expected hashes match' and all(s['promptsAsManifest'].values()) and all(s['alphas'].values()) and not s['missing'] and all(s['colours'].values())
json.dump(s, open('_dry/summary.json', 'w'), indent=1); print(json.dumps(s))
PY
