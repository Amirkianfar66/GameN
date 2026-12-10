# Sheet FH version 1.1 from version 1's published folder (pub-fh): the new files beside version 1's, and the manifest patched.
import hashlib, json, os, shutil, sys, importlib.util
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); PUB = os.path.join(D, 'pub-fh'); RB = os.path.join(D, '_rb-fh')
sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest(); bsha = lambda b: hashlib.sha256(b).hexdigest()
v1 = json.load(open(os.path.join(RB, 'sheet-fh.json')))
assert sha(os.path.join(RB, 'sheet-fh.json')) == '46490cd3590f9c4fe3376738286d160057b1a322ab6b26223cc00b5ae7a47946'
for f in json.load(open(os.path.join(PUB, '_files.json'))):
    if f not in ('f1_tools.py', 'sheet-fh.json') and os.path.exists(os.path.join(RB, f)) and sha(os.path.join(RB, f)) != sha(os.path.join(PUB, f)): sys.exit(f'STOP: {f} differs from version 1')
os.makedirs(os.path.join(PUB, 'img', 'check'), exist_ok=True)
NEW = {'img/fh-place-2c.png': 'fh-place-2c.png', 'img/fh-split-2c.png': 'fh-split-2c.png', 'img/fh-regions-fitted.png': 'fh-regions-fitted.png', 'img/fh-openings-fitted.png': 'fh-openings-fitted.png',
       'openings-fh-fitted.json': 'openings-fh-fitted.json', 'composite-FH2c.json': 'composite-FH2c.json', 'maps-fh.json': 'maps-fh.json', 'patients-fh-fitted.json': 'patients-fh-fitted.json',
       'views-fh.json': 'views-fh.json', 'platecheck-fh.json': 'platecheck-fh.json',
       'compositeFH2c.py': 'compositeFH2c.py', 'fitFH.py': 'fitFH.py', 'mapFH.py': 'mapFH.py', 'patientsFH.py': 'patientsFH.py', 'zoomsFH2c.py': 'zoomsFH2c.py',
       **{f'img/check/{n}': f'fh2c/check/{n}' for n in ('zoom-fh2c-h1-side.png', 'zoom-fh2c-h3-foot.png', 'zoom-fh2c-h2-side.png', 'zoom-fh2c-plan-spot.png', 'split-fh2c.png', 'view-fh2c-402.png')},
       'f1_tools.py': 'f1_tools.py'}
for to, frm in NEW.items(): shutil.copyfile(os.path.join(D, frm), os.path.join(PUB, to))
H = lambda f: {'published': f, 'sha256': sha(os.path.join(PUB, f))}
J = lambda f: json.load(open(os.path.join(PUB, f)))
M = json.loads(json.dumps(v1)); V = M['kit']['views']['FH']; C = J('composite-FH2c.json'); OF = J('openings-fh-fitted.json'); MP = J('maps-fh.json'); PT = J('patients-fh-fitted.json'); VW = J('views-fh.json'); PC = J('platecheck-fh.json')
spec = importlib.util.spec_from_file_location('lift5', os.path.join(PUB, 'lift5.py')); L5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(L5)
spec = importlib.util.spec_from_file_location('cc', os.path.join(PUB, 'colour-check-f1.py')); cc = importlib.util.module_from_spec(spec); spec.loader.exec_module(cc)
M['version'] = '1.1'
V['files']['regionsV1'] = V['files']['regions']; V['files']['regions'] = H('img/fh-regions-fitted.png'); V['files']['openingsFitted'] = H('img/fh-openings-fitted.png')
V['files']['placeLift'] = H('img/fh-place-2c.png'); V['files']['splitLift'] = H('img/fh-split-2c.png'); V['splitLift'] = dict(V['split'])
img = lambda f, mode=None: np.array(Image.open(os.path.join(PUB, f)).convert(mode) if mode else Image.open(os.path.join(PUB, f)))
pl = img('img/fh-place-2c.png', 'L') > 127; al = np.where(pl, 0, 255).astype(np.uint8)
V['expected']['lift'] = {'maskedShare': round(float(pl.mean()), 4), 'rawMaskAlpha': bsha(al.tobytes()), 'keptName': 'FH-2c', 'keptPixels': C['output']['pixelsSha256'], 'keptFileSha256': C['output']['sha256'],
                         'keptBuiltBy': 'compositeFH2c.py <records folder>, from FH-1 and FH-2-raw as the records page holds them'}
