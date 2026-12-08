# Sheet FH version 1.2 from version 1.1's published folder (pub-fh, checked against its read-back): FH-2c's shadows by the Lead's
# rule (about 20:58 UTC), FH-2c pinned again, the lift, the colours, the openings test and the views run again on it.
import hashlib, json, os, shutil, sys, importlib.util
import numpy as np
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__)); PUB = os.path.join(D, 'pub-fh'); RB = os.path.join(D, '_rb-fh11')
sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest(); bsha = lambda b: hashlib.sha256(b).hexdigest()
v11 = json.load(open(os.path.join(RB, 'sheet-fh.json')))
assert sha(os.path.join(RB, 'sheet-fh.json')) == 'b5dac420fc8a9f16bed608ba54d42df7db863f0a56880f6661c3afd7db91057b'
CHK = [f'img/check/{n}' for n in ('zoom-fh2c-h1-side.png', 'zoom-fh2c-h3-foot.png', 'zoom-fh2c-h2-side.png', 'zoom-fh2c-plan-spot.png', 'split-fh2c.png', 'view-fh2c-402.png')]
SHZ = [f'img/check/{n}' for n in ('shadow-cabinet-corner.png', 'shadow-wall-above-h2.png', 'shadow-left-wall.png', 'shadow-right-wall.png')]
NEW = {'composite-FH2c.json': 'fh2c/out12/composite-FH2c.json', 'compositeFH2c.py': 'compositeFH2c.py', 'fitFH.py': 'fitFH.py', 'patientsFH.py': 'patientsFH.py', 'shadowzoomsFH.py': 'shadowzoomsFH.py',
       'openings-fh-fitted.json': 'openings-fh-fitted.json', 'patients-fh-fitted.json': 'patients-fh-fitted.json', 'maps-fh.json': 'maps-fh.json', 'views-fh.json': 'views-fh.json', 'platecheck-fh.json': 'platecheck-fh.json',
       **{f: 'fh2c/checkfh12/' + os.path.basename(f) for f in CHK + SHZ}}
for f in json.load(open(os.path.join(PUB, '_files.json'))):
    if f not in NEW and f != 'sheet-fh.json' and os.path.exists(os.path.join(RB, f)) and sha(os.path.join(RB, f)) != sha(os.path.join(PUB, f)): sys.exit(f'STOP: {f} differs from version 1.1')
for f, src in (('img/fh-place-2c.png', 'fh-place-2c.png'), ('img/fh-split-2c.png', 'fh-split-2c.png'), ('img/fh-regions-fitted.png', 'fh-regions-fitted.png'), ('img/fh-openings-fitted.png', 'fh-openings-fitted.png'), ('maps-fh.json', 'maps-fh.json'), ('views-fh.json', 'views-fh.json'), ('platecheck-fh.json', 'platecheck-fh.json')):
    if sha(os.path.join(D, src)) != sha(os.path.join(RB, f)): sys.exit(f"STOP: {src} is not version 1.1's {f}")
