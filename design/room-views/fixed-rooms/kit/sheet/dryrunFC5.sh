#!/usr/bin/env bash
# Sheet FC version 5's dry run: the sheet's own tool on its guides, on the records' pictures and on FC-2c, with no picture made.
# Step 1 and 2's inputs and masks as before; the colour check on the empty guide and on FC-1 version 3; FC-2c rebuilt from the
# image records with compositeFC2c.py and checked against its pinned pixels; the lift on FC-2c with the outline and split map traced
# on it (and refused on any other kept picture); the colour check on FC-2c with the fitted map; step 3 staged on FC-2c (its pinned
# start), kept with the step-3 guide standing in for the edit, lifted and colour-checked; and the fits, the maps, the end cap and the
# extended test rebuilt from the records in a scratch folder and compared, byte for byte, with the published ones.
# Usage: bash dryrunFC5.sh <records folder>
set -euo pipefail
REC="$(cd "$1" && pwd)"; cd "$(dirname "$0")/pub-fc"; rm -rf _dry; mkdir _dry
T="python3 -I f1_tools.py"; X=FC; x=fc
$T check > _dry/check.txt
$T s1 $X _dry/$x > _dry/s1.json
$T s2 $X img/$x-empty.png _dry/$x > _dry/s2.json
$T colours $X 1 img/$x-empty.png _dry/c1 > _dry/colours1.out
$T colours $X 1 "$REC/img/FC-1v3.png" _dry/c1r > _dry/colours1r.out || true
python3 -I compositeFC2c.py "$REC" _dry/fc2c > _dry/fc2c.out
$T lift $X "$REC/img/FC-1v3.png" _dry/fc2c/fc-2c.png _dry/$x-l2 > _dry/lift2.out
$T colours $X 2 _dry/fc2c/fc-2c.png _dry/c2 > _dry/colours2.out || true
if $T lift $X "$REC/img/FC-1v3.png" "$REC/img/FC-2.png" _dry/notpinned > _dry/lift-not-pinned.out 2>&1; then echo 'STOP: the lift ran on a picture other than FC-2c'; exit 1; fi
$T s3 $X _dry/fc2c/fc-2c.png _dry/$x > _dry/s3.json
if $T s3 $X "$REC/img/FC-2.png" _dry/notstart > _dry/s3-not-pinned.out 2>&1; then echo 'STOP: step 3 staged on a picture other than FC-2c'; exit 1; fi
$T keep3 $X _dry/fc2c/fc-2c.png img/$x-guide-s3.png _dry/$x-kept3.png > _dry/keep3.json
$T lift3 $X _dry/fc2c/fc-2c.png _dry/$x-kept3.png _dry/$x-l3 > _dry/lift3.out
$T colours $X 3 _dry/$x-kept3.png _dry/c3 > _dry/colours3.out || true
R=_dry/rebuild; mkdir -p $R/img $R/_s3; cp fitFC.py mapFC.py endcapFC.py ext2cFC.py extF.py lift5.py openings-fc.json outlines-fc.json edges-fc.json edges-fc-painted.json $R/; cp _dry/fc2c/composite-FC2c.json $R/; cp img/fc-regions.png img/fc-empty-regions.png $R/img/
python3 -I $R/fitFC.py _dry/fc2c/fc-2c.png $R/openings-fc-fitted.json > _dry/fit.out
python3 -I $R/mapFC.py _dry/fc2c/fc-2c.png > _dry/map.out
python3 -I $R/endcapFC.py _dry/fc2c/fc-2c.png $R/_s3 > _dry/endcap.out
python3 -I $R/ext2cFC.py $R/ext2c-fc.json > _dry/ext2c.out || true
python3 -I - <<'PY'
import json, hashlib
sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
M = json.load(open('sheet-fc.json')); V = M['kit']['views']['FC']; C = json.load(open('_dry/fc2c/composite-FC2c.json')); L = json.load(open('_dry/fc-l2-lift.json')); L3 = json.load(open('_dry/fc-l3-lift3.json')); S3 = json.load(open('_dry/s3.json'))
s = {'check': open('_dry/check.txt').read().strip().splitlines()[-1], 'promptsAsManifest': {}, 'alphas': {}, 'lifted': {}, 'missing': L['missing'] + L3['missing'], 'colours': {},
     'fc2c': {'rebuilt': C['output']['pixelsSha256'] == V['expected']['lift']['keptPixels'], 'pixels': C['output']['pixelsSha256'], 'changed': C['changedAgainstFC1']['pixels'], 'unchangedOutside': C['unchangedOutsideTheOutlines']},
     'liftOnFC2c': L.get('kept', {}).get('isThePinnedKept'), 'liftRefusesAnotherKept': 'is not FC-2c' in open('_dry/lift-not-pinned.out').read(),
     's3OnFC2c': S3['picture'].get('isThePinnedStart'), 's3RefusesAnotherStart': 'is not FC-2c' in open('_dry/s3-not-pinned.out').read(), 'rebuiltSame': {}, 'forTheLead': []}
