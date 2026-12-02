# Sheet FC version 5 from version 4's published folder (pub-fc; version 4's manifest 8a2ca2a1..., kept in _pub-fc-v4): FC-2c pinned
# as step 3's start, its fitted openings, maps, lift and colours; step 3 at the console's right end cap (the Lead's call (i), 29
# November 2026, about 17:47 UTC); the painted-lines test and its rules; the departures. Steps 1 and 2 are unchanged, their files
# byte for byte version 4's. Generates no picture.
import hashlib, json, os, shutil, sys, importlib.util
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); PUB = os.path.join(D, 'pub-fc'); V4 = os.path.join(D, '_pub-fc-v4'); C2 = os.path.join(D, '..', 'fc2c')
sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest(); bsha = lambda b: hashlib.sha256(b).hexdigest()
assert sha(os.path.join(V4, 'sheet-fc.json')) == '8a2ca2a116b81c582e0df18dce55ebcffdb2bc7f082baf087c51c34d0b06e867'
v4 = json.load(open(os.path.join(V4, 'sheet-fc.json')))
NEW = {'img/fc-place3.png': '_s3/fc-place3.png', 'img/fc-split3.png': '_s3/fc-split3.png', 'img/fc-guide-s3.png': '_s3/fc-guide-s3.png', 'endcap-fc.json': '_s3/endcap-fc.json', 'endcapFC.py': 'endcapFC.py',
       'openings-fc.json': 'openings-fc.json', 'openings-fc-fitted.json': 'openings-fc-fitted.json', 'composite-FC2c.json': 'composite-FC2c.json', 'compositeFC2c.py': 'compositeFC2c.py',
       'fitFC.py': 'fitFC.py', 'mapFC.py': 'mapFC.py', 'ext2cFC.py': 'ext2cFC.py', 'maps-fc.json': 'maps-fc.json', 'ext2c-fc.json': '_out/ext2c-fc.json',
       'img/fc-place-2c.png': 'img/fc-place-2c.png', 'img/fc-split-2c.png': 'img/fc-split-2c.png', 'img/fc-regions-fitted.png': 'img/fc-regions-fitted.png', 'img/fc-openings-fitted.png': 'img/fc-openings-fitted.png',
       'edges-fc-painted.json': 'edges-fc-painted.json', 'fitedgesF.py': '../sheet/fitedgesF.py', 'extF.py': '../sheet/extF.py',
       **{f'img/check/{n}.png': f'check5/{n}.png' for n in ('seat-left', 'seat-right', 'foot-left', 'foot-right', 'console-top-left', 'console-top-right', 'corner-left', 'corner-right', 'back-left', 'back-right', 'endcap-s3', 'shadows-fc2c')}}
for f in json.load(open(os.path.join(V4, '_files.json'))):   # version 4's files as published, unless version 5 replaces them
    if f not in NEW and f not in ('sheet-fc.json', 'kit-fc.json', 'fc-prompts.txt') and sha(os.path.join(PUB, f)) != sha(os.path.join(V4, f)): sys.exit(f'STOP: {f} differs from version 4')
