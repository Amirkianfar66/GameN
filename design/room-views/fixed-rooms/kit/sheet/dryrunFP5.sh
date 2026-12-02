#!/usr/bin/env bash
# Sheet FP version 5's dry run: the sheet's own tool on its guides, on the records' pictures and on FP-2c, with no picture made.
# Step 1 and 2's inputs and masks as before; the colour check on the empty guide and on FP-1; FP-2c rebuilt from the image records
# with compositeFP2c.py and checked against its pinned pixels; the lift on FP-2c with the outline and split map traced on it (and
# refused on any other kept picture); the colour check on FP-2c with the fitted map; and FP-1's painted lines, the fitted openings,
# the maps and the extended test (moved and as painted) rebuilt from the records in a scratch folder and compared, byte for byte,
# with the published ones. Usage: bash dryrunFP5.sh <records folder>
set -euo pipefail
REC="$(cd "$1" && pwd)"; cd "$(dirname "$0")/pub-fp"; rm -rf _dry; mkdir _dry
T="python3 -I f1_tools.py"; X=FP; x=fp
$T check > _dry/check.txt
$T s1 $X _dry/$x > _dry/s1.json
$T s2 $X img/$x-empty.png _dry/$x > _dry/s2.json
$T colours $X 1 img/$x-empty.png _dry/c1 > _dry/colours1.out
$T colours $X 1 "$REC/img/FP-1.png" _dry/c1r > _dry/colours1r.out || true
python3 -I compositeFP2c.py "$REC" _dry/fp2c > _dry/fp2c.out
$T lift $X "$REC/img/FP-1.png" _dry/fp2c/fp-2c.png _dry/$x-l2 > _dry/lift2.out
$T colours $X 2 _dry/fp2c/fp-2c.png _dry/c2 > _dry/colours2.out || true
if $T lift $X "$REC/img/FP-1.png" "$REC/img/FP-2v4.png" _dry/notpinned > _dry/lift-not-pinned.out 2>&1; then echo 'STOP: the lift ran on a picture other than FP-2c'; exit 1; fi
R=_dry/rebuild; mkdir -p $R/img; cp fitFP.py mapFP.py ext2cFP.py extF.py lift5.py fitedgesF.py openings-fp.json outlines-fp.json edges-fp.json $R/; cp _dry/fp2c/composite-FP2c.json $R/; cp img/fp-regions.png img/fp-empty-regions.png $R/img/
python3 -I $R/fitedgesF.py FP "$REC/img/FP-1.png" $R/edges-fp-painted.json > _dry/fitedges.out
python3 -I $R/fitFP.py "$REC" _dry/fp2c/fp-2c.png $R/openings-fp-fitted.json > _dry/fit.out
python3 -I $R/mapFP.py _dry/fp2c/fp-2c.png > _dry/map.out
python3 -I $R/ext2cFP.py $R/ext2c-fp.json moved > _dry/ext2c.out || true
python3 -I $R/ext2cFP.py $R/ext2c-fp-aspainted.json painted > _dry/ext2c-aspainted.out || true
python3 -I - <<'PY'
import json, hashlib
sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
M = json.load(open('sheet-fp.json')); V = M['kit']['views']['FP']; C = json.load(open('_dry/fp2c/composite-FP2c.json')); L = json.load(open('_dry/fp-l2-lift.json'))
s = {'check': open('_dry/check.txt').read().strip().splitlines()[-1], 'promptsAsManifest': {}, 'alphas': {}, 'lifted': {}, 'missing': L['missing'], 'colours': {},
     'fp2c': {'rebuilt': C['output']['pixelsSha256'] == V['expected']['lift']['keptPixels'], 'pixels': C['output']['pixelsSha256'], 'changed': C['changedAgainstFP1']['pixels'], 'unchangedOutside': C['unchangedOutsideTheOutlines']},
     'liftOnFP2c': L.get('kept', {}).get('isThePinnedKept'), 'liftRefusesAnotherKept': 'is not FP-2c' in open('_dry/lift-not-pinned.out').read(), 'rebuiltSame': {}, 'forTheLead': [], 'accepted': []}
for step in V['prompts']:
    j = json.load(open(f'_dry/{step}.json')); s['promptsAsManifest'][step] = j['prompt']['sha256'] == V['prompts'][step]['sha256']
    if step != 's1': s['alphas'][step] = j['rawMaskAlpha'] == V['expected'][step]['rawMaskAlpha']
s['lifted']['lift (FP-2c)'] = {k: v['px'] for k, v in L['pieces'].items()}
for n, f in (('1 (the empty guide)', '_dry/c1-colours.json'), ('1 (FP-1)', '_dry/c1r-colours.json'), ('2 (FP-2c, the fitted map)', '_dry/c2-colours.json')):
    j = json.load(open(f)); s['colours'][n] = j['pass']; fails = [k for k, v in j['result'].items() if not v]
    if fails == ['accents only the base, the lamps and the capsule'] and n.startswith('2') and j['accents']['strayShare'] <= 0.00224:
        s['accepted'].append(f"colours {n}: stray accents {round(100 * j['accents']['strayShare'], 3)} %, the lamp's light on the furniture, under the note the Lead accepted (about 17:17 and 18:01 UTC)")
    elif fails: s['forTheLead'].append(f"colours {n}: " + ', '.join(fails))
for pub, reb in (('openings-fp-fitted.json', '_dry/rebuild/openings-fp-fitted.json'), ('maps-fp.json', '_dry/rebuild/maps-fp.json'), ('img/fp-place-2c.png', '_dry/rebuild/img/fp-place-2c.png'), ('img/fp-split-2c.png', '_dry/rebuild/img/fp-split-2c.png'),
                 ('img/fp-regions-fitted.png', '_dry/rebuild/img/fp-regions-fitted.png'), ('img/fp-openings-fitted.png', '_dry/rebuild/img/fp-openings-fitted.png'), ('composite-FP2c.json', '_dry/fp2c/composite-FP2c.json'),
                 ('edges-fp-painted.json', '_dry/rebuild/edges-fp-painted.json'), ('ext2c-fp.json', '_dry/rebuild/ext2c-fp.json'), ('ext2c-fp-aspainted.json', '_dry/rebuild/ext2c-fp-aspainted.json')):
    s['rebuiltSame'][pub] = sha(pub) == sha(reb)
s['pass'] = (s['check'] == 'all files and expected hashes match' and all(s['promptsAsManifest'].values()) and all(s['alphas'].values()) and not s['missing'] and s['colours']['1 (the empty guide)'] and s['colours']['1 (FP-1)']
             and s['fp2c']['rebuilt'] and s['liftOnFP2c'] and s['liftRefusesAnotherKept'] and all(s['rebuiltSame'].values()))
json.dump(s, open('_dry/summary.json', 'w'), indent=1); print(json.dumps(s))
PY