for step in V['prompts']:
    j = json.load(open(f'_dry/{step}.json')); s['promptsAsManifest'][step] = j['prompt']['sha256'] == V['prompts'][step]['sha256']
    if step != 's1': s['alphas'][step] = j['rawMaskAlpha'] == V['expected'][step]['rawMaskAlpha']
s['lifted']['lift (FC-2c)'] = {k: v['px'] for k, v in L['pieces'].items()}; s['lifted']['lift3 (the step-3 guide standing in)'] = {k: v['px'] for k, v in L3['pieces'].items()}
for n, f in (('1 (the empty guide)', '_dry/c1-colours.json'), ('1 (FC-1 version 3)', '_dry/c1r-colours.json'), ('2 (FC-2c, the fitted map)', '_dry/c2-colours.json'), ('3 (the step-3 guide on FC-2c)', '_dry/c3-colours.json')):
    j = json.load(open(f)); s['colours'][n] = j['pass']
    if not j['pass']: s['forTheLead'].append(f"colours {n}: " + ', '.join(k for k, v in j['result'].items() if not v) + f" (walls and floor in the base {round(100 * j['areas']['walls and floor']['inBase'], 1)} %)")
for pub, reb in (('openings-fc-fitted.json', '_dry/rebuild/openings-fc-fitted.json'), ('maps-fc.json', '_dry/rebuild/maps-fc.json'), ('img/fc-place-2c.png', '_dry/rebuild/img/fc-place-2c.png'), ('img/fc-split-2c.png', '_dry/rebuild/img/fc-split-2c.png'),
                 ('img/fc-regions-fitted.png', '_dry/rebuild/img/fc-regions-fitted.png'), ('img/fc-openings-fitted.png', '_dry/rebuild/img/fc-openings-fitted.png'), ('composite-FC2c.json', '_dry/fc2c/composite-FC2c.json'),
                 ('img/fc-place3.png', '_dry/rebuild/_s3/fc-place3.png'), ('img/fc-split3.png', '_dry/rebuild/_s3/fc-split3.png'), ('img/fc-guide-s3.png', '_dry/rebuild/_s3/fc-guide-s3.png'), ('endcap-fc.json', '_dry/rebuild/_s3/endcap-fc.json'), ('ext2c-fc.json', '_dry/rebuild/ext2c-fc.json')):
    s['rebuiltSame'][pub] = sha(pub) == sha(reb)
s['pass'] = (s['check'] == 'all files and expected hashes match' and all(s['promptsAsManifest'].values()) and all(s['alphas'].values()) and not s['missing'] and s['colours']['1 (the empty guide)'] and s['colours']['1 (FC-1 version 3)']
             and s['fc2c']['rebuilt'] and s['liftOnFC2c'] and s['liftRefusesAnotherKept'] and s['s3OnFC2c'] and s['s3RefusesAnotherStart'] and all(s['rebuiltSame'].values()))
json.dump(s, open('_dry/summary.json', 'w'), indent=1); print(json.dumps(s))
PY
