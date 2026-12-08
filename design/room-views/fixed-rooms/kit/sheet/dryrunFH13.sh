#!/usr/bin/env bash
# Sheet FH version 1.3's dry run: the sheet's own tool (version 1.3) on its guides, on the records' pictures and on FH-2c, with no
# picture made. Step 1 and 2's inputs and masks as version 1's dry run; the colour check on the empty guide and on FH-1; FH-2c
# rebuilt from the image records with compositeFH2c.py and checked against its pinned pixels; the lift on FH-2c with the outline
# and split map traced on it (and refused on any other kept picture); the colour check on FH-2c with the fitted map; and the
# fits, the maps and the patients rebuilt from the records in a scratch folder and compared, byte for byte, with the published ones.
# Usage: bash dryrunFH13.sh <records folder>
set -euo pipefail
REC="$(cd "$1" && pwd)"; cd "$(dirname "$0")/pub-fh"; rm -rf _dry; mkdir _dry
T="python3 -I f1_tools.py"; X=FH; x=fh
$T check > _dry/check.txt
$T s1 $X _dry/$x > _dry/s1.json
$T s2 $X img/$x-empty.png _dry/$x > _dry/s2.json
$T colours $X 1 img/$x-empty.png _dry/c1 > _dry/colours1.out
$T colours $X 1 "$REC/img/FH-1.png" _dry/c1r > _dry/colours1r.out || true
python3 -I compositeFH2c.py "$REC" _dry/fh2c > _dry/fh2c.out
$T lift $X "$REC/img/FH-1.png" _dry/fh2c/fh-2c.png _dry/$x-l2 > _dry/lift2.out
$T colours $X 2 _dry/fh2c/fh-2c.png _dry/c2 > _dry/colours2.out
if $T lift $X "$REC/img/FH-1.png" "$REC/img/FH-2.png" _dry/notpinned > _dry/lift-not-pinned.out 2>&1; then echo 'STOP: the lift ran on a picture other than FH-2c'; exit 1; fi
R=_dry/rebuild; mkdir -p $R/img; cp fitFH.py mapFH.py patientsFH.py lift5.py openings-fh.json $R/; cp _dry/fh2c/composite-FH2c.json $R/; cp img/fh-regions.png img/fh-empty-regions.png $R/img/
python3 -I $R/fitFH.py "$REC" _dry/fh2c/fh-2c.png > _dry/fit.out
python3 -I $R/mapFH.py _dry/fh2c/fh-2c.png > _dry/map.out
python3 -I $R/patientsFH.py _dry/fh2c/fh-2c.png > _dry/patients.out
python3 -I - <<'PY'
import json, hashlib
sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
M = json.load(open('sheet-fh.json')); V = M['kit']['views']['FH']; C = json.load(open('_dry/fh2c/composite-FH2c.json')); L = json.load(open('_dry/fh-l2-lift.json'))
s = {'check': open('_dry/check.txt').read().strip().splitlines()[-1], 'promptsAsManifest': {}, 'alphas': {}, 'lifted': {}, 'missing': L['missing'], 'colours': {},
     'fh2c': {'rebuilt': C['output']['pixelsSha256'] == V['expected']['lift']['keptPixels'], 'pixels': C['output']['pixelsSha256'], 'changed': C['changedAgainstFH1']['pixels'], 'unchangedOutside': C['unchangedOutsideTheOutlines']},
     'liftOnFH2c': L.get('kept', {}).get('isThePinnedKept'), 'liftRefusesAnotherKept': 'is not FH-2c' in open('_dry/lift-not-pinned.out').read(), 'rebuiltSame': {}}
for step in V['prompts']:
    j = json.load(open(f'_dry/{step}.json')); s['promptsAsManifest'][step] = j['prompt']['sha256'] == V['prompts'][step]['sha256']
    if step != 's1': s['alphas'][step] = j['rawMaskAlpha'] == V['expected'][step]['rawMaskAlpha']
s['lifted']['lift (FH-2c)'] = {k: v['px'] for k, v in L['pieces'].items()}
for n, f in (('1 (the empty guide)', '_dry/c1-colours.json'), ('1 (FH-1)', '_dry/c1r-colours.json'), ('2 (FH-2c)', '_dry/c2-colours.json')): s['colours'][n] = json.load(open(f))['pass']
for pub, reb in (('openings-fh-fitted.json', '_dry/rebuild/openings-fh-fitted.json'), ('maps-fh.json', '_dry/rebuild/maps-fh.json'), ('patients-fh-fitted.json', '_dry/rebuild/patients-fh-fitted.json'),
                 ('img/fh-place-2c.png', '_dry/rebuild/img/fh-place-2c.png'), ('img/fh-split-2c.png', '_dry/rebuild/img/fh-split-2c.png'), ('img/fh-regions-fitted.png', '_dry/rebuild/img/fh-regions-fitted.png'),
                 ('img/fh-openings-fitted.png', '_dry/rebuild/img/fh-openings-fitted.png'), ('composite-FH2c.json', '_dry/fh2c/composite-FH2c.json')):
    s['rebuiltSame'][pub] = sha(pub) == sha(reb)
s['pass'] = (s['check'] == 'all files and expected hashes match' and all(s['promptsAsManifest'].values()) and all(s['alphas'].values()) and not s['missing'] and s['colours']['1 (the empty guide)'] and s['colours']['2 (FH-2c)']
             and s['fh2c']['rebuilt'] and s['liftOnFH2c'] and s['liftRefusesAnotherKept'] and all(s['rebuiltSame'].values()))
json.dump(s, open('_dry/summary.json', 'w'), indent=1); print(json.dumps(s))
PY
