# Sheet FP version 5 from version 4's published folder (pub-fp; version 4's manifest f5e53506..., kept in _pub-fp-v4): FP-2c, step
# 2's picture as a code composite on FP-1 (the Lead's calls of 29 November 2026, about 17:17, 17:37 and 18:01 UTC), pinned for the
# lift; the maps traced on it, the openings fitted to the painting, the lift and colour checks on it, the painted-lines test on its
# traced outlines, and the code moves recorded as a departure. Steps 1 and 2 are unchanged: their guides, masks, maps and prompts are
# version 4's byte for byte. Generates no picture. Usage: python3 -I buildFP5.py <records folder>
import hashlib, json, os, shutil, sys, importlib.util
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); PUB = os.path.join(D, 'pub-fp'); V4 = os.path.join(D, '_pub-fp-v4'); C2 = os.path.join(D, '..', 'fp2c4'); REC = sys.argv[1]
sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest(); bsha = lambda b: hashlib.sha256(b).hexdigest()
assert sha(os.path.join(V4, 'sheet-fp.json')) == 'f5e535061b6c01b592974d544764f3675ccaa17d64133f07367c8dd4fa36af12'
v4 = json.load(open(os.path.join(V4, 'sheet-fp.json')))
CHECK = ('band-left', 'band-right', 'rail-left', 'rail-right', 'wall-left', 'wall-right', 'gap-left', 'gap-right', 'shadows-cast', 'shadows-band')
NEW = {'composite-FP2c.json': 'composite-FP2c.json', 'compositeFP2c.py': 'compositeFP2c.py', 'fitFP.py': 'fitFP.py', 'openings-fp-fitted.json': 'openings-fp-fitted.json',
       'mapFP.py': 'mapFP.py', 'maps-fp.json': 'maps-fp.json', 'ext2cFP.py': 'ext2cFP.py', 'ext2c-fp.json': '_out/ext2c-fp.json', 'ext2c-fp-aspainted.json': '_out/ext2c-fp-aspainted.json',
       'img/fp-place-2c.png': 'img/fp-place-2c.png', 'img/fp-split-2c.png': 'img/fp-split-2c.png', 'img/fp-regions-fitted.png': 'img/fp-regions-fitted.png', 'img/fp-openings-fitted.png': 'img/fp-openings-fitted.png',
       'fitedgesF.py': '../sheet/fitedgesF.py', **{f'img/check/{n}.png': f'check5/{n}.png' for n in CHECK}}
for f in json.load(open(os.path.join(V4, '_files.json'))):   # version 4's files as published, unless version 5 replaces them
    if f not in NEW and f != 'sheet-fp.json' and sha(os.path.join(PUB, f)) != sha(os.path.join(V4, f)): sys.exit(f'STOP: {f} differs from version 4')
os.makedirs(os.path.join(PUB, 'img', 'check'), exist_ok=True)
for to, frm in NEW.items(): shutil.copyfile(os.path.join(C2, frm), os.path.join(PUB, to))
H = lambda f: {'published': f, 'sha256': sha(os.path.join(PUB, f))}
J = lambda f: json.load(open(os.path.join(PUB, f)))
M = json.loads(json.dumps(v4)); V = M['kit']['views']['FP']; C = J('composite-FP2c.json'); OF = {o['name']: o for o in J('openings-fp-fitted.json')['openings']}; MP = J('maps-fp.json'); X2 = J('ext2c-fp.json'); XA = J('ext2c-fp-aspainted.json')
spec = importlib.util.spec_from_file_location('lift5', os.path.join(PUB, 'lift5.py')); L5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(L5)
spec = importlib.util.spec_from_file_location('cc', os.path.join(PUB, 'colour-check-f1.py')); cc = importlib.util.module_from_spec(spec); spec.loader.exec_module(cc)
img = lambda f, mode=None: np.array(Image.open(os.path.join(PUB, f)).convert(mode) if mode else Image.open(os.path.join(PUB, f)))
M['version'] = 5; M['date'] = '2026-11-29'
M['previous'] = {'version': 4, 'published': '1795972347-14ae', 'manifestSha256': 'f5e535061b6c01b592974d544764f3675ccaa17d64133f07367c8dd4fa36af12', 'accepted': 'the Lead, 29 November, about 17:13 UTC; step 2 had the go'}
M['history'] = v4['history'] + [M['previous']]
# ---- step 2: FP-2c, its maps and its lift
V['files']['regionsV4'] = V['files']['regions']; V['files']['regions'] = H('img/fp-regions-fitted.png'); V['files']['openingsFitted'] = H('img/fp-openings-fitted.png')
V['files']['placeLift'] = H('img/fp-place-2c.png'); V['files']['splitLift'] = H('img/fp-split-2c.png'); V['splitLift'] = dict(V['split'])
pl = img('img/fp-place-2c.png', 'L') > 127; al = np.where(pl, 0, 255).astype(np.uint8)
V['expected']['lift'] = {'maskedShare': round(float(pl.mean()), 4), 'rawMaskAlpha': bsha(al.tobytes()), 'keptName': 'FP-2c', 'keptPixels': C['output']['pixelsSha256'], 'keptFileSha256': C['output']['sha256'],
                         'keptBuiltBy': "compositeFP2c.py <records folder>, from FP-1 and FP-2 version 4's raw and kept picture as the records page holds them"}
