# Sheet FJ version 1.2 from version 1.1's published folder (pub-fj, checked against its read-back): the ration hatch at B, the door
# fitted, the files that change with them, and the manifest patched.
import hashlib, json, os, shutil, sys, importlib.util
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); PUB = os.path.join(D, 'pub-fj'); RB = os.path.join(D, '_rb-fj11')
sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest(); bsha = lambda b: hashlib.sha256(b).hexdigest()
v11 = json.load(open(os.path.join(RB, 'sheet-fj.json')))
assert sha(os.path.join(RB, 'sheet-fj.json')) == 'f8e2b87bad4bb39deda75e3c1936bbf05adb9f04426e09d5ae149306a857762d'
NEW = {**{f'img/fj-{n}.png': f'fj-{n}.png' for n in ('guide', 'place3', 'split3', 'openings', 'regions', 'empty-annotated', 'preview', 'phone-402', 'phone-390', 'phone-430', 'regions-fitted', 'openings-fitted')},
       'kit-fj.json': 'kit-fj.json', 'openings-fj.json': 'openings-fj.json', 'openings-fj-fitted.json': 'openings-fj-fitted.json', 'hatchtest-fj.json': 'hatchtest-fj.json', 'fj-prompts.txt': '_fj-prompts12.txt',
       'compositeFJ2c.py': 'compositeFJ2c.py', 'composite-FJ2c.json': 'fj2c/out12/composite-FJ2c.json', 'fitFJ.py': 'fitFJ.py', 'mapFJ.py': 'mapFJ.py', 'hatchtestFJ.py': 'hatchtestFJ.py', 'checkFJ12.py': 'fj2c/checkFJ12.py', 'f1_tools.py': 'f1_tools.py',
       'img/check/hatch-b-fj2c.png': 'fj2c/check12/hatch-b-fj2c.png', 'img/check/door-fj1.png': 'fj2c/check12/door-fj1.png'}
for f in json.load(open(os.path.join(PUB, '_files.json'))):   # version 1.1's files as published, unless version 1.2 replaces them
    if f not in NEW and f != 'sheet-fj.json' and os.path.exists(os.path.join(RB, f)) and sha(os.path.join(RB, f)) != sha(os.path.join(PUB, f)): sys.exit(f'STOP: {f} differs from version 1.1')
UNCHANGED = ('img/fj-empty.png', 'img/fj-guide-s2.png', 'img/fj-place.png', 'img/fj-split.png', 'img/fj-empty-regions.png', 'camera-report-fj.json')
for to, frm in NEW.items(): shutil.copyfile(os.path.join(D, frm), os.path.join(PUB, to))
for f, src in (('img/fj-empty.png', 'fj-empty.png'), ('img/fj-guide-s2.png', 'fj-guide-s2.png'), ('img/fj-place.png', 'fj-place.png'), ('img/fj-split.png', 'fj-split.png'), ('img/fj-empty-regions.png', 'fj-empty-regions.png'), ('camera-report-fj.json', 'camera-report-fj.json')):
    if sha(os.path.join(D, src)) != sha(os.path.join(RB, f)): sys.exit(f'STOP: the regenerated {src} is not version 1.1\'s {f}')
H = lambda f: {'published': f, 'sha256': sha(os.path.join(PUB, f))}
J = lambda f: json.load(open(os.path.join(PUB, f)))
M = json.loads(json.dumps(v11)); V = M['kit']['views']['FJ']; K = J('kit-fj.json'); T = J('hatchtest-fj.json'); OF = {o['name']: o for o in J('openings-fj-fitted.json')['openings']}
P = json.load(open(os.path.join(D, '_prompts-fj12.json')))
M['version'] = '1.2'
for k, f in (('guide', 'img/fj-guide.png'), ('place3', 'img/fj-place3.png'), ('split3', 'img/fj-split3.png'), ('openings', 'img/fj-openings.png'), ('emptyAnnotated', 'img/fj-empty-annotated.png'),
             ('preview', 'img/fj-preview.png'), ('phone402', 'img/fj-phone-402.png'), ('phone390', 'img/fj-phone-390.png'), ('phone430', 'img/fj-phone-430.png'), ('regions', 'img/fj-regions-fitted.png'), ('openingsFitted', 'img/fj-openings-fitted.png')):
    V['files'][k] = H(f)