os.makedirs(os.path.join(PUB, 'img', 'check'), exist_ok=True)
for to, frm in NEW.items(): shutil.copyfile(os.path.join(C2, frm), os.path.join(PUB, to))
H = lambda f: {'published': f, 'sha256': sha(os.path.join(PUB, f))}
J = lambda f: json.load(open(os.path.join(PUB, f)))
M = json.loads(json.dumps(v4)); V = M['kit']['views']['FC']; C = J('composite-FC2c.json'); OF = {o['name']: o for o in J('openings-fc-fitted.json')['openings']}; MP = J('maps-fc.json'); X2 = J('ext2c-fc.json'); EC = J('endcap-fc.json')
spec = importlib.util.spec_from_file_location('lift5', os.path.join(PUB, 'lift5.py')); L5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(L5)
spec = importlib.util.spec_from_file_location('cc', os.path.join(PUB, 'colour-check-f1.py')); cc = importlib.util.module_from_spec(spec); spec.loader.exec_module(cc)
img = lambda f, mode=None: np.array(Image.open(os.path.join(PUB, f)).convert(mode) if mode else Image.open(os.path.join(PUB, f)))
M['version'] = 5; M['date'] = '2026-11-29'
M['previous'] = {'version': 4, 'published': '1795969069-248a', 'manifestSha256': '8a2ca2a116b81c582e0df18dce55ebcffdb2bc7f082baf087c51c34d0b06e867', 'accepted': 'the Lead, 29 November, about 16:19 UTC; step 2 had the go'}
M['history'] = v4['history'] + [M['previous']]
# ---- step 2: FC-2c, its maps and its lift
V['files']['regionsV4'] = V['files']['regions']; V['files']['regions'] = H('img/fc-regions-fitted.png'); V['files']['openingsFitted'] = H('img/fc-openings-fitted.png')
V['files']['placeLift'] = H('img/fc-place-2c.png'); V['files']['splitLift'] = H('img/fc-split-2c.png'); V['splitLift'] = dict(V['split'])
pl = img('img/fc-place-2c.png', 'L') > 127; al = np.where(pl, 0, 255).astype(np.uint8)
V['expected']['lift'] = {'maskedShare': round(float(pl.mean()), 4), 'rawMaskAlpha': bsha(al.tobytes()), 'keptName': 'FC-2c', 'keptPixels': C['output']['pixelsSha256'], 'keptFileSha256': C['output']['sha256'],
                         'keptBuiltBy': 'compositeFC2c.py <records folder>, from FC-1 version 3 and FC-2-raw as the records page holds them'}
# ---- step 3: the end cap
V['files']['guideV4'] = V['files']['guide']; V['files']['guide'] = H('img/fc-guide-s3.png'); V['files']['place3'] = H('img/fc-place3.png'); V['files']['split3'] = H('img/fc-split3.png')
p3 = img('img/fc-place3.png', 'L') > 127; al3 = np.where(p3, 0, 255).astype(np.uint8)
V['expected']['s3'] = {'maskedShare': round(float(p3.mean()), 4), 'rawMaskAlpha': bsha(al3.tobytes()), 'startName': 'FC-2c', 'startPixels': C['output']['pixelsSha256'], 'startFileSha256': C['output']['sha256'],
                       'startBuiltBy': 'compositeFC2c.py <records folder>, from FC-1 version 3 and FC-2-raw as the records page holds them'}
s3 = open(os.path.join(D, '_fc-s3-v5.txt'), encoding='utf-8').read(); V['prompts']['s3'] = {'text': s3, 'sha256': bsha(s3.encode('utf-8')), 'chars': len(s3)}
assert V['prompts']['s1']['sha256'] == v4['kit']['views']['FC']['prompts']['s1']['sha256'] and V['prompts']['s2']['sha256'] == v4['kit']['views']['FC']['prompts']['s2']['sha256']
with open(os.path.join(PUB, 'fc-prompts.txt'), 'w', encoding='utf-8', newline='') as fh:
    fh.write('\n\n'.join(f"===== {k} ({V['prompts'][k]['chars']} characters, sha256 {V['prompts'][k]['sha256']})\n{V['prompts'][k]['text']}" for k in ('s1', 's2', 's3')) + '\n')
# the kit file: step 3's piece, shape and openings test, and the expected values, for the end cap
K = J('kit-fc.json'); yy, xx = np.where(p3); hy, hx = np.where(img('img/fc-openings-fitted.png', 'L') == 56)
K['pieces3'] = [{'grey': 50, 'name': 'food capsule', 'step': 3, 'kind': 'counter', 'parts': ['food capsule'], 'px': int(p3.sum()), 'bbox': [int(xx.min()), int(yy.min()), int(xx.max()), int(yy.max())],
                 'visibleCentreX': int(round(xx.mean())), 'visibleCentreY': int(round(yy.mean())), 'cutByEdge': False, 'place': "built into the console's right end cap: its angled face inside its own inks, traced on FC-2c (endcap-fc.json)"}]