more = {f['published']: f for f in M['kit']['more']}
for f in ('openings-fp-fitted.json', 'composite-FP2c.json', 'compositeFP2c.py', 'fitFP.py', 'mapFP.py', 'maps-fp.json', 'ext2cFP.py', 'ext2c-fp.json', 'ext2c-fp-aspainted.json', 'fitedgesF.py', *[k for k in NEW if k.startswith('img/check/')]): more[f] = H(f)
M['kit']['more'] = list(more.values())
S = {s['step']: s for s in M['steps']}
S[2]['done'] = "FP-2 (under version 4): its raw (94cc667c…) accepted, its kept picture (55504a37…) not used; step 2's picture is FP-2c, the raw's three pieces composited on FP-1 in code, the table moved 5 px lower and the chairs 2 px lower"
S[2]['check'] = S[2]['check'] + '; from version 5 the lift takes the outline and split map traced on FP-2c (img/fp-place-2c.png, img/fp-split-2c.png; lift FP <FP-1> <FP-2c>), and the colours use img/fp-regions-fitted.png'
# ---- the openings, fitted to the painting
M['openings']['fitted'] = {'file': 'openings-fp-fitted.json', 'map': 'img/fp-openings-fitted.png', 'note': "all four fitted on FP-1, which paints them (fitFP.py); FP-2c keeps FP-1's pixels in them, but where the round table covers the door's foot (planned, recorded)"}
M['openings']['testOnFP2c'] = [{'name': r['opening'], 'piece': r['piece'], 'coversPx': r['coversPx'], 'clearPx': r['clearPx'], 'passes': r['passes'], **({'planned': r['planned']} if r.get('planned') else {})} for r in X2['openingsFitted']]
# ---- the departure: the code moves
mv = C['moves']['byPiece']
M['departures'].append({'what': f"In FP-2c the round table stands {mv['round table']['dy']} px lower than step 2's raw paints it (about 3 cm nearer the camera), and both chairs {mv['left chair']['dy']} px lower, moved in code: each piece's raw pixels inside its traced outline shifted whole, FP-1's floor where it stood, its cast shadow moved with it.",
    'why': "As the raw paints them, FP-1's painted dark band tops end at the door frame 11 px above the table's back rim (over 9.5 and 10 px), and the right wall rail's painted foot line runs 13 px above the right chair back's top (over 20.5 px). Moved, every painted line stands 15 px or more clear of the pieces or crosses them at 45° or more. The chairs move 2 px, not 1: at 1 px the right rail still runs 14 px above the back's top, over 8 px.",
    'decided': "The Lead's calls, 29 November: code moves (about 17:37 UTC: option (b), falling back to (a)); the chairs 2 px lower accepted (about 18:01 UTC).", 'since': 'version 5'})
