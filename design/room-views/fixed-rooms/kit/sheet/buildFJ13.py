# Sheet FJ version 1.3 from version 1.2's published folder (pub-fj, checked against its read-back _rb-fj12): FJ-2c corrected (the
# outlines on the ink's outer edge), FJ-3c (step 3's raw hatch moved right 3 and up 25 in code), the step-3 lift's own outline and
# split, the hatch's fits, the maps, the openings test by the Lead's two limits, the 24 view runs and the check images; the manifest
# patched. The Lead's calls of 28 November 2026, about 21:19, 21:47, 21:50 and 21:56 UTC.
import hashlib, json, os, shutil, sys, importlib.util
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); PUB = os.path.join(D, 'pub-fj'); RB = os.path.join(D, '_rb-fj12'); F3 = os.path.join(D, 'fj3c')
sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest(); bsha = lambda b: hashlib.sha256(b).hexdigest()
v12 = json.load(open(os.path.join(RB, 'sheet-fj.json')))
assert sha(os.path.join(RB, 'sheet-fj.json')) == 'a0d62496c44edb1deb8205ee90b7d2630f305e84c1ed02450edf48e5424f5095'
NEW = {'compositeFJ2c.py': 'compositeFJ2c.py', 'composite-FJ2c.json': 'fj2c/out13/composite-FJ2c.json', 'painted-FJ.json': 'fj2c/out13/painted-FJ.json',
       'compositeFJ3c.py': 'compositeFJ3c.py', 'composite-FJ3c.json': 'fj3c/out/composite-FJ3c.json',
       'fitFJ.py': 'fitFJ.py', 'openings-fj-fitted.json': 'fj3c/openings-fj-fitted.json', 'mapFJ.py': 'mapFJ.py',
       'img/fj-regions-fitted.png': 'fj3c/fj-regions-fitted.png', 'img/fj-openings-fitted.png': 'fj3c/fj-openings-fitted.png', 'img/fj-place3-3c.png': 'fj3c/fj-place3-3c.png', 'img/fj-split3-3c.png': 'fj3c/fj-split3-3c.png',
       'hatchtestFJ.py': 'hatchtestFJ.py', 'hatchtest-fj.json': 'fj3c/hatchtest-fj.json', 'hatchtestFJ-v12.py': '_hatchtestFJ-v12.py',
       'f1_tools.py': 'f1_tools.py', 'checkFJ13.py': 'checkFJ13.py', 'jailview402.json': 'fj3c/jailview402.json',
       'img/check/basin-top-fj2c.png': 'fj3c/check13/basin-top-fj2c.png', 'img/check/hatch-fj3c.png': 'fj3c/check13/hatch-fj3c.png', 'img/check/view-fj3c-402.png': 'fj3c/check13/view-fj3c-402.png'}
files = json.load(open(os.path.join(PUB, '_files.json')))
for f in files:   # version 1.2's files as published, unless version 1.3 replaces them
    if f != 'sheet-fj.json' and sha(os.path.join(RB, f)) != sha(os.path.join(PUB, f)): sys.exit(f'STOP: {f} differs from version 1.2')
for f, h in (('compositeFJ2c.py', None), ('fj3c/out/fj-3c.png', None)): pass
# the scripts copied must be the ones the outputs came from
for a, b in (('compositeFJ3c.py', 'fj3c/compositeFJ3c.py'), ('fitFJ.py', 'fj3c/fitFJ.py'), ('mapFJ.py', 'fj3c/mapFJ.py'), ('hatchtestFJ.py', 'fj3c/hatchtestFJ.py'), ('checkFJ13.py', 'fj3c/checkFJ13.py')):
    if sha(os.path.join(D, a)) != sha(os.path.join(D, b)): sys.exit(f'STOP: {a} is not the script that made the outputs ({b})')
for to, frm in NEW.items():
    os.makedirs(os.path.dirname(os.path.join(PUB, to)) or PUB, exist_ok=True); shutil.copyfile(os.path.join(D, frm), os.path.join(PUB, to))