K['shapes3'] = [{'pieces': [0], 'px': int(p3.sum()), 'bbox': K['pieces3'][0]['bbox'], 'visibleCentreX': K['pieces3'][0]['visibleCentreX'], 'cutByEdge': False, 'tall': round(float((yy.max() - yy.min() + 1) / (xx.max() - xx.min() + 1)), 2)}]
K['outlineShare3'] = round(float(p3.mean()), 4)
for o in K['openingsTest']['openings']:
    if o['name'] == 'food capsule': o.update({'px': int(len(hx)), 'bbox': [int(hx.min()), int(hy.min()), int(hx.max()), int(hy.max())], 'insideStep3MaskPx': EC['tests']['hatchInsideTheFacePx'], 'passes': EC['tests']['hatchInsideTheFacePx'] >= 2})
    if o['name'] == 'window': o['clearOfStep3MaskPx'] = EC['tests']['windowClearOfTheMaskPx']; o['passes'] = o['clearOfStep2MaskPx'] >= 15 and o['clearOfStep3MaskPx'] >= 15
K['openingsTest']['passed'] = all(o['passes'] for o in K['openingsTest']['openings'])
K['expected']['s3'] = {'maskedShare': V['expected']['s3']['maskedShare'], 'rawMaskAlpha': V['expected']['s3']['rawMaskAlpha']}
K['version5'] = "step 3's piece, shape and mask are the end cap's face traced on FC-2c (endcap-fc.json), not the guide's capsule box; the openings test reads the hatch"
json.dump(K, open(os.path.join(PUB, 'kit-fc.json'), 'w'), indent=1)
M['pieces']['step3'] = [{k: p[k] for k in ('name', 'kind', 'parts', 'grey', 'px', 'bbox')} for p in K['pieces3']]
M['openings']['test'] = [{'name': o['name'], 'kind': o['kind'], 'step': o['step'], **({'clearOfStep2MaskPx': o['clearOfStep2MaskPx'], 'clearOfStep3MaskPx': o['clearOfStep3MaskPx']} if o['step'] == 1 else {'insidePx': o.get('insideStep2MaskPx', o.get('insideStep3MaskPx'))})} for o in K['openingsTest']['openings']]
M['openings']['fitted'] = {'file': 'openings-fc-fitted.json', 'map': 'img/fc-openings-fitted.png', 'note': "the window, screens and keys fitted to FC-2c (fitFC.py); the capsule's hatch traced on FC-2c, refitted after step 3"}
more = {f['published']: f for f in M['kit']['more']}
for f in ('kit-fc.json', 'openings-fc.json', 'fc-prompts.txt', 'openings-fc-fitted.json', 'composite-FC2c.json', 'compositeFC2c.py', 'fitFC.py', 'mapFC.py', 'maps-fc.json', 'ext2cFC.py', 'ext2c-fc.json',
          'edges-fc-painted.json', 'fitedgesF.py', 'extF.py', 'endcap-fc.json', 'endcapFC.py', *[k for k in NEW if k.startswith('img/check/')]): more[f] = H(f)
M['kit']['more'] = list(more.values())
S = {s['step']: s for s in M['steps']}
S[2]['done'] = "FC-2: its pieces accepted as step 2's raw paints them (raw ad336672…); its kept picture (4ab3f839…) superseded by FC-2c, the raw's four pieces composited on FC-1 version 3 in code"
S[2]['check'] = S[2]['check'] + '; from version 5 the lift takes the outline and split map traced on FC-2c (img/fc-place-2c.png, img/fc-split-2c.png; lift FC <FC-1 version 3> <FC-2c>), and the colours use img/fc-regions-fitted.png'
S[3]['what'] = "the food capsule alone (ship life's, not on main), built into the console's right end cap: one masked edit of FC-2c"
S[3]['inputs'] = ["FC-2c, with img/fc-guide-s3.png inside step 3's mask (f1_tools.py s3; the start is pinned to FC-2c's pixels)"]
S[3]['mask'] = "img/fc-place3.png, the end cap's angled face inside its own inks, traced on FC-2c"
S[3]['status'] = "for the Lead's review of version 5; the image builder's go on FC-2c follows it"
# ---- the departures
cap = M['departures'][0]; assert cap['what'].startswith('The food capsule')
M['departures'][0] = {'what': "The food capsule is built into the console's right end cap: a closed paper-white hatch, x 826–860 and y 797–824 in the picture, set into the end cap's angled face inside its own inks, with the lens above it. It is not a standing unit at the console's right end (0.35 m wide in the plan, 0.30 m in versions 2 to 4).",
    'why': "On FC-2c there is no room for a standing unit: FC-1 version 3 paints the window frame's right stile (ink at x 793.7) and the room's back right corner (x 838.6) 45 px apart, leaving 13 px that clears both by 15 px, and the console's flat top ends at about x 822. Built into the end cap, the hatch lies inside the console's outline, 21.6 px from screen 4's fitted polygon.",
    'decided': 'The Lead’s call, 29 November (about 17:47 UTC): option (i).', 'since': 'version 5', 'replaces': cap['what']}
