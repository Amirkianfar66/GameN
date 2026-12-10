# Sheet FH version 1.3 from version 1.2's published folder (pub-fh, checked against its read-back _rb-fh12): FH-2c's outlines on the
# ink's outer edge (the Lead's call of 28 November 2026, about 21:47 UTC), with the outer-ink check in its record; the maps, the fits
# and the patients run again on it; the lift, the colours and the openings test run again; the tool at version 1.3; the manifest patched.
import hashlib, json, os, shutil, sys, importlib.util
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); PUB = os.path.join(D, 'pub-fh'); RB = os.path.join(D, '_rb-fh12'); W3 = os.path.join(D, 'fh13')
sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest(); bsha = lambda b: hashlib.sha256(b).hexdigest()
v12 = json.load(open(os.path.join(RB, 'sheet-fh.json')))
assert sha(os.path.join(RB, 'sheet-fh.json')) == '997e450e4203664328c5be4e7ee046e2654250674e09c07312c3cde2d6d58871'
NEW = {'compositeFH2c.py': 'compositeFH2c.py', 'composite-FH2c.json': 'fh2c/out13/composite-FH2c.json', 'fitFH.py': 'fitFH.py', 'patientsFH.py': 'patientsFH.py',
       'openings-fh-fitted.json': 'fh13/openings-fh-fitted.json', 'patients-fh-fitted.json': 'fh13/patients-fh-fitted.json', 'maps-fh.json': 'fh13/maps-fh.json',
       'img/fh-place-2c.png': 'fh13/img/fh-place-2c.png', 'img/fh-split-2c.png': 'fh13/img/fh-split-2c.png', 'img/fh-regions-fitted.png': 'fh13/img/fh-regions-fitted.png',
       'f1_tools.py': 'f1_tools.py', 'zoomsFH13.py': 'zoomsFH13.py', 'img/check/h3-left-fh2c.png': 'fh13/check13/h3-left-fh2c.png', 'img/check/h1-foot-fh2c.png': 'fh13/check13/h1-foot-fh2c.png'}
files = json.load(open(os.path.join(PUB, '_files.json')))
for f in files:
    if sha(os.path.join(RB, f)) != sha(os.path.join(PUB, f)): sys.exit(f'STOP: {f} differs from version 1.2')
for a, b in (('fitFH.py', 'fh13/fitFH.py'), ('mapFH.py', 'fh13/mapFH.py'), ('patientsFH.py', 'fh13/patientsFH.py')):
    if sha(os.path.join(D, a)) != sha(os.path.join(D, b)): sys.exit(f'STOP: {a} is not the script that made the outputs')
# what version 1.3 leaves as it was: the openings fitted and the patients move not at all (their files differ only in the picture pin);
# the fitted openings map, the fold lines, the views and the plate check are version 1.2's
for f in ('openings-fh-fitted.json', 'patients-fh-fitted.json'):
    a, b = json.load(open(os.path.join(RB, f))), json.load(open(os.path.join(W3, f)))
    for x in (a, b): (x.get('pictures', {}).get('FH-2c') or x['picture']).pop('pixelsSha256')
    if a != b: sys.exit(f'STOP: {f} moved')
assert sha(os.path.join(W3, 'img/fh-openings-fitted.png')) == sha(os.path.join(RB, 'img/fh-openings-fitted.png'))
assert json.load(open(os.path.join(W3, 'maps-fh.json')))['lines'] == json.load(open(os.path.join(RB, 'maps-fh.json')))['lines']
assert sha(os.path.join(D, 'views-fh.json')) == sha(os.path.join(RB, 'views-fh.json'))
assert json.load(open(os.path.join(W3, 'pc', 'platecheck-fh.json'))) == json.load(open(os.path.join(RB, 'platecheck-fh.json')))
for to, frm in NEW.items():
    os.makedirs(os.path.dirname(os.path.join(PUB, to)) or PUB, exist_ok=True); shutil.copyfile(os.path.join(D, frm), os.path.join(PUB, to))
