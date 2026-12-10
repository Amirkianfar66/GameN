# Sheet FP version 5: the kit's extended test (extF.py: the Lead's rule of 29 November, about 14:40 UTC, with the painted lines
# deciding, the reach counting the ink's half-width and a hidden stretch counting within 3 px) re-run on FP-2c's traced outlines
# (composite-FP2c.json) in place of the guide's step-2 outlines: the openings (no cover; 15 px or more clear; the door behind the
# round table recorded, not gated) and the long painted edges (15 px or more apart, or a clear crossing at 45 degrees or more, every
# near point within the reach of a crossing). The edges are read twice: as the guide draws them (edges-fp.json) and as FP-1 paints
# them (edges-fp-painted.json, fitted by fitedgesF.py); the painted ones decide. Each piece's pixels are its traced outline's (pixel
# centres inside), the outline's polygon its traced points: after the Lead's code moves by default, or as painted with "painted".
# The openings are read twice too: as planned (openings-fp.json) and as fitted to FP-1 (openings-fp-fitted.json, fitFP.py); the
# fitted ones decide, as the painted lines do.
# Usage: python3 -I ext2cFP.py [out.json] [moved|painted]
import importlib.util, json, os, sys
import numpy as np
D = os.path.dirname(os.path.abspath(__file__))
P = lambda f: next(p for p in (os.path.join(D, f), os.path.join(D, 'img', f), os.path.join(D, '_out', f), os.path.join(D, '..', 'sheet', f)) if os.path.exists(p))
spec = importlib.util.spec_from_file_location('extF', P('extF.py')); X = importlib.util.module_from_spec(spec); spec.loader.exec_module(X)
WHICH = sys.argv[2] if len(sys.argv) > 2 else 'moved'; KEY = 'points' if WHICH == 'moved' else 'pointsAsPainted'
C = json.load(open(P('composite-FP2c.json'))); OPEN = json.load(open(P('openings-fp.json'))); OUTL = json.load(open(P('outlines-fp.json')))
OF = {'openings': [{'name': o['name'], 'kind': o['kind'], 'polygons': o['polygons']} for o in json.load(open(P('openings-fp-fitted.json')))['openings']]}
pieces = [{'name': n, 'step': 2, 'own': X.raster([o[KEY]]), 'polys': [o[KEY]]} for n, o in C['outlines'].items()]
U = np.zeros((X.H, X.W), bool); label = np.full((X.H, X.W), -1)
for i, p in enumerate(pieces): U |= p['own']; label[p['own']] = i
res = {'rule': 'extF.py (the Lead\'s rules of 29 November: 14:40, 16:31, 16:53 and 17:05 UTC), on FP-2c\'s traced outlines', 'outlines': {'file': 'composite-FP2c.json', 'which': WHICH, 'pixelsSha256': C['output']['pixelsSha256']},
       'openings': X.openings_test('FP', pieces, OPEN), 'openingsFitted': X.openings_test('FP', pieces, OF), 'edges': {}}
for key, f in (('guide', 'edges-fp.json'), ('painted', 'edges-fp-painted.json')):
    try: E = json.load(open(P(f)))
    except StopIteration: continue
    ed = X.edges_test(pieces, E, OUTL, U, label)
    fails = [f"{r['edge']}: " + '; '.join(f"{x['what']} ({', '.join(x['pieces'])}) at {x['from']}-{x['to']}, {x['lengthPx']} px long, clear {x['minClearPx']} px" for x in r['near'] if not x['passes']) + ''.join(f"; crosses {c['piece']} at {c['angleDeg']} degrees at {c['point']}" for c in r['crossings'] if not c['passes']) for r in ed if not r['passes']]
    res['edges'][key] = {'file': f, 'rows': ed, 'failures': fails, 'passed': not fails}
res['openingsFailures'] = [f"{r['opening']} / {r['piece']}: covers {r['coversPx']} px, clear {r['clearPx']}" for r in res['openings'] if not r['passes']]
res['openingsFittedFailures'] = [f"{r['opening']} (fitted) / {r['piece']}: covers {r['coversPx']} px, clear {r['clearPx']}" for r in res['openingsFitted'] if not r['passes']]
res['passed'] = not res['openingsFittedFailures'] and res['edges']['painted']['passed']; res['plannedOpeningsPassed'] = not res['openingsFailures']; res['guidePassed'] = res['edges']['guide']['passed']
json.dump(res, open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(D, 'ext2c-fp.json'), 'w'), indent=1)
for k in ('openings', 'openingsFitted'):
    for r in res[k]: print(k[:13].ljust(14), r['opening'].ljust(12), '/', r['piece'].ljust(12), 'covers', r['coversPx'], 'clear', r['clearPx'], 'cont', r['continuousPx'], 'ok' if r['passes'] else 'FAIL', r.get('planned', '')[:40])
for key, v in res['edges'].items():
    print(f'== edges as {key}:', 'PASS' if v['passed'] else f"FAIL ({len(v['failures'])})")
    for r in v['rows']:
        if r['crossings'] or r['near']:
            print('  ', r['edge'].ljust(36), 'PASS' if r['passes'] else 'FAIL', '|', ' '.join(f"{c['piece']}@{c['point']}:{c['angleDeg']}" for c in r['crossings']))
            for x in r['near']:
                if not x['passes'] or x['minClearPx'] < 15: print('       near', 'ok ' if x['passes'] else 'BAD', x['what'][:60], x['pieces'], x['from'], x['to'], 'len', x['lengthPx'], 'clear', x['minClearPx'], 'far', x['farthestFromCrossingPx'])
print('extended test on the traced outlines:', 'PASS' if res['passed'] else 'FAIL')