files = sorted(set(files) | set(NEW)); json.dump(files, open(os.path.join(PUB, '_files.json'), 'w'), indent=1)
H = lambda f: {'published': f, 'sha256': sha(os.path.join(PUB, f))}
J = lambda f: json.load(open(os.path.join(PUB, f)))
C2, C3, T, OF = J('composite-FJ2c.json'), J('composite-FJ3c.json'), J('hatchtest-fj.json'), {o['name']: o for o in J('openings-fj-fitted.json')['openings']}
F2P, F3P = os.path.join(D, 'fj2c', 'out13', 'fj-2c.png'), os.path.join(F3, 'out', 'fj-3c.png')
px = lambda f: bsha(np.array(Image.open(f).convert('RGB')).tobytes())
assert px(F2P) == C2['output']['pixelsSha256'] == C3['inputs']['FJ-2c']['pixelsSha256'] and px(F3P) == C3['output']['pixelsSha256'] and T['passed']
M = json.loads(json.dumps(v12)); V = M['kit']['views']['FJ']
M['version'] = '1.3'; M['date'] = '2026-11-29'   # this version's date (the Lead's calls were on 28 November)
V['files']['regions'] = H('img/fj-regions-fitted.png'); V['files']['openingsFitted'] = H('img/fj-openings-fitted.png')
V['files']['placeLift3'] = H('img/fj-place3-3c.png'); V['files']['splitLift3'] = H('img/fj-split3-3c.png'); V['splitLift3'] = {'ration hatch': 30}
pl = np.array(Image.open(os.path.join(PUB, 'img/fj-place3-3c.png')).convert('L')) > 127
V['expected']['lift3'] = {'maskedShare': round(float(pl.mean()), 4), 'rawMaskAlpha': bsha(np.where(pl, 0, 255).astype(np.uint8).tobytes()),
                          'keptName': 'FJ-3c', 'keptPixels': C3['output']['pixelsSha256'], 'keptFileSha256': C3['output']['sha256'],
                          'keptBuiltBy': 'compositeFJ3c.py <records folder> <fj-2c.png>, from step 3\'s raw (img/FJ-3-raw.png) as the records page holds it, on FJ-2c version 1.3 (compositeFJ2c.py)'}
e3 = V['expected']['s3']; e3['fj3MadeOn'] = {'name': 'FJ-2c, versions 1.1 and 1.2', 'pixelsSha256': e3['startPixels'], 'fileSha256': e3['startFileSha256'], 'note': "step 3's edit (FJ-3) was made on it; FJ-3c is composited on FJ-2c version 1.3, the same picture with its outlines on the ink's outer edge (the hatch stands far from the basin's and the bench's edges, so the raw stays valid)"}
e3.update({'startPixels': C2['output']['pixelsSha256'], 'startFileSha256': C2['output']['sha256']})
M['kit']['tool'] = {'file': 'f1_tools.py', 'sha256': sha(os.path.join(PUB, 'f1_tools.py')), 'version': '1.3'}
more = {f['published']: f for f in M['kit']['more']}
for f in ('openings-fj-fitted.json', 'composite-FJ2c.json', 'painted-FJ.json', 'compositeFJ2c.py', 'fitFJ.py', 'mapFJ.py', 'hatchtestFJ.py', 'hatchtest-fj.json',
          'compositeFJ3c.py', 'composite-FJ3c.json', 'hatchtestFJ-v12.py', 'checkFJ13.py', 'jailview402.json', 'img/check/basin-top-fj2c.png', 'img/check/hatch-fj3c.png', 'img/check/view-fj3c-402.png'): more[f] = H(f)
