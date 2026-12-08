# Sheet FC version 6 from version 5's published folder (pub-fc; version 5's manifest 79f40ac4..., kept in _pub-fc-v5): FC-3c, step
# 3's picture as a code composite on FC-2c (the Lead's calls of 29 November 2026, about 18:34 and 19:11 UTC), pinned for step 3's lift;
# the capsule's hatch, lens and frame fitted on it; step 3's lift outline and split traced on it; the tests on its traced outlines;
# the lens's departure and the handle the cut drops; the colour notes; and version 5's two page fixes (the check images' AI-generated
# line, the spend). Steps 1 to 3 are unchanged: their guides, masks, maps and prompts are version 5's, byte for byte. Generates no
# picture. Usage: python3 -I buildFC6.py <records folder>
import hashlib, json, os, shutil, sys, importlib.util
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); PUB = os.path.join(D, 'pub-fc'); V5 = os.path.join(D, '_pub-fc-v5'); C3D = os.path.join(D, '..', 'fc3c'); REC = sys.argv[1]
sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest(); bsha = lambda b: hashlib.sha256(b).hexdigest()
assert sha(os.path.join(V5, 'sheet-fc.json')) == '79f40ac431b395bccd72c5c1ad38460facbcefdde1c77469dcbddbf60f7f5653'
v5 = json.load(open(os.path.join(V5, 'sheet-fc.json')))
CHECK = ('fc3c-endcap', 'fc3c-cut', 'fc3c-lens')
NEW = {'composite-FC3c.json': 'composite-FC3c.json', 'compositeFC3c.py': 'compositeFC3c.py', 'openings-fc-fitted.json': 'openings-fc-fitted.json', 'fitFC.py': 'fitFC.py',
       'mapFC.py': 'mapFC.py', 'maps-fc.json': 'maps-fc.json', 'img/fc-openings-fitted.png': 'img/fc-openings-fitted.png', 'img/fc-place3-3c.png': 'img/fc-place3-3c.png',
       'img/fc-split3-3c.png': 'img/fc-split3-3c.png', 'ext3cFC.py': 'ext3cFC.py', 'ext3c-fc.json': 'ext3c-fc.json', **{f'img/check/{n}.png': f'check6/{n}.png' for n in CHECK}}
for f in json.load(open(os.path.join(V5, '_files.json'))):   # version 5's files as published, unless version 6 replaces them
    if f not in NEW and f != 'sheet-fc.json' and sha(os.path.join(PUB, f)) != sha(os.path.join(V5, f)): sys.exit(f'STOP: {f} differs from version 5')
for to, frm in NEW.items(): shutil.copyfile(os.path.join(C3D, frm), os.path.join(PUB, to))
H = lambda f: {'published': f, 'sha256': sha(os.path.join(PUB, f))}
J = lambda f: json.load(open(os.path.join(PUB, f)))
M = json.loads(json.dumps(v5)); V = M['kit']['views']['FC']; C2 = J('composite-FC2c.json'); C3 = J('composite-FC3c.json'); OF = {o['name']: o for o in J('openings-fc-fitted.json')['openings']}; MP = J('maps-fc.json'); X3 = J('ext3c-fc.json')
spec = importlib.util.spec_from_file_location('lift5', os.path.join(PUB, 'lift5.py')); L5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(L5)
spec = importlib.util.spec_from_file_location('cc', os.path.join(PUB, 'colour-check-f1.py')); cc = importlib.util.module_from_spec(spec); spec.loader.exec_module(cc)
img = lambda f, mode=None: np.array(Image.open(os.path.join(PUB, f)).convert(mode) if mode else Image.open(os.path.join(PUB, f)))
M['version'] = 6; M['date'] = '2026-11-29'
M['previous'] = {'version': 5, 'published': '1795976892-fabd', 'manifestSha256': '79f40ac431b395bccd72c5c1ad38460facbcefdde1c77469dcbddbf60f7f5653', 'accepted': 'the Lead, 29 November, about 18:30 UTC; step 3 had the go'}
M['history'] = v5['history'] + [M['previous']]
# ---- step 3: FC-3c, its fitted hatch, its lift
V['files']['openingsFitted'] = H('img/fc-openings-fitted.png'); V['files']['placeLift3'] = H('img/fc-place3-3c.png'); V['files']['splitLift3'] = H('img/fc-split3-3c.png'); V['splitLift3'] = dict(V['split3'])
p3 = img('img/fc-place3-3c.png', 'L') > 127; al3 = np.where(p3, 0, 255).astype(np.uint8)
V['expected']['lift3'] = {'maskedShare': round(float(p3.mean()), 4), 'rawMaskAlpha': bsha(al3.tobytes()), 'keptName': 'FC-3c', 'keptPixels': C3['output']['pixelsSha256'], 'keptFileSha256': C3['output']['sha256'],
                          'keptBuiltBy': "compositeFC3c.py <records folder> <FC-2c>, from FC-3's raw as the records page holds it"}