files = sorted(set(files) | set(NEW)); json.dump(files, open(os.path.join(PUB, '_files.json'), 'w'), indent=1)
H = lambda f: {'published': f, 'sha256': sha(os.path.join(PUB, f))}
J = lambda f: json.load(open(os.path.join(PUB, f)))
C, C12, MP, MP12 = J('composite-FH2c.json'), json.load(open(os.path.join(RB, 'composite-FH2c.json'))), J('maps-fh.json'), json.load(open(os.path.join(RB, 'maps-fh.json')))
M = json.loads(json.dumps(v12)); V = M['kit']['views']['FH']
M['version'] = '1.3'; M['date'] = '2026-11-29'
for k, f in (('regions', 'img/fh-regions-fitted.png'), ('placeLift', 'img/fh-place-2c.png'), ('splitLift', 'img/fh-split-2c.png')): V['files'][k] = H(f)
REC = os.path.join(D, 'fh2c', 'rec'); s1 = np.array(Image.open(os.path.join(REC, 'img/FH-1.png')).convert('RGB')); c2p = os.path.join(D, 'fh2c', 'out13', 'fh-2c.png'); k2 = np.array(Image.open(c2p).convert('RGB'))
assert bsha(k2.tobytes()) == C['output']['pixelsSha256'] and sha(c2p) == C['output']['sha256']
pl = np.array(Image.open(os.path.join(PUB, 'img/fh-place-2c.png')).convert('L')) > 127; sp = np.array(Image.open(os.path.join(PUB, 'img/fh-split-2c.png')).convert('L'))
V['expected']['lift'].update({'maskedShare': round(float(pl.mean()), 4), 'rawMaskAlpha': bsha(np.where(pl, 0, 255).astype(np.uint8).tobytes()), 'keptPixels': C['output']['pixelsSha256'], 'keptFileSha256': C['output']['sha256']})
M['kit']['tool'] = {'file': 'f1_tools.py', 'sha256': sha(os.path.join(PUB, 'f1_tools.py')), 'version': '1.3'}
more = {f['published']: f for f in M['kit']['more']}
for f in ('openings-fh-fitted.json', 'composite-FH2c.json', 'maps-fh.json', 'patients-fh-fitted.json', 'compositeFH2c.py', 'fitFH.py', 'patientsFH.py', 'zoomsFH13.py', 'img/check/h3-left-fh2c.png', 'img/check/h1-foot-fh2c.png'): more[f] = H(f)
for f in more.values(): assert f['sha256'] == sha(os.path.join(PUB, f['published'])), f['published']
M['kit']['more'] = list(more.values())
S = {s['step']: s for s in M['steps']}
S[2]['done'] = "FH-2: its berths accepted where step 2's raw paints them (raw 58b4c0ac…); its kept picture (9d5d3fe1…) superseded by FH-2c, the raw's berths composited on FH-1 in code, its shadows by the Lead's rule (version 1.2), its outlines on the ink's outer edge (version 1.3)"
# the lift, the colours and the openings test on FH-2c version 1.3, as before
spec = importlib.util.spec_from_file_location('lift5', os.path.join(PUB, 'lift5.py')); L5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(L5)
b, alpha = L5.matte(s1, k2, pl)
lift = {n: {'px': int((b & (sp == g)).sum()), 'shareOfItsOutline': round(float((b & (sp == g)).sum() / (sp == g).sum()), 4)} for n, g in V['splitLift'].items()}
spec = importlib.util.spec_from_file_location('cc', os.path.join(PUB, 'colour-check-f1.py')); cc = importlib.util.module_from_spec(spec); spec.loader.exec_module(cc)
r = cc.check('FH', c2p, os.path.join(PUB, 'img/fh-regions-fitted.png'))
def clear_gap(a, bm, limit=200):
    if (a & bm).any(): return -1
    g = a.copy(); k = 0
    while not (g & bm).any() and k < limit: g = L5.grow(g, 1); k += 1
    return k - 1
def inside_by(a, mask, limit=60): return -1 if (a & ~mask).any() else clear_gap(a, ~mask, limit)
om = np.array(Image.open(os.path.join(PUB, 'img/fh-openings-fitted.png')).convert('L')); place_v1 = np.array(Image.open(os.path.join(PUB, 'img/fh-place.png')).convert('L')) > 127
GREY = {o['name']: o['grey'] for o in J('openings-fh.json')['openings']}; OF = J('openings-fh-fitted.json')['openings']; test = []
for o in OF:
    m = om == GREY[o['name']]; e = {'name': o['name'], 'kind': o['kind'], 'picture': o['picture'], 'px': int(m.sum())}
    if o['picture'] == 'FH-1': e.update({'clearOfStep2MaskPx': clear_gap(m, place_v1), 'clearOfPaintedBerthsPx': clear_gap(m, pl)}); e['passes'] = e['clearOfStep2MaskPx'] >= 15 and e['clearOfPaintedBerthsPx'] >= 15
    else: h = o['name'].split()[1]; e['insideHeadPiecePx'] = inside_by(m, sp == V['splitLift'][f'berth {h} head']); e['passes'] = e['insideHeadPiecePx'] >= 2
    test.append(e)