V['files'].pop('regionsV1'); V['files']['regionsPlan'] = H('img/fj-regions.png')
for k in P: V['prompts'][k] = {'text': P[k], 'sha256': bsha(P[k].encode('utf-8')), 'chars': len(P[k])}
assert V['prompts']['s1']['sha256'] == v11['kit']['views']['FJ']['prompts']['s1']['sha256'] and V['prompts']['s2']['sha256'] == v11['kit']['views']['FJ']['prompts']['s2']['sha256']
V['split3'] = K['split3']; V['expected']['s3'].update({'maskedShare': K['expected']['s3']['maskedShare'], 'rawMaskAlpha': K['expected']['s3']['rawMaskAlpha']})
assert V['expected']['s2'] == K['expected']['s2']
M['pieces']['step3'] = [{k: p[k] for k in ('name', 'kind', 'parts', 'grey', 'px', 'bbox')} for p in K['pieces3']]
M['openings']['test'] = [{'name': o['name'], 'kind': o['kind'], 'step': o['step'], **({'clearOfStep2MaskPx': o['clearOfStep2MaskPx'], 'clearOfStep3MaskPx': o['clearOfStep3MaskPx']} if o['step'] == 1 else {'insidePx': o.get('insideStep2MaskPx', o.get('insideStep3MaskPx'))})} for o in K['openingsTest']['openings']]
M['kit']['tool'] = {'file': 'f1_tools.py', 'sha256': sha(os.path.join(PUB, 'f1_tools.py')), 'version': '1.2'}
more = {f['published']: f for f in M['kit']['more']}
for f in ('kit-fj.json', 'openings-fj.json', 'fj-prompts.txt', 'openings-fj-fitted.json', 'compositeFJ2c.py', 'composite-FJ2c.json', 'fitFJ.py', 'mapFJ.py', 'hatchtestFJ.py', 'hatchtest-fj.json', 'checkFJ12.py', 'img/check/hatch-b-fj2c.png', 'img/check/door-fj1.png'): more[f] = H(f)
M['kit']['more'] = list(more.values())
S = {s['step']: s for s in M['steps']}
S[3]['what'] = 'the ration hatch alone (ship life’s, not on main), one masked edit of FJ-2c'
S[3]['mask'] = "img/fj-place3.png, the hatch's outline grown 2 px: right of the keypad, above the basin"
S[3]['status'] = "for the Lead's review of version 1.2; the image builder's go on FJ-2c follows it"
M['departures'].append({'what': 'The ration hatch stands right of the keypad, above the basin: x 2.21 to 2.40 m from the room’s middle and 1.22 to 1.62 m up, at its planned 0.19 × 0.40 m. That is 1.13 m right of and 0.24 m above version 1’s place (x 1.08 to 1.27 m, 0.98 to 1.38 m up).',
    'why': 'FJ-1 paints the door frame wider than the guide, so beside the door the step-3 mask would be 3 px from the frame and 8 px from the keypad: the 15 px rule leaves no room there. At B the mask is plain wall, 15.7 px or more from every painted feature.',
    'decided': 'The Lead’s call, 28 November (about 19:49 UTC): B.'})