for f in more.values(): assert f['sha256'] == sha(os.path.join(PUB, f['published'])), f['published']
M['kit']['more'] = list(more.values())
S = {s['step']: s for s in M['steps']}
S[3]['inputs'][0] = f"FJ-2c version 1.3, pinned (pixels {C2['output']['pixelsSha256']}): rebuild it with compositeFJ2c.py; the tool's s3, keep3 and lift3 check it. Step 3's edit, FJ-3, was made on FJ-2c versions 1.1 and 1.2 (pixels {e3['fj3MadeOn']['pixelsSha256']})"
S[3]['check'] = "f1_tools.py lift3 on FJ-3c, with its own outline and split (img/fj-place3-3c.png, img/fj-split3-3c.png), then colours FJ 3 on FJ-3c"
S[3]['status'] = 'done'
S[3]['done'] = f"FJ-3: step 3's raw accepted (5522a15c…), its keep (7fdcf68b…) superseded; the raw's whole hatch moved right {C3['move']['rightPx']} and up {C3['move']['upPx']} px in code: FJ-3c (pixels {C3['output']['pixelsSha256'][:16]}…), on FJ-2c version 1.3"
fr = C3['frame']
M['departures'].append({'what': f"The ration hatch is {fr['sizeM'][0]:.2f} × {fr['sizeM'][1]:.2f} m, not 0.19 × 0.40 m: x {fr['placeM']['x'][0]:.2f} to {fr['placeM']['x'][1]:.2f} m from the room’s middle and {fr['placeM']['y'][0]:.2f} to {fr['placeM']['y'][1]:.2f} m up (planned x 2.21 to 2.40, 1.22 to 1.62 m up).",
    'why': f"Step 3’s raw painted the hatch whole and as described, but about twice the planned size, and the bigger hatch reads better on a phone. It is moved in code ({C3['move']['rightPx']} px right and {C3['move']['upPx']} px up, {C3['move']['rightM']} m and {C3['move']['upM']} m on the back wall), centred in its wall panel between the rivet columns. No straight move up clears both the basin’s wall plate below and the chamfered corner of the plate above.",
    'decided': "The Lead’s calls, 28 November (about 21:19 and 21:50 UTC): the raw’s hatch accepted, moved in code; option (c), the hatch centred in its panel."})
M['cost']['spentSoFar'] = 'about $0.17 (FJ-1 $0.058, FJ-2 $0.057 and FJ-3 $0.057, from the image records)'
# the lift on FJ-3c with its own outline, and the colours on FJ-2c and FJ-3c with version 1.3's map, as the tool runs them
spec = importlib.util.spec_from_file_location('lift5', os.path.join(PUB, 'lift5.py')); L5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(L5)
s2, k3 = np.array(Image.open(F2P).convert('RGB')), np.array(Image.open(F3P).convert('RGB'))
b, alpha = L5.matte(s2, k3, pl); sp = np.array(Image.open(os.path.join(PUB, 'img/fj-split3-3c.png')).convert('L'))
lift3 = {n: {'px': int((b & (sp == g)).sum()), 'shareOfItsOutline': round(float((b & (sp == g)).sum() / (sp == g).sum()), 4)} for n, g in V['splitLift3'].items()}
spec = importlib.util.spec_from_file_location('cc', os.path.join(PUB, 'colour-check-f1.py')); cc = importlib.util.module_from_spec(spec); spec.loader.exec_module(cc)
rg = os.path.join(PUB, 'img/fj-regions-fitted.png'); r2, r3 = cc.check('FJ', F2P, rg), cc.check('FJ', F3P, rg)
col = lambda r, pic: {'picture': pic, 'map': 'img/fj-regions-fitted.png (version 1.3)', 'pass': r['pass'], 'result': r['result'], 'openings': r['areas']['openings'],
                      'wallsAndFloor': {k: r['areas']['walls and floor'][k] for k in ('inBase', 'grey', 'foreignTotal', 'medianL', 'medianHueOfReadable')}, 'strayShare': r['accents']['strayShare']}
