# Sheet FC version 5: the kit's extended test (extF.py, the Lead's rule of 29 November, about 14:40 UTC) re-run on FC-2c's traced
# outlines (composite-FC2c.json) in place of the guide's step-2 outlines: the openings (no cover; 15 px or more clear; the door
# behind the round table recorded, not gated: for FP) and the long painted edges (15 px or more apart, or a clear crossing at 45 degrees or
# more, every near point within 21.2 px along the edge of a crossing, showing or hidden). The edges are read twice: as the guide
# draws them (edges-fc.json) and as FC-1 version 3 paints them (edges-fc-painted.json, fitted by fitedgesF.py); the painted ones decide. Each piece's pixels are its
# traced outline's (pixel centres inside), the outline's polygon its traced points. Usage: python3 -I ext2cFC.py [out.json] [composite json]
import importlib.util, json, os, sys
import numpy as np
D = os.path.dirname(os.path.abspath(__file__))
P = lambda f: next(p for p in (os.path.join(D, f), os.path.join(D, 'img', f), os.path.join(D, '_out', f), os.path.join(D, '..', 'sheet', f)) if os.path.exists(p))
spec = importlib.util.spec_from_file_location('extF', P('extF.py')); X = importlib.util.module_from_spec(spec); spec.loader.exec_module(X)
C = json.load(open(P(sys.argv[2] if len(sys.argv) > 2 else 'composite-FC2c.json'))); OPEN = json.load(open(P('openings-fc.json'))); OUTL = json.load(open(P('outlines-fc.json')))
pieces = [{'name': n, 'step': 2, 'own': X.raster([o['points']]), 'polys': [o['points']]} for n, o in C['outlines'].items()]
U = np.zeros((X.H, X.W), bool); label = np.full((X.H, X.W), -1)
for i, p in enumerate(pieces): U |= p['own']; label[p['own']] = i
res = {'rule': 'extF.py (the Lead\'s rules of 29 November: 14:40, 16:31, 16:53 and 17:05 UTC), on FC-2c\'s traced outlines', 'outlines': {'file': 'composite-FC2c.json', 'pixelsSha256': C['output']['pixelsSha256']},
       'openings': X.openings_test('FC', pieces, OPEN), 'edges': {}}
for key, f in (('guide', 'edges-fc.json'), ('painted', 'edges-fc-painted.json')):
    try: E = json.load(open(P(f)))
    except StopIteration: continue
    ed = X.edges_test(pieces, E, OUTL, U, label)
    fails = [f"{r['edge']}: " + '; '.join(f"{x['what']} ({', '.join(x['pieces'])}) at {x['from']}-{x['to']}, {x['lengthPx']} px long, clear {x['minClearPx']} px" for x in r['near'] if not x['passes']) + ''.join(f"; crosses {c['piece']} at {c['angleDeg']} degrees at {c['point']}" for c in r['crossings'] if not c['passes']) for r in ed if not r['passes']]
    res['edges'][key] = {'file': f, 'rows': ed, 'failures': fails, 'passed': not fails}
res['openingsFailures'] = [f"{r['opening']} / {r['piece']}: covers {r['coversPx']} px, clear {r['clearPx']}" for r in res['openings'] if not r['passes']]
res['passed'] = not res['openingsFailures'] and all(v['passed'] for v in res['edges'].values())
json.dump(res, open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(D, 'ext2c-fc.json'), 'w'), indent=1)
for r in res['openings']: print('opening', r['opening'].ljust(12), '/', r['piece'].ljust(12), 'covers', r['coversPx'], 'clear', r['clearPx'], 'cont', r['continuousPx'], 'ok' if r['passes'] else 'FAIL', r.get('planned', '')[:40])
for key, v in res['edges'].items():
    print(f'== edges as {key}:', 'PASS' if v['passed'] else f"FAIL ({len(v['failures'])})")
    for r in v['rows']:
        if r['crossings'] or r['near']:
            print('  ', r['edge'].ljust(36), 'PASS' if r['passes'] else 'FAIL', '|', ' '.join(f"{c['piece']}@{c['point']}:{c['angleDeg']}" for c in r['crossings']))
            for x in r['near']:
                if not x['passes'] or x['minClearPx'] < 15: print('       near', 'ok ' if x['passes'] else 'BAD', x['what'][:60], x['pieces'], x['from'], x['to'], 'len', x['lengthPx'], 'clear', x['minClearPx'], 'far', x['farthestFromCrossingPx'])
print('extended test on the traced outlines:', 'PASS' if res['passed'] else 'FAIL')