M['kit']['tool'] = {'file': 'f1_tools.py', 'sha256': sha(os.path.join(PUB, 'f1_tools.py')), 'version': '1.2'}
M['kit']['more'] += [H(f) for f in ('openings-fh-fitted.json', 'composite-FH2c.json', 'maps-fh.json', 'patients-fh-fitted.json', 'views-fh.json', 'platecheck-fh.json',
    'compositeFH2c.py', 'fitFH.py', 'mapFH.py', 'patientsFH.py', 'zoomsFH2c.py', *[f'img/check/{n}' for n in ('zoom-fh2c-h1-side.png', 'zoom-fh2c-h3-foot.png', 'zoom-fh2c-h2-side.png', 'zoom-fh2c-plan-spot.png', 'split-fh2c.png', 'view-fh2c-402.png')])]
S = {s['step']: s for s in M['steps']}
S[1]['done'] = 'FH-1 (057506cf…), accepted by the Lead'
S[2]['done'] = "FH-2: its berths accepted where step 2's raw paints them (raw 58b4c0ac…); its kept picture (9d5d3fe1…) superseded by FH-2c, the raw's berths composited on FH-1 in code"
S[2]['check'] = S[2]['check'] + '; from version 1.1 the lift takes the outline and split map traced on FH-2c (img/fh-place-2c.png, img/fh-split-2c.png; lift FH <FH-1> <FH-2c>), and the colours use img/fh-regions-fitted.png'
CALL1 = 'The Lead’s call, 28 November (about 19:09 UTC): accepted.'
for d in M['departures']: d['decided'] = CALL1
# where the painted head units stand against the guide's (their middles in the picture's x)
F = 512 / np.tan(np.radians(40)); plan_mid = {'H1': (-1.45, 3.45), 'H2': (1.45, 3.45), 'H3': (-1.0, 5.18), 'H4': (1.0, 5.18)}
def mid_at(h, y):
    P = np.array(C['outlines'][h]['points']); xs = []
    for (x0, y0), (x1, y1) in zip(P, np.roll(P, -1, axis=0)):
        if (y0 - y) * (y1 - y) < 0: xs.append(x0 + (y - y0) * (x1 - x0) / (y1 - y0))
    return (min(xs) + max(xs)) / 2
mids = {h: {'painted': round(mid_at(h, 760 if h in ('H1', 'H2') else 720), 1), 'guide': round(512 + F * plan_mid[h][0] / plan_mid[h][1], 1)} for h in plan_mid}
for h, m in mids.items(): m['furtherOutPx'] = round(abs(m['painted'] - 512) - abs(m['guide'] - 512), 1)
M['departures'].append({'what': f"The four berths stand where step 2's raw paints them, not where the guide put them: in the picture the front two stand about {round((mids['H1']['furtherOutPx'] + mids['H2']['furtherOutPx']) / 2)} px further out (their head units' middles at x {mids['H1']['painted']:.0f} and {mids['H2']['painted']:.0f}, not {mids['H1']['guide']:.0f} and {mids['H2']['guide']:.0f}) and lower, the back two about {round((mids['H3']['furtherOutPx'] + mids['H4']['furtherOutPx']) / 2)} px further out (x {mids['H3']['painted']:.0f} and {mids['H4']['painted']:.0f}, not {mids['H3']['guide']:.0f} and {mids['H4']['guide']:.0f}); each is bigger than its area.",
    'why': "The raw paints all four whole and well, and FH-2c takes them from it. The patients are fitted to the painted beds and pillows, and the openings to the painted spots; the six phone views pass with them.",
    'decided': 'The Lead’s call, 28 November (about 19:26 UTC): accepted.'})
M['openings']['fitted'] = {'file': 'openings-fh-fitted.json', 'map': 'img/fh-openings-fitted.png'}
M['cost']['spentSoFar'] = 'about $0.12 (FH-1 and FH-2, from the image records)'
# the lift on FH-2c, as the tool runs it
REC = os.path.join(D, 'fh2c', 'rec'); s1 = np.array(Image.open(os.path.join(REC, 'img/FH-1.png')).convert('RGB')); c2p = os.path.join(D, 'fh2c', 'out', 'fh-2c.png'); k2 = np.array(Image.open(c2p).convert('RGB'))
assert bsha(k2.tobytes()) == C['output']['pixelsSha256']
sp = img('img/fh-split-2c.png', 'L'); b, alpha = L5.matte(s1, k2, pl)
lift = {n: {'px': int((b & (sp == g)).sum()), 'shareOfItsOutline': round(float((b & (sp == g)).sum() / (sp == g).sum()), 4)} for n, g in V['splitLift'].items()}
rebuild = round(float(np.abs(L5.rebuild(s1, k2, alpha).astype(int) - k2).mean()), 4)
# the openings test on the fitted map: each opening FH-1 paints 15+ px clear of step 2's mask (the one the edit used) and of the
# berths as painted (the lift's outline); each opening on a head unit inside its berth's head piece by 2+ px
def clear_gap(a, bm, limit=200):
    if (a & bm).any(): return -1
    g = a.copy(); k = 0
    while not (g & bm).any() and k < limit: g = L5.grow(g, 1); k += 1
    return k - 1