# the 24 view runs (the plan page's views, the hatch at FJ-3c's size and place in rooms.mjs)
VJ = json.load(open(os.path.join(D, '..', 'page', 'views.json'))); jv = {k: v for k, v in VJ['views'].items() if v['room'] == 'jail'}
views = {k: {'issues': v['issues'], 'eachViewer': [a['viewer'] for a in v['eachViewer']], 'hatch': next(c for c in v['clear'] if 'hatch' in c['name']), 'faces': {pid: c['faceCovered'] for pid, c in v['per'].items() if c['faceCovered']}} for k, v in sorted(jv.items())}
VL = json.load(open(os.path.join(PUB, 'jailview402.json')))
ov = lambda t, h: max(0, min(t['x1'], h['x1']) - max(t['x0'], h['x0'])) * max(0, min(t['y1'], h['y1']) - max(t['y0'], h['y0']))
hb = next(c for c in VL['200']['clear'] if 'hatch' in c['name'])['box']; vega = next(t for t in VL['200']['tags'] if t['id'] == 'J3')
h = OF['ration hatch']
M['v13'] = {
 'status': 'Version 1.3 · FJ-3c, the ration hatch moved in code · FJ-2c’s outlines on the ink’s outer edge · for the Lead’s review',
 'what': "Version 1.3 records the Lead's calls on step 3. FJ-2c is corrected, its outlines on the ink's outer edge, and pinned again as step 3's start. FJ-3c takes step 3's raw hatch whole and moves it right 3 and up 25 px in code. The step-3 lift gets its own outline and split, traced on FJ-3c, and the tool (version 1.3) lifts FJ-3c with them. The hatch's frame, lens, paper hatch and handle are fitted. The openings test is gated by the Lead's two limits. The plan's 24 Jail views run with the hatch at its new size.",
 'calls': [{'at': '21:19 UTC', 'call': 'FJ-3: the raw’s hatch accepted (5522a15c…) and moved in code, as FJ-3c; FJ-3’s kept picture (7fdcf68b…) superseded; no re-run. The hatch is about twice the planned size and reads better on a phone.'},
           {'at': '21:47 UTC', 'call': 'FJ-2c and FH-2c corrected now, before the owner page: the outward normal, the outlines on the ink’s outer edge. FJ-2c first, pinned again as step 3’s start; FJ-3’s call used the earlier FJ-2c. Every composite’s record now carries the outer-ink check (median, 90th percentile, max), the target a median of 0.5 px or less.'},
           {'at': '21:50 UTC', 'call': 'FJ-3c is option (c), the hatch centred in its panel: right 3, up 25, on the corrected FJ-2c. The 15 px rule is split by what it protects: 15 px or more from openings and long painted edges; 10 px or more from small painted details (rivet dots, corner points such as the plate’s chamfer).'},
           {'at': '21:56 UTC', 'call': '(c) stands as built: the plate above at 14.95 px passes. A gap counts as the whole rows (or columns) of clear wall between the two ink lines, so 15 clear rows pass the 15 px limit; the continuous figure is reported beside it. No resampling.'}],
 'fj2c': {'version': '1.3', 'output': C2['output'], 'previous': C2['previous'], 'outerInkCheck': C2['outerInkCheck'], 'changedAgainstFJ2': C2['changedAgainstFJ2'], 'boxes': {k: v['box'] for k, v in C2['outlines'].items()},
          'basinTop': {'was': 774.67, 'now': round(min(p[1] for p in C2['outlines']['basin']['points']), 2)}},
 'fj3c': {'output': C3['output'], 'inputs': C3['inputs'], 'start': C3['start'], 'move': C3['move'], 'frame': C3['frame'], 'snap': C3['outline']['snap'], 'changedAgainstFJ2c': C3['changedAgainstFJ2c'], 'shadow': C3['shadow'],
          'supersededKeep': '7fdcf68bf249fb7cce72e736a2ed98bfb8255b477abf76105d1408cee3fe1df8'},
 'hatchTest': {k: T[k] for k in ('rule', 'measure', 'hatch', 'features', 'lines', 'nearestStrongInkPx', 'passed')},
 'lift3': {'start': 'FJ-2c version 1.3', 'kept': 'FJ-3c', 'outline': 'img/fj-place3-3c.png', 'split': 'img/fj-split3-3c.png', 'pieces': lift3, 'missing': [k for k, v in lift3.items() if not v['px']]},
 'colours3': col(r3, 'FJ-3c'), 'colours2': col(r2, 'FJ-2c version 1.3'),
 'fits': {k: {kk: vv for kk, vv in h[k].items() if kk != 'fitted'} for k in ('frame', 'lens', 'hatch', 'handle')},
 'views': {'runs': sum(len(v['eachViewer']) for v in views.values()), 'perView': views, 'issues': sorted({i for v in views.values() for i in v['issues']}),
           'hatchCoveredByAPerson': any(v['hatch']['covered'] for v in views.values()), 'hatchShownMinPct': min(v['hatch']['shownPct'] for v in views.values()),
           'facesCovered': {k: v['faces'] for k, v in views.items() if v['faces']},
           'tagOverHatch': {'at': '200% text, every phone and viewer', 'tag': 'Vega’s (J3)', 'coversPct402': round(100 * ov(vega, hb) / ((hb['x1'] - hb['x0']) * (hb['y1'] - hb['y0']))), 'coversPctAll': [51, 52],
                            'note': 'with the hatch at its new size; version 1.2’s smaller hatch was 11–13% covered. For the room scene’s next version (0.6.0): tags keep the monitors and the hatch clear.'}},
 'ownerLine': 'The ration hatch sits right of the keypad, above the basin, and is larger than planned: the painted door frame left no room for it beside the door, and the bigger hatch reads better on a phone.',
 'images': {'basinTop': 'img/check/basin-top-fj2c.png', 'hatch': 'img/check/hatch-fj3c.png', 'view402': 'img/check/view-fj3c-402.png', 'label': 'AI-generated: code-drawn marks on AI-generated pictures, for checking only, not assets'}}