M['departures'] += [
  {'what': "The chair backs' tops cross the side walls' converging lines (each wall's foot, its skirting top and the seam at x ±3 m) at 31–34°, against the 45° the extended test needs; behind the right back, the right wall's foot, its skirting top and the x +3 m seam run hidden 3 px under its top for 5 px.",
   'why': "Step 2's raw paints the chairs larger and lower than the guide, so their backs' tops reach where the side walls' lines meet the back corners. FC-2c keeps them as painted.", 'decided': 'The Lead’s call, 29 November (about 16:48 UTC): option (a), with limits; the hidden runs within it (about 17:05 UTC).', 'since': 'version 5'},
  {'what': "The left seat's inner end runs alongside FC-1 version 3's painted seam at x −1 m: 45 px at 4 px clear, with no crossing.",
   'why': "Moving the chair outward clears the seat only from 13 px, and from there the same seam cuts the post's round foot at 22–41°: a new failure. The seat stays as painted.", 'decided': 'The Lead’s fallback (about 17:05 UTC): a code move first, a departure if a move makes a new failure.', 'since': 'version 5'},
  {'what': "The right seat's bottom-left corner is clipped by FC-1 version 3's painted seam at x +1 m, at 32.5° and 38.0°.",
   'why': "No outward move up to 17 px clears it without the foot's crossings dropping below 45°. The seat stays as painted.", 'decided': 'The Lead’s fallback (about 17:05 UTC), as for the left seat.', 'since': 'version 5'}]
M['rulesPainted'] = json.load(open(os.path.join(D, 'pub-fp', 'sheet-fp.json')))['rulesPainted']
# ---- the lift on FC-2c and the colours, as the tool runs them
REC = os.path.join(D, '..', '_dl-fc2', 'img'); s1 = np.array(Image.open(os.path.join(REC, 'FC-1v3.png')).convert('RGB')); k2 = np.array(Image.open(os.path.join(C2, '_out', 'fc-2c.png')).convert('RGB'))
assert bsha(k2.tobytes()) == C['output']['pixelsSha256']
sp = img('img/fc-split-2c.png', 'L'); b, alpha = L5.matte(s1, k2, pl)
lift = {n: {'px': int((b & (sp == g)).sum()), 'shareOfItsOutline': round(float((b & (sp == g)).sum() / (sp == g).sum()), 4)} for n, g in V['splitLift'].items()}
rebuild = round(float(np.abs(L5.rebuild(s1, k2, alpha).astype(int) - k2).mean()), 4)
r = cc.check('FC', os.path.join(C2, '_out', 'fc-2c.png'), os.path.join(PUB, 'img/fc-regions-fitted.png')); r4 = cc.check('FC', os.path.join(C2, '_out', 'fc-2c.png'), os.path.join(PUB, 'img/fc-regions.png'))
r1 = cc.check('FC', os.path.join(REC, 'FC-1v3.png'), os.path.join(PUB, 'img/fc-regions-fitted.png')); r1e = cc.check('FC', os.path.join(REC, 'FC-1v3.png'), os.path.join(PUB, 'img/fc-empty-regions.png'))
XP = X2['edges']['painted']; XG = X2['edges']['guide']
M['extendedTest']['painted'] = {'file': 'edges-fc-painted.json', 'on': "FC-2c's traced outlines (ext2c-fc.json)", 'passed': XP['passed'], 'decides': True, 'failures': XP['failures'], 'guidePassed': XG['passed'], 'guideFailures': XG['failures'],
    'rule': json.load(open(os.path.join(D, 'pub-fp', 'sheet-fp.json')))['extendedTest']['painted']['rule'], 'note': "every painted failure is one of version 5's three recorded departures (the chair backs with the hidden runs behind the right one, the left seat, the right seat); the window frame's sides are fitted from version 5 and meet the foot and top at their painted outer inks"}
