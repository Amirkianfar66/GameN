# Makes the views' data module from the Rooms builder's shared visits file (visits-A1.json): each view's camera on
# both phones, who is out of view, where a visitor eats, and every walk with its deck points and its lamps every
# 0.25 m. Only what the drawing needs is carried; the file's own measures (frame runs, what a walker passes) stay in
# the file and are worked again from the camera by the module's own check.
# Usage: python3 -I make-data.py <visits-A1.json> <out .mjs>
import hashlib
import json
import sys

src, out = sys.argv[1], sys.argv[2]
raw = open(src, 'rb').read()
v = json.loads(raw)
IDS = {'Vega': 'c1', 'Rigel': 'c2', 'Lyra': 'c3', 'Atlas': 'c4', 'Orion': 'c5', 'Nova': 'c6', 'Juno': 'c7', 'Mira': 'c8', 'Echo': 'c9'}
PLACES = {'A': 'c8', 'B': 'c7', 'C': 'c3', 'D': 'c4', 'E': 'c1'}
views = {}
for name, V in v['views'].items():
    cam = {}
    for phone, c in V['camera'].items():
        assert c['lens'] == 'rect', c
        cam[phone] = {'C': c['C'], 'yawDeg': c['yawDeg'], 'f': c['f'], 'cx': c['cx'], 'hy': c['hy'], 'stage': c['stage']}
    walks = {}
    for w in V['walks']:
        there = w['there']
        edges = {}
        for phone, p in there['phones'].items():
            edges[phone] = {
                'leaves': (p['leaves'] or {}).get('through') or [],
                'comesBack': (p['comesBack'] or {}).get('through') or [],
                'frame': [[f['state'], f['fromM'], f['toM']] for f in p['frame']],
                'inFrontOf': {k: [[r['fromM'], r['toM']] for r in rs] for k, rs in p['inFrontOf'].items()},
                'behind': {k: [[r['fromM'], r['toM']] for r in rs] for k, rs in p['behind'].items()},
            }
        walks[IDS[w['who']]] = {
            'who': w['who'], 'place': w['place'], 'unit': w['unit'], 'points': w['points'], 'lengthM': w['lengthM'],
            'lamps': [{'atM': l['atM'], 'at': l['at'], 'lamps': [{'name': x['name'], 'azimuthDeg': x['azimuthDeg'], 'elevationDeg': x['elevationDeg'], 'share': x['share']} for x in l['lamps']]} for l in there['lamps']],
            'sheet': edges,
        }
    unit = V['units']['K1']
    views[name] = {'viewer': PLACES[V['viewer']], 'viewerPlace': V['viewer'], 'outOfView': PLACES[V['outOfView']], 'outOfViewPlace': V['outOfView'], 'camera': cam, 'eatAt': unit['visitor'], 'eatNote': unit.get('note', ''), 'walks': walks}
data = {'source': 'visits-A1.json', 'sha256': hashlib.sha256(raw).hexdigest(), 'layout': v['layout'], 'version': v['version'], 'unit': v['units']['K1'], 'walkPaceMps': v['beats']['walkPaceMps'], 'views': views}
text = ('// Written by tools/make-data.py from the Rooms builder\'s shared visits file: do not edit by hand.\n'
        f'// Source: visits-A1.json, sha256 {data["sha256"]}.\n'
        '// Room metres: x east, z north, y up from the deck; a deck point is [x, z]. Angles: 0 north, 90 east.\n'
        '// A lamp\'s azimuth: 0 straight into the picture, +90 the picture\'s right, 180 toward the camera.\n'
        f'export const VISITS = Object.freeze({json.dumps(data, separators=(",", ":"))});\n')
open(out, 'w', encoding='utf8').write(text)
print(len(text), 'characters;', {k: list(vv['walks'].keys()) for k, vv in views.items()})