# the Lead's acceptance and record fix (29 November 2026, about 12:24 UTC): the measure in the sheet's rules, once; the record relabelled
M['rules'].append("Clearances (the Lead, 28 November, about 21:50 UTC): an opening, anything code fills or lights, stands 15 px or more clear of every other opening and of long painted edges (seams, plates, frames, pieces such as the basin), and 10 px or more clear of small painted details (rivet dots, corner points such as a plate's chamfer). The measure (about 21:56 UTC, confirmed on 29 November): a gap is the whole rows or columns of clear wall between the two ink lines, with the continuous figure reported beside it; on a diagonal, it is the straight gap between the nearest pixels' corners.")
M['v13']['status'] = 'Version 1.3 · FJ-3c, the ration hatch moved in code · FJ-2c’s outlines on the ink’s outer edge · accepted by the Lead, 29 November'
M['v13']['calls'].append({'at': '12:24 UTC, 29 November', 'call': 'Version 1.3 accepted: the Jail is done for the combined owner page. One record fix: composite-FJ2c.json’s figure for step 3’s mask relabelled as the step-3 edit’s mask, used once (not gated), so no published record shows a failing check; the measure recorded once in the sheet’s rules.'})
assert 'hatchStep3Mask' not in C2['basinClearance']['px'] and C2['basinClearance']['pass'] and C2['recordFixed']
o1 = M['v11']['colours2']['onVersion1Map']   # version 1.1's comparison on version 1's planned map: kept, marked not gated
if 'pass' in o1: M['v11']['colours2']['onVersion1Map'] = {'what': "version 1's planned map, for comparison (not gated): the keypad's frame lies inside its planned square, so the openings read light there; the gated check is on the fitted map", 'openings': o1['openings']}
M['v13']['recordFix'] = {'at': '29 November', 'basinClearance': C2['basinClearance'],
 'what': "Republished on 29 November, after the Lead's acceptance. composite-FJ2c.json no longer gates the basin against step 3's mask: that mask was the step-3 edit's, used once, on FJ-2c version 1.2 (the basin 16.0 px clear of it), and the hatch has since moved; the openings test below gates it where it stands, the basin among its features. The record keeps the figure, 14.0 px on FJ-2c version 1.3, under notGated, as the step-3 edit's mask, used once (not gated). Version 1.1's colour comparison on version 1's planned map is marked not gated the same way. The gap measure is now in the sheet's rules. No picture, outline or other figure changes."}
json.dump(M, open(os.path.join(PUB, 'sheet-fj.json'), 'w'), indent=1)
print('manifest', sha(os.path.join(PUB, 'sheet-fj.json')), '| files', len(files), '| tool', M['kit']['tool']['sha256'][:12], '| lift3', lift3, '| lift3 share', V['expected']['lift3']['maskedShare'], V['expected']['lift3']['rawMaskAlpha'][:12],
      '| colours2', r2['pass'], '| colours3', r3['pass'], r3['areas']['openings'], '| test', T['passed'], '| views', M['v13']['views']['runs'], M['v13']['views']['issues'] or 'no issues', 'hatch shown min', M['v13']['views']['hatchShownMinPct'],
      '| Vega over the hatch at 402/200%', M['v13']['views']['tagOverHatch']['coversPct402'])