def inside_by(a, mask, limit=60): return -1 if (a & ~mask).any() else clear_gap(a, ~mask, limit)
om = img('img/fh-openings-fitted.png', 'L'); place_v1 = img('img/fh-place.png', 'L') > 127; GREY = {o['name']: o['grey'] for o in J('openings-fh.json')['openings']}
test = []
for o in OF['openings']:
    m = om == GREY[o['name']]; e = {'name': o['name'], 'kind': o['kind'], 'picture': o['picture'], 'px': int(m.sum())}
    if o['picture'] == 'FH-1': e.update({'clearOfStep2MaskPx': clear_gap(m, place_v1), 'clearOfPaintedBerthsPx': clear_gap(m, pl)}); e['passes'] = e['clearOfStep2MaskPx'] >= 15 and e['clearOfPaintedBerthsPx'] >= 15
    else:
        h = o['name'].split()[1]; e['insideHeadPiecePx'] = inside_by(m, sp == V['splitLift'][f'berth {h} head']); e['passes'] = e['insideHeadPiecePx'] >= 2
    test.append(e)
# colours FH 2 on FH-2c with the fitted map, and on version 1's map
r = cc.check('FH', c2p, os.path.join(PUB, 'img/fh-regions-fitted.png')); r1 = cc.check('FH', c2p, os.path.join(PUB, 'img/fh-regions.png'))
O = {o['name']: o for o in OF['openings']}
views = VW['views']; per_phone = {}
for v in views:
    p = per_phone.setdefault(v['phone'], {'minHeadMarginPx': 1e9, 'tagsInside': True, 'issues': set(), 'tagPlaces': set()})
    p['minHeadMarginPx'] = min(p['minHeadMarginPx'], *[min(h['margins']) for h in v['heads']]); p['tagsInside'] &= all(t['inside'] for t in v['tags']); p['issues'] |= set(v['issues']); p['tagPlaces'] |= {t['at'] for t in v['tags']}
