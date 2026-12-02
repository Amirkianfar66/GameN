#!/usr/bin/env bash
# Sheet FJ version 1.2's dry run: the sheet's own tool (version 1.2) on its guides and on FJ-2c, with no picture made. Steps 1 and 2
# as before (the empty guide for step 1's picture, the step-2 guide for step 2's raw edit); FJ-2c rebuilt from the image records with
# compositeFJ2c.py and checked against its pinned pixels; step 3 staged on FJ-2c itself with the hatch at B, the full guide standing
# in for step 3's raw edit, kept and lifted; the colour check on FJ-2c and on step 3's stand-in with version 1.2's map; and the fits,
# the maps and the openings test rebuilt from the records in a scratch folder and compared, byte for byte, with the published ones.
# Usage: bash dryrunFJ12.sh <records folder>
set -euo pipefail
REC="$(cd "$1" && pwd)"; cd "$(dirname "$0")/pub-fj"; rm -rf _dry; mkdir _dry
T="python3 -I f1_tools.py"; X=FJ; x=fj
$T check > _dry/check.txt
$T s1 $X _dry/$x > _dry/s1.json
$T s2 $X img/$x-empty.png _dry/$x > _dry/s2.json
$T keep $X img/$x-empty.png img/$x-guide-s2.png _dry/$x-kept2.png > _dry/keep2.json
$T lift $X img/$x-empty.png _dry/$x-kept2.png _dry/$x-l2 > _dry/lift2.out
$T colours $X 1 img/$x-empty.png _dry/c1 > _dry/colours1.out
python3 -I compositeFJ2c.py "$REC" _dry/fj2c > _dry/fj2c.out
$T colours $X 2 _dry/fj2c/fj-2c.png _dry/c2 > _dry/colours2.out
$T s3 $X _dry/fj2c/fj-2c.png _dry/$x > _dry/s3.json
$T keep3 $X _dry/fj2c/fj-2c.png img/$x-guide.png _dry/$x-kept3.png > _dry/keep3.json
$T lift3 $X _dry/fj2c/fj-2c.png _dry/$x-kept3.png _dry/$x-l3 > _dry/lift3.out
$T colours $X 3 _dry/$x-kept3.png _dry/c3 > _dry/colours3.out
if $T s3 $X _dry/$x-kept2.png _dry/notpinned > _dry/s3-not-pinned.out 2>&1; then echo 'STOP: s3 ran on a picture other than FJ-2c'; exit 1; fi
R=_dry/rebuild; mkdir -p $R/img; cp fitFJ.py mapFJ.py hatchtestFJ.py lift5.py openings-fj.json $R/; cp _dry/fj2c/composite-FJ2c.json $R/; cp img/fj-regions.png img/fj-empty-regions.png img/fj-place3.png $R/img/
python3 -I $R/fitFJ.py "$REC" > _dry/fit.out
python3 -I $R/mapFJ.py > _dry/map.out
python3 -I $R/hatchtestFJ.py _dry/fj2c/fj-2c.png > _dry/hatchtest.out
python3 -I - <<'PY'
import json, hashlib
sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
M = json.load(open('sheet-fj.json')); V = M['kit']['views']['FJ']; C = json.load(open('_dry/fj2c/composite-FJ2c.json'))
s = {'check': open('_dry/check.txt').read().strip().splitlines()[-1], 'promptsAsManifest': {}, 'alphas': {}, 'lifted': {}, 'missing': [], 'colours': {},
     'fj2c': {'rebuilt': C['output']['pixelsSha256'] == V['expected']['s3']['startPixels'], 'pixels': C['output']['pixelsSha256'], 'changed': C['changedAgainstFJ2']['pixels']},
     's3StartsFromFJ2c': json.load(open('_dry/s3.json'))['picture'].get('isThePinnedStart'), 's3RefusesAnotherStart': 'is not FJ-2c' in open('_dry/s3-not-pinned.out').read(), 'rebuiltSame': {}}
for step in V['prompts']:
    j = json.load(open(f'_dry/{step}.json')); s['promptsAsManifest'][step] = j['prompt']['sha256'] == V['prompts'][step]['sha256']
    if step != 's1': s['alphas'][step] = j['rawMaskAlpha'] == V['expected'][step]['rawMaskAlpha']
for f, step in (('_dry/fj-l2-lift.json', 's2'), ('_dry/fj-l3-lift3.json', 's3')):
    j = json.load(open(f)); s['lifted'][step] = {k: v['px'] for k, v in j['pieces'].items()}; s['missing'] += j['missing']
for n in (1, 2, 3): s['colours'][n] = json.load(open(f'_dry/c{n}-colours.json'))['pass']
for pub, reb in (('openings-fj-fitted.json', '_dry/rebuild/openings-fj-fitted.json'), ('img/fj-regions-fitted.png', '_dry/rebuild/img/fj-regions-fitted.png'), ('img/fj-openings-fitted.png', '_dry/rebuild/img/fj-openings-fitted.png'),
                 ('hatchtest-fj.json', '_dry/rebuild/hatchtest-fj.json'), ('composite-FJ2c.json', '_dry/fj2c/composite-FJ2c.json')):
    s['rebuiltSame'][pub] = sha(pub) == sha(reb)
s['pass'] = (s['check'] == 'all files and expected hashes match' and all(s['promptsAsManifest'].values()) and all(s['alphas'].values()) and not s['missing'] and all(s['colours'].values())
             and s['fj2c']['rebuilt'] and s['s3StartsFromFJ2c'] and s['s3RefusesAnotherStart'] and all(s['rebuiltSame'].values()))
json.dump(s, open('_dry/summary.json', 'w'), indent=1); print(json.dumps(s))
PY