more = {f['published']: f for f in M['kit']['more']}
for f in ('openings-fc-fitted.json', 'fitFC.py', 'mapFC.py', 'maps-fc.json', 'composite-FC3c.json', 'compositeFC3c.py', 'ext3cFC.py', 'ext3c-fc.json', *[k for k in NEW if k.startswith('img/check/')]): more[f] = H(f)
M['kit']['more'] = list(more.values())
S = {s['step']: s for s in M['steps']}
S[3]['done'] = "FC-3 (under version 5): its raw (ccded99e…) accepted, its kept picture (883d1b67…) not used; step 3's picture is FC-3c, the raw's lens and plate composited on FC-2c in code, the plate cut at the face's bottom ink"
S[3]['check'] = S[3]['check'] + '; from version 6 the lift takes the outline and split map traced on FC-3c (img/fc-place3-3c.png, img/fc-split3-3c.png; lift3 FC <FC-2c> <FC-3c>), and the colours run on FC-3c'
S[3]['status'] = "done: FC-3c, for the Lead's review of version 6"
M['openings']['fitted'] = {'file': 'openings-fc-fitted.json', 'map': 'img/fc-openings-fitted.png', 'note': "the window, screens and keys fitted to FC-2c (fitFC.py); from version 6 the capsule's hatch (the paper-white plate), its lens and its frame fitted on FC-3c"}
# ---- the departures
L3 = X3['lensAgainstTheConsoleTop']
M['departures'] += [
  {'what': f"The food capsule's lens stands {L3['flat']['continuousPx']} px from the console's flat top edge and {L3['slopedCorner']['continuousPx']} px from its sloped corner at the upper right, against the 10 px a small detail needs ({L3['leadMeasurePx']} px by the corner-gap measure).",
   'why': "Step 3's raw paints the lens there, set high in the end cap's face, inside the face's own frame. Moving it 4 px left and 1 px down would reach about 10 px, but would put its edge on the face's left ink and 1 px above the plate.", 'decided': "The Lead's call, 29 November (about 19:11 UTC): option (i), the lens as painted, with the exact figures in the record.", 'since': 'version 6'},
  {'what': "The food capsule's closed hatch has no painted handle.",
   'why': "Step 3's raw paints the handle as a bar along the plate's foot, with the bottom frame, below the end cap's face, on the ledge: FC-3c cuts the plate at the face's bottom ink (y 829.5), so the ledge stays whole, and the bar goes with the cut. Code may draw a handle in the hatch's states.", 'decided': "The Lead's call, 29 November (about 19:11 UTC): option (B), the foot trimmed at the face's bottom ink.", 'since': 'version 6'}]