for p in per_phone.values(): p['issues'] = sorted(p['issues']); p['tagPlaces'] = sorted(p['tagPlaces'])
M['v11'] = {
 'status': 'Version 1.1 · FH-2c, the fitted openings and patients, for the Lead’s review',
 'spent': 'about $0.12',
 'what': "Version 1.1 records the Lead's calls on version 1 and its two pictures, and adds FH-2c (step 2's picture, the raw's four berths composited on FH-1 in code), the maps traced on it (the lift's outline and split map, the colour check's map), the openings fitted to the painted spots, the four status lamps on plain spots, the patients fitted to the painted beds and pillows, and the six phone views run again with them. The Hospital has no step 3: FH-2c is the room's picture.",
 'calls': [{'at': '19:09 UTC', 'call': 'Sheet FH accepted at version 1795892530-1e01 (manifest 46490cd3…). Its three departures accepted as the Lead’s call: the back berths at ±1.0 m, the wall screen at 2.38–2.95 m, no IV stand.'},
           {'at': '19:18 UTC', 'call': 'FH-1 accepted (057506cf…). Fit every opening by its connected flat black, not by dark runs: the window, the screen and the dock from FH-1; each head unit’s monitor, plate, lamp and strip from FH-2.'},
           {'at': '19:26 UTC', 'call': 'FH-2’s berths accepted where step 2’s raw paints them (raw 58b4c0ac…); its kept picture (9d5d3fe1…) is superseded. FH-2c: the raw inside the traced outlines of the four berths, on FH-1, with contact shadows in code; new maps on FH-2c; the lift and the colours; the openings and the patients fitted; the six views; the berths’ place recorded as the Lead’s call.'}],
 'fh2c': {'output': C['output'], 'inputs': C['inputs'], 'changedAgainstFH1': C['changedAgainstFH1'], 'unchangedOutsideTheOutlines': C['unchangedOutsideTheOutlines'], 'shadows': C['shadows'], 'feather': C['feather'],
          'outlines': {h: {'box': C['outlines'][h]['box'], 'anchors': len(C['outlines'][h]['anchors'])} for h in C['outlines']}},
 'headUnits': mids,
 'maps': {'place': MP['place'], 'pieces': MP['pieces'], 'overlapFrontOwns': MP['overlapFrontOwns'], 'splitLines': MP['lines']},
 'lift': {'start': 'FH-1', 'kept': 'FH-2c', 'pieces': lift, 'missing': [n for n, v in lift.items() if not v['px']], 'rebuildMeanAbsDiff': rebuild},
 'openings': [{'name': n, 'kind': O[n]['kind'], 'picture': O[n]['picture'], 'by': O[n]['by'], 'box': O[n]['box'], 'values': O[n]['values'], **({'gate': O[n]['gate']} if 'gate' in O[n] else {})} for n in O if not O[n].get('drawnByCode')],
 'openingsSameOnTheRaw': "Each monitor, plate and light strip fitted on FH-2c is the same part, pixel for pixel, as the one fitted on step 2's raw (FH-2c is the raw inside the outlines)",
 'lamps': [{'name': n, 'centre': O[n]['centre'], 'radiusPx': O[n]['radiusPx'], 'spot': O[n]['spot'], 'gapToNearestPatientPx': PC['openings'][n].get('gapToNearestFigurePx')} for n in O if O[n].get('drawnByCode')],
 'openingsTest': {'rule': "each opening FH-1 paints 15+ px clear of step 2's mask (the one the edit used) and of the berths as painted (the lift's outline); each opening on a head unit inside its berth's head piece by 2+ px", 'openings': test, 'passed': all(e['passes'] for e in test)},
 'colours2': {'picture': 'FH-2c', 'map': 'img/fh-regions-fitted.png', 'pass': r['pass'], 'result': r['result'], 'openings': r['areas']['openings'], 'wallsAndFloor': {k: r['areas']['walls and floor'][k] for k in ('inBase', 'grey', 'foreignTotal', 'medianL', 'medianHueOfReadable')}, 'strayShare': r['accents']['strayShare'],
              'onVersion1Map': {'pass': r1['pass'], 'openings': r1['areas']['openings']}},
 'patients': PT['patients'],
 'views': {'runs': len(views), 'how': 'three phones (402 × 742, 390 × 844, 430 × 932), each at 100% and 200% text, with each patient in turn the viewer. The plan page’s view code checks whole figures, tags, press areas, the overlays, and faces against faces and tags, with the plan’s berth boxes taken out; what the painted layers cover, and what the patients cover, is measured on FH-2c',
           'issues': sorted({i for v in views for i in v['issues']}), 'perPhone': per_phone, 'faces': PC['faces'], 'openingsCovered': {k: v['coveredPct'] for k, v in PC['openings'].items() if v['coveredPct']},
           'openingsInsideEverySlice': all(s['openingsInside'] for s in PC['slices'].values()), 'slices': {k: s['slice'] for k, s in PC['slices'].items()}},
 'plates': {'what': "The two patients sitting up cover their berths’ status plates: Juno 78% of H2’s, Orion 53% of H3’s (on the approved plan, Orion covered 42% of H3’s plate and Juno 85% of H2’s status lamp; neither was among the things the views keep clear). The four status lamps, the monitors, the window and the screen are clear of everyone.",
            'ask': "If the plates must show their words, the Lead’s call: keep them as they are (the lamp carries the state), or let code write the status beside the lamp instead."},
 'images': {'zooms': [f'img/check/{n}' for n in ('zoom-fh2c-h1-side.png', 'zoom-fh2c-h3-foot.png', 'zoom-fh2c-h2-side.png', 'zoom-fh2c-plan-spot.png')], 'split': 'img/check/split-fh2c.png', 'view402': 'img/check/view-fh2c-402.png',
            'label': 'AI-generated: code composites and crops of AI-generated pictures, for checking only, not assets'}}
json.dump(M, open(os.path.join(PUB, 'sheet-fh.json'), 'w'), indent=1)
print('manifest', sha(os.path.join(PUB, 'sheet-fh.json')), '| tool', M['kit']['tool']['sha256'][:12], '| lift expected', V['expected']['lift']['maskedShare'], V['expected']['lift']['rawMaskAlpha'][:12], '| lifted', {k: v['px'] for k, v in lift.items()}, '| colours2', r['pass'], '| openings test', M['v11']['openingsTest']['passed'], '| more', len(M['kit']['more']))
print('head units', mids)
print('openings test', [(e['name'], e.get('clearOfStep2MaskPx'), e.get('clearOfPaintedBerthsPx'), e.get('insideHeadPiecePx'), e['passes']) for e in test])
print('per phone', per_phone)