for to, frm in NEW.items(): shutil.copyfile(os.path.join(D, frm), os.path.join(PUB, to))
H = lambda f: {'published': f, 'sha256': sha(os.path.join(PUB, f))}
J = lambda f: json.load(open(os.path.join(PUB, f)))
M = json.loads(json.dumps(v11)); V = M['kit']['views']['FH']; C = J('composite-FH2c.json'); C1 = json.load(open(os.path.join(RB, 'composite-FH2c.json'))); OF = J('openings-fh-fitted.json')
spec = importlib.util.spec_from_file_location('lift5', os.path.join(PUB, 'lift5.py')); L5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(L5)
spec = importlib.util.spec_from_file_location('cc', os.path.join(PUB, 'colour-check-f1.py')); cc = importlib.util.module_from_spec(spec); spec.loader.exec_module(cc)
M['version'] = '1.2'
V['expected']['lift'].update({'keptPixels': C['output']['pixelsSha256'], 'keptFileSha256': C['output']['sha256'], 'keptName': 'FH-2c'})
more = {f['published']: f for f in M['kit']['more']}
for f in ('composite-FH2c.json', 'compositeFH2c.py', 'fitFH.py', 'patientsFH.py', 'shadowzoomsFH.py', 'openings-fh-fitted.json', 'patients-fh-fitted.json', *CHK, *SHZ): more[f] = H(f)
M['kit']['more'] = list(more.values())
S = {s['step']: s for s in M['steps']}
S[2]['done'] = "FH-2: its berths accepted where step 2's raw paints them (raw 58b4c0ac…); its kept picture (9d5d3fe1…) superseded by FH-2c, the raw's berths composited on FH-1 in code, its shadows by the Lead's rule (version 1.2)"
M['v11']['plates']['decided'] = 'Keep them as they are: the plate carries no state (the lamp and the tag do), so the sitting patients may cover their plates and no status words go into the scene. The Lead’s call, about 20:58 UTC.'
# the lift and the colours on FH-2c version 1.2, as the tool runs them
REC = os.path.join(D, 'fh2c', 'rec'); s1 = np.array(Image.open(os.path.join(REC, 'img/FH-1.png')).convert('RGB')); c2p = os.path.join(D, 'fh2c', 'out12', 'fh-2c.png'); k2 = np.array(Image.open(c2p).convert('RGB'))
assert bsha(k2.tobytes()) == C['output']['pixelsSha256']
pl = np.array(Image.open(os.path.join(PUB, 'img/fh-place-2c.png')).convert('L')) > 127; sp = np.array(Image.open(os.path.join(PUB, 'img/fh-split-2c.png')).convert('L'))
b, alpha = L5.matte(s1, k2, pl)
lift = {n: {'px': int((b & (sp == g)).sum()), 'shareOfItsOutline': round(float((b & (sp == g)).sum() / (sp == g).sum()), 4)} for n, g in V['splitLift'].items()}
r = cc.check('FH', c2p, os.path.join(PUB, 'img/fh-regions-fitted.png'))
# the Lead's measure, before and after: FH-2c darker than FH-1 by more than 12 levels of luma, 2 px or more outside the outlines, off the floor
lum = lambda a: 0.2126 * a[..., 0].astype(float) + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
Y1, Yn, Yo = lum(s1), lum(k2), lum(np.array(Image.open(os.path.join(D, 'fh2c', 'out', 'fh-2c.png')).convert('RGB')))
assert bsha(np.array(Image.open(os.path.join(D, 'fh2c', 'out', 'fh-2c.png')).convert('RGB')).tobytes()) == C1['output']['pixelsSha256']
reg = np.array(Image.open(os.path.join(PUB, 'img/fh-empty-regions.png')).convert('RGB')); floor = (reg == (255, 255, 0)).all(axis=2)
def poly(pts):
    im = Image.new('L', (1024 * 4, 1536 * 4), 0); ImageDraw.Draw(im).polygon([(x * 4, y * 4) for x, y in pts], fill=255); return np.array(im.resize((1024, 1536), Image.BOX)) >= 128
ins = np.zeros(floor.shape, bool)
for h in C['outlines']: ins |= L5.grow(poly(C['outlines'][h]['points']), 1)
b34 = poly(C['outlines']['H3']['points']) | poly(C['outlines']['H4']['points']); out2 = ~L5.grow(ins, 2) & ~floor
AREAS = {'the cabinet’s right corner': (267, 642, 336, 665), 'the wall above H2’s unit': (686, 655, 852, 671), 'the left side wall beside H1': (26, 680, 108, 901), 'the right wall’s panel': (942, 682, 1012, 976),
         'the back wall round H4': (565, 636, 785, 842), 'the back wall left of H3': (370, 656, 459, 847)}
