#!/usr/bin/env bash
# Sheet FC version 6's dry run: the sheet's own tool on its guides, on the records' pictures, on FC-2c and on FC-3c, with no picture
# made. Steps 1 and 2's inputs and masks as before; the colour check on the empty guide and on FC-1 version 3; FC-2c rebuilt from the
# image records with compositeFC2c.py and checked against its pinned pixels; the lift on FC-2c (and refused on any other kept
# picture); the colour check on FC-2c; step 3 staged on FC-2c (its pinned start, and refused on any other); FC-3c rebuilt from step
# 3's raw on the rebuilt FC-2c with compositeFC3c.py and checked against its pinned pixels; the lift3 on FC-3c with the outline and
# split traced on it (and refused on any other kept step-3 picture); the colour check on FC-3c; and the fits, the maps, the end cap
# and both tests rebuilt from the records in a scratch folder and compared, byte for byte, with the published ones.
# Usage: bash dryrunFC6.sh <records folder>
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
python3 -I compositeFC3c.py "$REC" _dry/fc2c/fc-2c.png _dry/fc3c > _dry/fc3c.out
$T lift3 $X _dry/fc2c/fc-2c.png _dry/fc3c/fc-3c.png _dry/$x-l3 > _dry/lift3.out
if $T lift3 $X _dry/fc2c/fc-2c.png "$REC/img/FC-3.png" _dry/notpinned3 > _dry/lift3-not-pinned.out 2>&1; then echo 'STOP: the lift3 ran on a picture other than FC-3c'; exit 1; fi
$T colours $X 3 _dry/fc3c/fc-3c.png _dry/c3 > _dry/colours3.out || true
R=_dry/rebuild; mkdir -p $R/img $R/_s3; cp fitFC.py mapFC.py endcapFC.py ext2cFC.py ext3cFC.py extF.py lift5.py openings-fc.json outlines-fc.json edges-fc.json edges-fc-painted.json $R/; cp _dry/fc2c/composite-FC2c.json _dry/fc3c/composite-FC3c.json $R/; cp img/fc-regions.png img/fc-empty-regions.png img/fc-place3.png $R/img/
python3 -I $R/fitFC.py _dry/fc2c/fc-2c.png $R/openings-fc-fitted.json _dry/fc3c/fc-3c.png > _dry/fit.out
python3 -I $R/mapFC.py _dry/fc2c/fc-2c.png _dry/fc3c/fc-3c.png > _dry/map.out
python3 -I $R/endcapFC.py _dry/fc2c/fc-2c.png $R/_s3 > _dry/endcap.out
python3 -I $R/ext2cFC.py $R/ext2c-fc.json > _dry/ext2c.out || true
python3 -I $R/ext3cFC.py $R/ext3c-fc.json > _dry/ext3c.out || true
python3 -I - <<'PY'
import json, hashlib
sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
M = json.load(open('sheet-fc.json')); V = M['kit']['views']['FC']; C = json.load(open('_dry/fc2c/composite-FC2c.json')); C3 = json.load(open('_dry/fc3c/composite-FC3c.json')); L = json.load(open('_dry/fc-l2-lift.json')); L3 = json.load(open('_dry/fc-l3-lift3.json')); S3 = json.load(open('_dry/s3.json'))
s = {'check': open('_dry/check.txt').read().strip().splitlines()[-1], 'promptsAsManifest': {}, 'alphas': {}, 'lifted': {}, 'missing': L['missing'] + L3['missing'], 'colours': {},
     'fc2c': {'rebuilt': C['output']['pixelsSha256'] == V['expected']['lift']['keptPixels'], 'pixels': C['output']['pixelsSha256'], 'changed': C['changedAgainstFC1']['pixels'], 'unchangedOutside': C['unchangedOutsideTheOutlines']},
     'liftOnFC2c': L.get('kept', {}).get('isThePinnedKept'), 'liftRefusesAnotherKept': 'is not FC-2c' in open('_dry/lift-not-pinned.out').read(),
     's3OnFC2c': S3['picture'].get('isThePinnedStart'), 's3RefusesAnotherStart': 'is not FC-2c' in open('_dry/s3-not-pinned.out').read(),
     'fc3c': {'rebuilt': C3['output']['pixelsSha256'] == V['expected']['lift3']['keptPixels'], 'pixels': C3['output']['pixelsSha256'], 'changed': C3['changedAgainstFC2c']},
     'lift3OnFC3c': (L3.get('kept') or {}).get('isThePinnedKept'), 'lift3RefusesAnotherKept': 'is not FC-3c' in open('_dry/lift3-not-pinned.out').read(), 'rebuiltSame': {}, 'forTheLead': [], 'accepted': []}