# ---- the extended test on FP-2c's traced outlines
XP, XG = X2['edges']['painted'], X2['edges']['guide']
M['extendedTest']['onFP2c'] = {'file': 'ext2c-fp.json', 'on': "FP-2c's traced outlines, after the code moves (composite-FP2c.json)", 'passed': X2['passed'], 'paintedPassed': XP['passed'], 'paintedFailures': XP['failures'],
    'openingsFittedPassed': not X2['openingsFittedFailures'], 'openingsPlannedPassed': X2['plannedOpeningsPassed'], 'guidePassed': XG['passed'], 'guideFailures': XG['failures'],
    'asPainted': {'file': 'ext2c-fp-aspainted.json', 'passed': XA['passed'], 'paintedFailures': XA['edges']['painted']['failures'], 'note': "the same test on the outlines where the raw paints the pieces: the three items the code moves clear"},
    'note': "the painted lines and the fitted openings decide; the guide's lines are listed and do not gate (the Lead, about 18:01 UTC)",
    'precision': "the outlines' points are kept to 6 decimals from version 5, so the maps re-rasterise the composite's feather exactly. On them the guide's back wall skirting top crosses the table at 38.5° on the right and 44.7° on the left; on the 2-decimal points the Lead saw, at 38.7° and 45.0°"}