def area(x0, y0, x1, y1): m = np.zeros(floor.shape, bool); m[y0:y1, x0:x1] = True; return m & out2
meas = {'what': 'FH-2c darker than FH-1 by more than 12 levels of luma, 2 px or more outside the outlines, off the floor', 'v11px': int(((Y1 - Yo) > 12)[out2].sum()), 'v12px': int(((Y1 - Yn) > 12)[out2].sum()),
        'v12within8pxOfH3H4': int((((Y1 - Yn) > 12) & out2 & L5.grow(b34, 9)).sum()), 'v12maxLevels': round(float((Y1 - Yn)[out2].max()), 1),
        'areas': [{'where': n, 'box': list(bx), 'v11': {'mean': round(float((Y1 - Yo)[area(*bx)].mean()), 2), 'max': round(float((Y1 - Yo)[area(*bx)].max()), 1)}, 'v12': {'mean': round(float((Y1 - Yn)[area(*bx)].mean()), 2), 'max': round(float((Y1 - Yn)[area(*bx)].max()), 1)}} for n, bx in AREAS.items()]}
PCv = J('platecheck-fh.json'); VW = J('views-fh.json')
M['v12'] = {
 'status': 'Version 1.2 · FH-2c’s shadows by the Lead’s rule · for the Lead’s review',
 'what': "Version 1.2 records the Lead's call on version 1.1 and gives FH-2c its shadows by where things stand: contact shadows on the floor under and round the beds, as before; a soft band of at most 8 px beside the back units on the back wall; nothing on the walls round the front units, and never on the cabinet, the window, the screen, their frames or the conduits. FH-2c is pinned again; the lift, the colours, the openings test and the 24 view runs are run again on it. Inside the outlines nothing changes.",
 'calls': [{'at': '20:58 UTC', 'call': 'Version 1.1 accepted (manifest b5dac420…, FH-2c a07d2319…): the outlines, the fitted openings, the status lamps’ places, the patients’ sizes and poses and the 24 view runs. The status plates stay as they are: the plate carries no state. FH-2c’s wall shadows need one more pass, by where things stand: the floor as now; the back units a soft band of at most 8 px on the back wall; the front units nothing on any wall; never on the cabinet, the screen, the window, their frames or the conduits.'}],
 'fh2c': {'output': C['output'], 'was': C1['output'], 'changedAgainstFH1': C['changedAgainstFH1'], 'unchangedOutsideTheOutlines': C['unchangedOutsideTheOutlines'], 'shadows': C['shadows'], 'insideTheOutlinesAsVersion11': True},
 'measure': meas,
 'lift': {'pieces': lift, 'missing': [n for n, v in lift.items() if not v['px']]},
 'colours2': {'pass': r['pass'], 'result': r['result'], 'openings': r['areas']['openings'], 'wallsAndFloor': {k: r['areas']['walls and floor'][k] for k in ('inBase', 'grey', 'foreignTotal', 'medianL', 'medianHueOfReadable')}},
 'openingsTest': {'passed': M['v11']['openingsTest']['passed'], 'note': 'the openings and the outlines are as in version 1.1, so the test reads the same'},
 'views': {'runs': len(VW['views']), 'issues': sorted({i for v in VW['views'] for i in v['issues']}), 'facesCovered': {k: v['coveredPct'] for k, v in PCv['faces'].items()}, 'same': 'the patients, the outlines and the openings are as in version 1.1, so the 24 runs read the same'},
 'tagNote': 'The “You” tag over H1’s monitor comes from the room scene’s own tag layout as the views call it: its keep-clear list holds only the overlays and the faces. For the room scene’s next version (0.6.0): tags keep the monitors clear, and the Jail’s hatch too.',
 'images': {'shadows': SHZ, 'label': 'AI-generated: code composites and crops of AI-generated pictures, for checking only, not assets'}}
M['cost']['spentSoFar'] = 'about $0.12 (FH-1 and FH-2, from the image records)'
json.dump(M, open(os.path.join(PUB, 'sheet-fh.json'), 'w'), indent=1)
print('manifest', sha(os.path.join(PUB, 'sheet-fh.json')), '| FH-2c', C['output']['sha256'][:12], C['output']['pixelsSha256'][:12], '| lifted', {k: v['px'] for k, v in lift.items()}, '| colours2', r['pass'], r['areas']['openings'], '| measure', meas['v11px'], '->', meas['v12px'], 'within 8 px of H3/H4', meas['v12within8pxOfH3H4'])