for step in V['prompts']:
    j = json.load(open(f'_dry/{step}.json')); s['promptsAsManifest'][step] = j['prompt']['sha256'] == V['prompts'][step]['sha256']
    if step != 's1': s['alphas'][step] = j['rawMaskAlpha'] == V['expected'][step]['rawMaskAlpha']
s['lifted']['lift (FC-2c)'] = {k: v['px'] for k, v in L['pieces'].items()}; s['lifted']['lift3 (FC-3c)'] = {k: v['px'] for k, v in L3['pieces'].items()}
for n, f in (('1 (the empty guide)', '_dry/c1-colours.json'), ('1 (FC-1 version 3)', '_dry/c1r-colours.json'), ('2 (FC-2c, the fitted map)', '_dry/c2-colours.json'), ('3 (FC-3c, the fitted map)', '_dry/c3-colours.json')):
    j = json.load(open(f)); s['colours'][n] = j['pass']; fails = [k for k, v in j['result'].items() if not v]
    if fails == ['walls and floor in the base'] and n[0] in '23' and j['areas']['walls and floor']['inBase'] >= 0.598: s['accepted'].append(f"colours {n}: walls and floor in the base {round(100 * j['areas']['walls and floor']['inBase'], 1)} %, under the note the Lead accepted (about 18:30 UTC)")
    elif fails: s['forTheLead'].append(f"colours {n}: " + ', '.join(fails) + f" (walls and floor in the base {round(100 * j['areas']['walls and floor']['inBase'], 1)} %)")
for pub, reb in (('openings-fc-fitted.json', '_dry/rebuild/openings-fc-fitted.json'), ('maps-fc.json', '_dry/rebuild/maps-fc.json'), ('img/fc-place-2c.png', '_dry/rebuild/img/fc-place-2c.png'), ('img/fc-split-2c.png', '_dry/rebuild/img/fc-split-2c.png'),
                 ('img/fc-regions-fitted.png', '_dry/rebuild/img/fc-regions-fitted.png'), ('img/fc-openings-fitted.png', '_dry/rebuild/img/fc-openings-fitted.png'), ('composite-FC2c.json', '_dry/fc2c/composite-FC2c.json'),
                 ('img/fc-place3.png', '_dry/rebuild/_s3/fc-place3.png'), ('img/fc-split3.png', '_dry/rebuild/_s3/fc-split3.png'), ('img/fc-guide-s3.png', '_dry/rebuild/_s3/fc-guide-s3.png'), ('endcap-fc.json', '_dry/rebuild/_s3/endcap-fc.json'), ('ext2c-fc.json', '_dry/rebuild/ext2c-fc.json'),
                 ('composite-FC3c.json', '_dry/fc3c/composite-FC3c.json'), ('img/fc-place3-3c.png', '_dry/rebuild/img/fc-place3-3c.png'), ('img/fc-split3-3c.png', '_dry/rebuild/img/fc-split3-3c.png'), ('ext3c-fc.json', '_dry/rebuild/ext3c-fc.json')):
    s['rebuiltSame'][pub] = sha(pub) == sha(reb)
s['pass'] = (s['check'] == 'all files and expected hashes match' and all(s['promptsAsManifest'].values()) and all(s['alphas'].values()) and not s['missing'] and s['colours']['1 (the empty guide)'] and s['colours']['1 (FC-1 version 3)']
             and s['fc2c']['rebuilt'] and s['liftOnFC2c'] and s['liftRefusesAnotherKept'] and s['s3OnFC2c'] and s['s3RefusesAnotherStart'] and s['fc3c']['rebuilt'] and s['lift3OnFC3c'] and s['lift3RefusesAnotherKept'] and all(s['rebuiltSame'].values()))
json.dump(s, open('_dry/summary.json', 'w'), indent=1); print(json.dumps(s))
PY