# ---- the tests on FC-3c's traced outlines
M['extendedTest']['onFC3c'] = {'file': 'ext3c-fc.json', 'on': "FC-3c's traced outlines (composite-FC3c.json)", 'passed': X3['passed'], 'lensAgainstTheConsoleTop': L3, 'screen4': X3['screen4'], 'inside': X3['inside'], 'paintedLines': X3['paintedLines'],
                               'nearestOther': sorted(({'part': r['part'], 'against': r['against'], 'continuousPx': r['continuousPx']} for r in X3['clearances'] if r['against'] != 'console screen 4'), key=lambda r: r['continuousPx'])[0],
                               'note': "the plate and the lens 15 px or more from every opening and from the table and chairs (screen 4 the nearest); the lens's gaps to the console's top edge stand as a departure"}
# ---- the lift on FC-3c and the colours, as the tool runs them
f2 = np.array(Image.open(os.path.join(REC, 'img', 'FC-2c.png')).convert('RGB')); k3 = np.array(Image.open(os.path.join(C3D, '_out', 'fc-3c.png')).convert('RGB'))
assert bsha(f2.tobytes()) == C2['output']['pixelsSha256'] and bsha(k3.tobytes()) == C3['output']['pixelsSha256']
sp3 = img('img/fc-split3-3c.png', 'L'); b, alpha = L5.matte(f2, k3, p3)
lift3 = {n: {'px': int((b & (sp3 == g)).sum()), 'shareOfItsOutline': round(float((b & (sp3 == g)).sum() / (sp3 == g).sum()), 4)} for n, g in V['splitLift3'].items()}
rebuild3 = round(float(np.abs(L5.rebuild(f2, k3, alpha).astype(int) - k3).mean()), 4)
r3 = cc.check('FC', os.path.join(C3D, '_out', 'fc-3c.png'), os.path.join(PUB, 'img/fc-regions-fitted.png')); r2 = cc.check('FC', os.path.join(REC, 'img', 'FC-2c.png'), os.path.join(PUB, 'img/fc-regions-fitted.png'))
M['v5']['colours2']['accepted'] = "the Lead, 29 November, about 18:30 UTC, with a note: the fitted map counts the floor under the guide's furniture places, where FC-1 version 3 paints the lamps' pale pools, and FC-1 version 3 alone scores 59.7 % on the same map"
CAP = OF['food capsule']
M['v6'] = {
 'status': "Version 6 · FC-3c, step 3 completed in code, with the capsule's hatch fitted on it and its lift · for the Lead’s review",
 'calls': [
  {'at': '18:30 UTC', 'call': "Sheet FC version 5 accepted (1795976892-fabd, manifest 79f40ac4…), and the go for step 3; the colour gate (walls and floor 59.8 % against 60 %) accepted with a note."},
  {'at': '18:34 UTC', 'call': "FC-3's raw (ccded99e…) accepted; FC-3c to be made from it as FJ-3c was: the hatch assembly traced as painted on its outer ink, its foot looked at against FC-2c's end cap first; then the hatch opening refitted to the painted plate, the painted-lines test (the lens against the console's top edge at 10 px, the plate 15 px or more from screen 4), the lift3 outline, the colour note, and the hatch's polygon to the Motion builder."},
  {'at': '19:11 UTC', 'call': "(B): the foot trimmed at the face's bottom ink, the handle with it; (i): the lens as painted, recorded as a departure with the exact figures. Then version 6 with version 5's two page fixes."}],
 'what': "Version 6 records the Lead's calls on version 5 and FC-3's raw, and adds FC-3c (step 3's picture: the raw's lens and plate composited on FC-2c in code, the plate cut at the face's bottom ink), the capsule's hatch, lens and frame fitted on it, step 3's lift outline and split traced on it, the lift and colour checks on it, and the tests on its traced outlines. Steps 1 to 3 are unchanged: their guides, masks, maps and prompts are version 5's, byte for byte.",
 'fc3c': {'output': C3['output'], 'inputs': C3['inputs'], 'changedAgainstFC2c': C3['changedAgainstFC2c'], 'feather': C3['feather'], 'shadow': C3['shadow'], 'colourNote': C3['colourNote'],
          'outlines': {n: {'box': o['box'], 'anchors': len(o['anchors']), 'outerInkCheck': {k: o['outerInkCheck'][k] for k in ('medianPx', 'p90Px', 'maxPx', 'pass')}, 'trace': o['trace']} for n, o in C3['outlines'].items()},
          'cut': {k: C3['cut'][k] for k in ('y', 'what', 'boxAsPainted', 'pxAsPainted', 'pxKept', 'dropped')}},
 'hatch': {'box': CAP['boxes'][0], 'px': CAP['px'], 'values': CAP['hatch']['values'], 'lens': {'ellipse': CAP['lens']['ellipse'], 'box': CAP['lens']['box']}, 'frameBox': CAP['frame']['box'], 'handle': CAP['handleNote'], 'planned': [round(min(p[0] for p in CAP['planned'][0]), 1), round(min(p[1] for p in CAP['planned'][0]), 1), round(max(p[0] for p in CAP['planned'][0]), 1), round(max(p[1] for p in CAP['planned'][0]), 1)]},
 'lift3': {'start': 'FC-2c', 'kept': 'FC-3c', 'outline': 'img/fc-place3-3c.png', 'split': 'img/fc-split3-3c.png', 'place3': MP['place3'], 'pieces': lift3, 'missing': [n for n, v in lift3.items() if not v['px']], 'rebuildMeanAbsDiff': rebuild3,
           'order': "the capsule's layer goes above the console's: the console's step-2 layer is FC-2c's end cap, without the hatch"},
 'colours3': {'picture': 'FC-3c', 'map': 'img/fc-regions-fitted.png', 'pass': r3['pass'], 'result': r3['result'], 'wallsAndFloor': {k: r3['areas']['walls and floor'][k] for k in ('inBase', 'grey', 'foreignTotal', 'medianL')}, 'strayShare': r3['accents']['strayShare'],
              'fc2cOnTheSameMap': {'pass': r2['pass'], 'inBase': r2['areas']['walls and floor']['inBase']},
              'note': "one gate over, as on FC-2c: walls and floor in the base, accepted by the Lead with a note (about 18:30 UTC); step 3 changes nothing there"},
 'tests': {'passed': X3['passed'], 'screen4': X3['screen4'], 'lensAgainstTheConsoleTop': {k: L3[k] for k in ('flat', 'slopedCorner', 'leadMeasurePx', 'needPx')}, 'lensToPlatePx': X3['inside']['lensToPlatePx']},
 'motion': "the hatch (the paper-white plate's polygon), the lens (its ellipse) and the frame, fitted on FC-3c, go to the Motion builder with sheet FP's fitted openings in one message; the closed state has no painted handle",
 'pageFixes': ["the page's closing note now says that from version 5 the check images show AI-generated pictures, each labelled so (version 5's page said nothing on it was generated by an image tool)",
               "the spend now shows the image builder's running estimate (version 5's page showed $0)"],
 'images': {'endcap': 'img/check/fc3c-endcap.png', 'cut': 'img/check/fc3c-cut.png', 'lens': 'img/check/fc3c-lens.png', 'label': 'AI-generated: crops and code composites of AI-generated pictures with code-drawn marks, for checking only, not assets'}}
M['cost']['spentSoFar'] = "about $0.69 for the four rooms by FC-3, 12 pictures (the image builder's running estimate, in FC-3's record)"; M['cost']['spentPill'] = 'about $0.69'
json.dump(M, open(os.path.join(PUB, 'sheet-fc.json'), 'w'), indent=1)
print('manifest', sha(os.path.join(PUB, 'sheet-fc.json')), '| lift3 expected', V['expected']['lift3']['maskedShare'], V['expected']['lift3']['rawMaskAlpha'][:12], '| lifted', lift3, 'rebuild', rebuild3,
      '| colours3', r3['pass'], [k for k, v in r3['result'].items() if not v], r3['areas']['walls and floor']['inBase'], '| tests', X3['passed'], '| hatch', CAP['boxes'][0], CAP['px'])