was = {o['name']: o for o in v12['v11']['openingsTest']['openings']}
M['v13'] = {
 'status': 'Version 1.3 · FH-2c’s outlines on the ink’s outer edge · for the Lead’s review',
 'what': "Version 1.3 corrects FH-2c's outlines: each live-wire point now moves along its outward normal, so the outlines sit on the ink's outer edge and the raw's outer ink lines are kept. The record carries the outer-ink check. FH-2c is pinned again; the maps, the lift, the colours and the openings test are run again on it. The openings fitted, the status lamps and the patients do not move; the views and the plate check read the same.",
 'calls': [{'at': '21:47 UTC', 'call': 'FH-2c corrected now, before the owner page, after FJ-2c: the outward normal, the outlines on the ink’s outer edge, the outer-ink check in the record (median, 90th percentile, max; the target a median of 0.5 px or less). The lift, colours FH 2, the openings test and the 24 view runs run again; the patients and the openings should not move.'}],
 'fh2c': {'output': C['output'], 'previous': C['previous'], 'outerInkCheck': C['outerInkCheck'], 'changedAgainstFH1': C['changedAgainstFH1'], 'unchangedOutsideTheOutlines': C['unchangedOutsideTheOutlines'],
          'shadows': {k: v for k, v in C['shadows'].items() if k != 'how'}, 'boxes': {n: v['box'] for n, v in C['outlines'].items()}, 'boxesV12': {n: v['box'] for n, v in C12['outlines'].items()}},
 'maps': {'pieces': {n: {'v12': MP12['pieces'][n], 'v13': MP['pieces'][n]} for n in MP['pieces']}, 'placeShare': {'v12': MP12['place']['share'], 'v13': MP['place']['share']}, 'foldLines': 'as version 1.2’s'},
 'lift': {'pieces': lift, 'missing': [k for k, v in lift.items() if not v['px']]},
 'colours2': {'pass': r['pass'], 'result': r['result'], 'openings': r['areas']['openings'], 'wallsAndFloor': {k: r['areas']['walls and floor'][k] for k in ('inBase', 'grey', 'foreignTotal', 'medianL', 'medianHueOfReadable')}},
 'openingsTest': {'rule': v12['v11']['openingsTest']['rule'], 'openings': test, 'passed': all(e['passes'] for e in test),
                  'changes': {e['name']: {k: [was[e['name']].get(k), e.get(k)] for k in ('clearOfStep2MaskPx', 'clearOfPaintedBerthsPx', 'insideHeadPiecePx') if was[e['name']].get(k) != e.get(k)} for e in test if any(was[e['name']].get(k) != e.get(k) for k in ('clearOfStep2MaskPx', 'clearOfPaintedBerthsPx', 'insideHeadPiecePx'))}},
 'unchanged': {'openings': 'openings-fh-fitted.json differs from version 1.2 only in its picture pin: no opening or lamp moves',
               'patients': 'patients-fh-fitted.json differs from version 1.2 only in its picture pin: no patient moves or changes size',
               'views': 'views-fh.json is version 1.2’s byte for byte: the 24 runs read the same', 'plateCheck': 'platecheck-fh.json reads the same'},
 'images': {'h3Left': 'img/check/h3-left-fh2c.png', 'h1Foot': 'img/check/h1-foot-fh2c.png', 'label': 'AI-generated: code-drawn marks on AI-generated pictures, for checking only, not assets'}}
json.dump(M, open(os.path.join(PUB, 'sheet-fh.json'), 'w'), indent=1)
print('manifest', sha(os.path.join(PUB, 'sheet-fh.json')), '| files', len(files), '| FH-2c', C['output']['sha256'][:12], C['output']['pixelsSha256'][:12], '| lift', {k: v['px'] for k, v in lift.items()},
      '| colours2', r['pass'], '| openings test', M['v13']['openingsTest']['passed'], M['v13']['openingsTest']['changes'])
