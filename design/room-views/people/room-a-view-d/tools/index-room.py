# Room A, views B to E: an index of one view's room files for the stage, written beside them as rooms/<V>/room.json.
# The room's files are the Rooms builder's, read as they are in design/room-views/room-a/view-<v>/ (linked here as
# rooms/<V>/src). This index adds nothing of its own to them: it names each file, gives its sha256, and gives each
# lifted layer's own box (the pixels with any alpha: a layer is the plate's size, so the box is not in its file).
# Usage: python3 -I tools/index-room.py <page folder> <view letter> [stands, comma separated] [under, comma separated]
#   stands: the pieces that stand on the deck and are drawn over anyone farther than they are (a walker goes behind them);
#   under: the pieces drawn over what lies on the deck (a shadow) and under every person.
import hashlib, json, os, sys
import numpy as np
from PIL import Image

page, view = sys.argv[1], sys.argv[2]
stands = [s for s in (sys.argv[3] if len(sys.argv) > 3 else '').split(',') if s]
under = [s for s in (sys.argv[4] if len(sys.argv) > 4 else '').split(',') if s]
room = os.path.join(page, 'rooms', view)
src = os.path.join(room, 'src')
sha = lambda path: hashlib.sha256(open(path, 'rb').read()).hexdigest()
data = {}
for name in sorted(os.listdir(os.path.join(src, 'data'))):
    key = name.split('-')[0]
    data[key] = {'file': f'src/data/{name}', 'sha256': sha(os.path.join(src, 'data', name))}
scene = json.load(open(os.path.join(room, data['scene']['file'])))
occlusion = json.load(open(os.path.join(room, data['occlusion']['file'])))

def layer(path):
    a = np.array(Image.open(path))
    assert a.shape[:2] == (1536, 1024) and a.shape[2] == 4, path
    ys, xs = np.nonzero(a[:, :, 3] > 0)
    return {'sha256': sha(path), 'px': int(len(xs)), 'x': [int(xs.min()), int(xs.max())], 'y': [int(ys.min()), int(ys.max())]}

layers = {}
for station, entry in occlusion['layers'].items():
    base = os.path.basename(entry['file'])
    path = os.path.join(src, 'layers', base)
    info = layer(path)
    assert info['px'] == entry['areaPx'], (station, info['px'], entry['areaPx'])
    layers[station] = {'file': f'src/layers/{base}', **info, 'depthM': entry['depthM']}
fronts = []
for part in occlusion.get('frontParts', []):
    path = os.path.join(src, 'front', part['file'])
    info = layer(path)
    assert info['px'] == part['px'], (part['file'], info['px'], part['px'])
    fronts.append({'person': part['person'], 'layer': part['layer'], 'file': f"src/front/{part['file']}", **info})
plate_file = os.path.basename(scene['plate']['file'])
plate_path = os.path.join(src, plate_file)
plate = Image.open(plate_path)
assert plate.size == (1024, 1536), plate.size
pixels = hashlib.sha256(np.array(plate.convert('RGB')).tobytes()).hexdigest()
for s in stands + under:
    assert s in layers, s
out = {
    'view': view,
    'by': 'the Motion builder: an index of the Rooms builder\'s files for this view (design/room-views/room-a/view-%s/), made by tools/index-room.py. Nothing here is new: each file is named with its sha256, and each lifted layer with the box of its own pixels' % view.lower(),
    'plate': {'file': f'src/{plate_file}', 'name': scene['plate']['name'], 'sha256': sha(plate_path), 'pixelsSha256': pixels, 'pixelsAsTheSceneSays': pixels == scene['plate'].get('pixelsSha256'), 'aiGenerated': True, 'accepted': scene['plate'].get('accepted')},
    'data': data,
    'stands': stands,
    'under': under,
    'layers': layers,
    'fronts': fronts,
}
json.dump(out, open(os.path.join(room, 'room.json'), 'w'), indent=1)
print(view, 'plate', out['plate']['sha256'][:16], 'pixels as the scene says:', out['plate']['pixelsAsTheSceneSays'], '| layers', len(layers), '| fronts', len(fronts), '| data', ', '.join(data))