M['v11']['held']['decided'] = "B, the Lead's call (about 19:49 UTC): version 1.2 carries it."
M['cost']['spentSoFar'] = M['cost'].get('spentSoFar') or 'about $0.12 (FJ-1 and FJ-2, from the image records)'
# the colour check on FJ-2c with version 1.2's map, and the step-3 guide's on it
spec = importlib.util.spec_from_file_location('cc', os.path.join(PUB, 'colour-check-f1.py')); cc = importlib.util.module_from_spec(spec); spec.loader.exec_module(cc)
c2 = os.path.join(D, 'fj2c', 'out', 'fj-2c.png'); r = cc.check('FJ', c2, os.path.join(PUB, 'img/fj-regions-fitted.png'))
VJ = json.load(open(os.path.join(D, '..', 'page', 'views.json'))); jv = {k: v for k, v in VJ['views'].items() if v['room'] == 'jail'}
views = {k: {'issues': v['issues'], 'eachViewer': [a['viewer'] for a in v['eachViewer']], 'hatch': next(c for c in v['clear'] if 'hatch' in c['name']), 'faces': {pid: c['faceCovered'] for pid, c in v['per'].items() if c['faceCovered']}} for k, v in sorted(jv.items())}
d = OF['door']
M['v12'] = {
 'status': 'Version 1.2 · the ration hatch at B, the door fitted · for the Lead’s review, then step 3’s go',
 'what': "Version 1.2 carries the Lead's call on the ration hatch (B: right of the keypad, above the basin) through step 3's mask, guide, split and prompt, runs the openings test and the plan's six Jail views with the hatch there, and fits FJ-1's painted door: its leaf and the frame's inner edge. Steps 1 and 2 are unchanged, their inputs byte for byte version 1.1's.",
 'calls': [{'at': '19:49 UTC', 'call': 'Sheet FJ version 1.1 and FJ-2c accepted (manifest f8e2b87b…, FJ-2c pixels 5ba5bac6…). The ration hatch goes to B, the Lead’s call: A is out (3 px from the door frame, 8 px from the keypad’s frame); C is out (a slot in the door leaf would tie the hatch to the door’s film). Version 1.2: step 3 at B, the openings test, the six views, the door fitted, the move recorded.'}],
 'hatch': {'place': 'x 2.21 to 2.40 m from the room’s middle, 1.22 to 1.62 m up, on the back wall', 'inThePicture': K['pieces3'][0]['bbox'], 'mask': T['mask'], 'maskedShare': K['expected']['s3']['maskedShare'], 'rawMaskAlpha': K['expected']['s3']['rawMaskAlpha'],
           'prompt': {'sentence': 'It is a ration hatch set flush into the back wall, to the right of the keypad and above the basin, at chest height', 'was': "It is a ration hatch set flush into the back wall, between the door's frame and the keypad, at waist to chest height", 'sha256': V['prompts']['s3']['sha256'], 'chars': V['prompts']['s3']['chars']}},
 'composite': {'basinClearanceToStep3MaskPx': json.load(open(os.path.join(PUB, 'composite-FJ2c.json')))['basinClearance']['px']['hatchStep3Mask'], 'note': "compositeFJ2c.py now checks the basin against step 3's mask at B (its pin moves with the mask); FJ-2c is unchanged, file and pixels"},
 'openingsTest': {'rule': T['rule'], 'features': T['features'], 'lines': T['lines'], 'nearestStrongInkPx': T['nearestStrongInkPx'], 'passed': T['passed'], 'kitTest': {'keypadClearOfStep3MaskPx': next(o['clearOfStep3MaskPx'] for o in M['openings']['test'] if o['name'] == 'keypad')}},
 'door': {'leaf': d['leaf'], 'frameInnerEdge': d['frameInnerEdge'], 'leadEstimate': 'about x 424–607', 'note': d['note']},
 'views': {'runs': sum(len(v['eachViewer']) for v in views.values()), 'perView': views, 'issues': sorted({i for v in views.values() for i in v['issues']}),
           'hatchCoveredByAPerson': any(v['hatch']['covered'] for v in views.values()), 'hatchShownMinPct': min(v['hatch']['shownPct'] for v in views.values()),
           'nearestPeoplePx': {'Vega (J3)': 46.1, 'Rigel (J4)': 53.5}, 'tagOverHatch': {'at': '200% text, every phone and viewer', 'tag': 'Vega’s (J3)', 'coversPct': [11, 13]}},
 'colours2': {'picture': 'FJ-2c', 'map': 'img/fj-regions-fitted.png (version 1.2)', 'pass': r['pass'], 'result': r['result'], 'openings': r['areas']['openings'], 'wallsAndFloor': {k: r['areas']['walls and floor'][k] for k in ('inBase', 'grey', 'foreignTotal', 'medianL', 'medianHueOfReadable')}, 'strayShare': r['accents']['strayShare']},
 'ownerLine': 'The ration hatch sits right of the keypad, above the basin: the painted door frame left no room for it beside the door.',
 'images': {'hatch': 'img/check/hatch-b-fj2c.png', 'door': 'img/check/door-fj1.png', 'label': 'AI-generated: code-drawn marks on AI-generated pictures, for checking only, not assets'}}
json.dump(M, open(os.path.join(PUB, 'sheet-fj.json'), 'w'), indent=1)
print('manifest', sha(os.path.join(PUB, 'sheet-fj.json')), '| tool', M['kit']['tool']['sha256'][:12], '| s3', V['expected']['s3']['maskedShare'], V['expected']['s3']['rawMaskAlpha'][:12], '| prompt s3', V['prompts']['s3']['sha256'][:12],
      '| colours2', r['pass'], r['areas']['openings'], '| test', T['passed'], '| views', M['v12']['views']['runs'], M['v12']['views']['issues'] or 'no issues', 'hatch shown min', M['v12']['views']['hatchShownMinPct'])