# ---- the lift on FP-2c and the colours, as the tool runs them
s1 = np.array(Image.open(os.path.join(REC, 'img', 'FP-1.png')).convert('RGB')); k2 = np.array(Image.open(os.path.join(C2, '_out', 'fp-2c.png')).convert('RGB'))
assert sha(os.path.join(REC, 'img', 'FP-1.png')) == 'c5a02f244b7eff2932fbe9d4a2b68a191f6118e6140814d47c3abfde49ad4025' and bsha(k2.tobytes()) == C['output']['pixelsSha256']
sp = img('img/fp-split-2c.png', 'L'); b, alpha = L5.matte(s1, k2, pl)
lift = {n: {'px': int((b & (sp == g)).sum()), 'shareOfItsOutline': round(float((b & (sp == g)).sum() / (sp == g).sum()), 4)} for n, g in V['splitLift'].items()}
rebuild = round(float(np.abs(L5.rebuild(s1, k2, alpha).astype(int) - k2).mean()), 4)
r = cc.check('FP', os.path.join(C2, '_out', 'fp-2c.png'), os.path.join(PUB, 'img/fp-regions-fitted.png')); r4 = cc.check('FP', os.path.join(C2, '_out', 'fp-2c.png'), os.path.join(PUB, 'img/fp-regions.png'))
r1 = cc.check('FP', os.path.join(REC, 'img', 'FP-1.png'), os.path.join(PUB, 'img/fp-regions-fitted.png'))
DOOR = OF['door']['onFP2c']['behindTheTable']
M['v5'] = {
 'status': "Version 5 · FP-2c, step 2 completed in code, with its maps, the fitted openings and the lift · for the Lead’s review",
 'calls': [
  {'at': '17:13 UTC', 'call': 'Sheet FP version 4 accepted (1795972347-14ae, manifest f5e53506…), and the go for step 2.'},
  {'at': '17:17 UTC', 'call': "FP-2 version 4's raw (94cc667c…) accepted, and the stray-accents gate (0.218 %) with a note: the lamp's light on the furniture. FP-2c: the raw checked against FP-1's painted lines first, then the table, the chairs, the posts and the whole foot plates traced, with contact shadows in code, FP-2c's own lift outline and split, and the extended test on the traced outlines; the door behind the table recorded."},
  {'at': '17:37 UTC', 'call': "(b), falling back to (a): the table about 5 px lower and both chairs lower, moved in code, with the contact shadows at the new places and FP-1's floor where the pieces stood. The drum against the seats is not gated, as long as the nearer piece takes any overlap cleanly and the two outlines do not merge into one line. The painted-lines test re-run on the moved outlines."},
  {'at': '18:01 UTC', 'call': "The chairs 2 px lower, accepted. The contact shadows are the raw's whole cast shadows, the method recorded in FP-2c's record. The drum and the seats at 4.1 and 4.4 px, accepted. The guide's skirting at 38.7° does not gate. Stray accents at 0.224 % fall under the lamp note. Then FP-2c's maps and lift, then version 5."}],
 'what': "Version 5 records the Lead's calls on version 4 and FP-2's raw, and adds FP-2c (step 2's picture: the raw's three pieces composited on FP-1 in code, moved, with the raw's cast shadows), the maps traced on it, the openings fitted to the painting, the lift and colour checks on it, and the painted-lines test on its traced outlines. Steps 1 and 2 are unchanged: their guides, masks, maps and prompts are version 4's, byte for byte.",
 'fp2c': {'output': C['output'], 'inputs': C['inputs'], 'changedAgainstFP1': C['changedAgainstFP1'], 'unchangedOutsideTheOutlines': C['unchangedOutsideTheOutlines'], 'feather': C['feather'], 'moves': C['moves'],
          'shadows': {k: v for k, v in C['shadows'].items() if k != 'parts'}, 'maskOutsideOutlines': C['maskOutsideOutlines'], 'drumAndSeats': C['drumAndSeats'], 'colourNote': C['rawColourNote'],
          'outerInkCheck': {n: {k: v[k] for k in ('medianPx', 'p90Px', 'maxPx', 'pass')} for n, v in C['outerInkCheck'].items()}, 'outlines': {n: {'box': C['outlines'][n]['box'], 'anchors': len(C['outlines'][n]['anchors'])} for n in C['outlines']}},
 'maps': {'place': MP['place'], 'pieces': MP['pieces'], 'overlapNearerOwns': MP['overlapNearerOwns']},
 'lift': {'start': 'FP-1', 'kept': 'FP-2c', 'pieces': lift, 'missing': [n for n, v in lift.items() if not v['px']], 'rebuildMeanAbsDiff': rebuild},
 'openings': [{'name': n, 'kind': O['kind'], 'box': O['box'], 'by': O['by'], 'values': O.get('values'), 'gate': O.get('gate'), 'onFP2c': O['onFP2c'], 'note': O['note']} for n, O in OF.items()],
 'door': {'leaves': OF['door']['leaves'], 'frameInnerEdge': OF['door']['frameInnerEdge']['box'], 'windows': {k: v['box'] for k, v in OF['door']['windows'].items()}, 'behindTheTable': DOOR},
 'colours2': {'picture': 'FP-2c', 'map': 'img/fp-regions-fitted.png', 'pass': r['pass'], 'result': r['result'], 'openings': r['areas']['openings'], 'wallsAndFloor': {k: r['areas']['walls and floor'][k] for k in ('inBase', 'grey', 'foreignTotal', 'medianL', 'medianHueOfReadable')},
              'strayShare': r['accents']['strayShare'], 'strayPixels': r['accents']['strayPixels'], 'onVersion4Map': {'pass': r4['pass'], 'strayShare': r4['accents']['strayShare'], 'inBase': r4['areas']['walls and floor']['inBase']},
              'fp1OnTheSameMap': {'pass': r1['pass'], 'strayShare': r1['accents']['strayShare'], 'inBase': r1['areas']['walls and floor']['inBase']},
              'note': "one gate over: stray accents, the lamp's warm light on the furniture under it, as the prompt asks. It falls under the note the Lead accepted on step 2's picture (0.218 %, about 17:17 UTC; FP-2c's 0.224 %, about 18:01 UTC). Every other gate passes; FP-1 alone passes all seven on the same map."},
 'ownerLine': v4['v4']['ownerLine'], 'ownerLineNote': "version 4's line stands: the code moves keep the table and the seats a little nearer, clear in front of the door",
 'motion': "the openings fitted on FP-1 (openings-fp-fitted.json: the door's two leaves, their windows and the frame's inner edge; the door light; the wall panel; the lamp's open shade) are for the Motion builder's door film and lights, under the round table's lifted layer",
 'images': {'zooms': [f'img/check/{n}.png' for n in CHECK[:8]], 'shadows': ['img/check/shadows-cast.png', 'img/check/shadows-band.png'],
            'label': 'AI-generated: crops and code composites of AI-generated pictures with code-drawn marks, for checking only, not assets'}}
M['cost']['spentSoFar'] = "about $0.63 for the four rooms by FP-2 version 4 (the image builder's running estimate, in FP-2 version 4's record)"; M['cost']['spentPill'] = 'about $0.63'
json.dump(M, open(os.path.join(PUB, 'sheet-fp.json'), 'w'), indent=1)
print('manifest', sha(os.path.join(PUB, 'sheet-fp.json')), '| lift expected', V['expected']['lift']['maskedShare'], V['expected']['lift']['rawMaskAlpha'][:12], '| lifted', {k: v['px'] for k, v in lift.items()}, 'rebuild', rebuild,
      '| colours2', r['pass'], [k for k, v in r['result'].items() if not v], r['accents']['strayShare'], '| test', X2['passed'], len(XP['failures']), 'guide', len(XG['failures']), '| door behind the table', DOOR['px'])