M['v5'] = {
 'status': "Version 5 · FC-2c pinned, the capsule built into the console's right end cap · for the Lead's review, then step 3's go",
 'calls': [
  {'at': '16:19 UTC', 'call': 'Sheet FC version 4 accepted (1795969069-248a, manifest 8a2ca2a1…), and the go for step 2.'},
  {'at': '16:22 UTC', 'call': "FC-2's raw (ad336672…) accepted, its kept picture not used: FC-2c, made the way FH-2c and FJ-2c were, with the openings fitted to the painting and FC-2c pinned as step 3's start."},
  {'at': '16:48 UTC', 'call': "(a) with limits: trace FC-2c as painted; the chair backs' shallow crossings as a departure; the seats, the drum and the console's top measured first."},
  {'at': '17:05 UTC', 'call': "The seats: a code move first, a departure if a move makes a new failure; the drum, the console's top (15 px) and the feet pass; a hidden stretch counts within about 3 px of an outline."},
  {'at': '17:21 UTC', 'call': 'FC-2c looks right; step 3 as a narrower capsule on the flat top (superseded at 17:47).'},
  {'at': '17:47 UTC', 'call': "(i): the capsule built into the console's right end cap, a closed paper-white hatch with the lens above it, 15+ px from screen 4, inside the console's outline; the hatch an opening; the step-3 mask the panel traced on FC-2c; s3 rewritten; the departure and the owner-page line."},
  {'at': '18:01 UTC', 'call': "The contact shadows: the raw's whole cast shadows where the 40 px band boxes them, as for FP-2c; compared on FC-2c and used there."}],
 'what': "Version 5 records the Lead's calls on version 4 and FC-2's raw, and adds FC-2c (step 2's picture: the raw's four pieces composited on FC-1 version 3 in code), the maps traced on it, the openings fitted to the painting, the lift and colour checks on it, the painted-lines test with its rules, and step 3 moved into the console's right end cap, traced on FC-2c, which step 3 now starts from, pinned. Steps 1 and 2 are unchanged.",
 'fc2c': {'output': C['output'], 'inputs': C['inputs'], 'changedAgainstFC1': C['changedAgainstFC1'], 'unchangedOutsideTheOutlines': C['unchangedOutsideTheOutlines'], 'feather': C['feather'],
          'shadows': {k: v for k, v in C['shadows'].items() if k != 'parts'}, 'maskOutsideOutlines': C['maskOutsideOutlines'], 'outerInkCheck': {n: {k: v[k] for k in ('medianPx', 'p90Px', 'maxPx', 'pass')} for n, v in C['outerInkCheck'].items()},
          'outlines': {n: {'box': C['outlines'][n]['box'], 'anchors': len(C['outlines'][n]['anchors'])} for n in C['outlines']}},
 'maps': {'place': MP['place'], 'pieces': MP['pieces'], 'overlapNearerOwns': MP['overlapNearerOwns']},
 'lift': {'start': 'FC-1 version 3', 'kept': 'FC-2c', 'pieces': lift, 'missing': [n for n, v in lift.items() if not v['px']], 'rebuildMeanAbsDiff': rebuild},
 'openings': [{'name': n, 'kind': O['kind'], 'fitted': O.get('fitted'), 'boxes': O.get('boxes'), 'lightness': O.get('lightness'), 'note': O.get('note')} for n, O in OF.items()],
 'colours2': {'picture': 'FC-2c', 'map': 'img/fc-regions-fitted.png', 'pass': r['pass'], 'result': r['result'], 'openings': r['areas']['openings'], 'wallsAndFloor': {k: r['areas']['walls and floor'][k] for k in ('inBase', 'grey', 'foreignTotal', 'medianL', 'medianHueOfReadable')}, 'strayShare': r['accents']['strayShare'],
              'onVersion4Map': {'pass': r4['pass'], 'inBase': r4['areas']['walls and floor']['inBase'], 'openings': r4['areas']['openings']},
              'fc1OnTheSameMap': {'pass': r1['pass'], 'inBase': r1['areas']['walls and floor']['inBase'], 'floorInBase': r1['areas']['floor']['inBase']}, 'fc1OnStep1Map': {'pass': r1e['pass'], 'inBase': r1e['areas']['walls and floor']['inBase']},
              'note': "one gate over, for the Lead: walls and floor in the base. FC-1 version 3 itself scores under 60 % on the fitted map, which gives the guide's furniture places back to the floor, where FC-1 version 3 paints the lamps' pale pools; FC-2c scores a little higher than FC-1 version 3 there. Every other gate passes."},
 'step3': {'face': EC['face'], 'hatch': EC['hatch'], 'lens': EC['lens'], 'handle': EC['handle'], 'inks': EC['inks'], 'tests': EC['tests'], 'maskedShare': V['expected']['s3']['maskedShare'], 'rawMaskAlpha': V['expected']['s3']['rawMaskAlpha'],
           'prompt': {'sentence': "It is built into the console bank's sloped right end, set into the end's angled face within its own frame, in the console's own colours", 'was': "It stands at the very right end of the console bank, right of the window's frame: a narrow upright steel housing about 0.3 m wide, 0.5 m tall and 0.3 m deep, on a short foot, in the console's own colours", 'sha256': V['prompts']['s3']['sha256'], 'chars': V['prompts']['s3']['chars']},
           'guide': "img/fc-guide-s3.png: FC-2c with the face drawn flat inside the mask, in the console's gold (#C4950F), the hatch paper-white (#F4EBDD) with a deep outline (#40300A), the lens and the handle deep; only its pixels inside the mask reach the edit",
           'colourAllowance': "unchanged: colour-check-f1.py's capsule hue band for FC, as version 4"},
 'ownerLine': 'The food capsule is built into the right end of the console: a standing unit there would have covered the corner of the window.',
 'motion': "the hatch's polygon goes to the Motion builder once it is fitted to step 3's painting: the capsule's states go there",
 'images': {'zooms': [k for k in NEW if k.startswith('img/check/') and k.split('/')[-1][:-4] in ('seat-left', 'seat-right', 'foot-left', 'foot-right', 'console-top-left', 'console-top-right', 'corner-left', 'corner-right', 'back-left', 'back-right')],
            'step3': 'img/check/endcap-s3.png', 'shadows': 'img/check/shadows-fc2c.png', 'label': 'AI-generated: crops and code composites of AI-generated pictures with code-drawn marks, for checking only, not assets'}}
M['cost']['spentSoFar'] = M['cost'].get('spentSoFar') or 'see the image records'
json.dump(M, open(os.path.join(PUB, 'sheet-fc.json'), 'w'), indent=1)
print('manifest', sha(os.path.join(PUB, 'sheet-fc.json')), '| s3', V['expected']['s3']['maskedShare'], V['expected']['s3']['rawMaskAlpha'][:12], '| prompt s3', V['prompts']['s3']['sha256'][:12], V['prompts']['s3']['chars'],
      '| lift expected', V['expected']['lift']['maskedShare'], V['expected']['lift']['rawMaskAlpha'][:12], '| lifted', {k: v['px'] for k, v in lift.items()}, 'rebuild', rebuild,
      '| colours2', r['pass'], {k: v for k, v in r['result'].items() if not v}, '| kit openings test', K['openingsTest']['passed'], '| painted test', XP['passed'], len(XP['failures']))
