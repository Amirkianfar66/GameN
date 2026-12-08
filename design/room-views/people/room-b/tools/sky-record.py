# A record of the skylight's masks and of the held ambient sources, for the page's text.
# Masks: which file each view uses, whose it is, how many pixels of glass it has; and, for a view whose mask is the
# Rooms builder's own, how the mask derived on this page (their outline, the plate's own black) compares with it.
# Held sources: each copy's git blob id against the repository's at the pinned commit (given as arguments).
# Usage: python3 -I sky-record.py <five folder> <record json> <commit> <path=blob>...
import hashlib
import json
import os
import sys
from PIL import Image, ImageChops, ImageDraw

root, record, commit = sys.argv[1:4]
pins = dict(arg.split('=') for arg in sys.argv[4:])
os.chdir(root)
PLATES = {'A': 'PV6-A-2.png', 'B': 'PV6-B-1.png', 'C': 'PV6-C-2.png', 'D': 'PV6-D-3.png', 'E': 'PV6-E-1.png'}
MASKS = {'A': 'mask-skylight.png', 'B': 'mask-skylight.png', 'C': 'mask-skylight.png', 'D': 'mask-skylight.png', 'E': 'mask-skylight.png'}


def derived(view):
    plate = Image.open(f'page/rooms/{view}/{PLATES[view]}').convert('RGB')
    glass = json.load(open(f'page/rooms/{view}/guide-openings.json'))['skylight']['glass']
    inside = Image.new('L', plate.size, 0)
    ImageDraw.Draw(inside).polygon([tuple(p) for p in glass], fill=255)
    r, g, b = plate.split()
    black = ImageChops.lighter(ImageChops.lighter(r, g), b).point(lambda v: 255 if v < 24 else 0)
    return ImageChops.multiply(inside, black)


count = lambda mask: sum(mask.histogram()[1:])
views = {}
for view, name in MASKS.items():
    path = f'page/rooms/{view}/{name}'
    used = Image.open(path).getchannel('A').point(lambda v: 255 if v > 127 else 0)
    mine = derived(view)
    row = {'file': name, 'sha256': hashlib.sha256(open(path, 'rb').read()).hexdigest(), 'derived': 'derived' in name, 'pixels': count(used), 'box': used.getbbox(),
           'openings': hashlib.sha256(open(f'page/rooms/{view}/guide-openings.json', 'rb').read()).hexdigest()}
    row['derivedPixels'] = count(mine)
    row['differ'] = count(ImageChops.difference(mine, used))
    views[view] = row


def blob(path):
    data = open(path, 'rb').read()
    return hashlib.sha1(b'blob %d\0' % len(data) + data).hexdigest()


held = [{'path': path, 'repo': want, 'copy': blob(f'module/repo/{path}'), 'same': blob(f'module/repo/{path}') == want} for path, want in pins.items()]
json.dump({'what': 'the skylight masks, and the held ambient sources against the repository', 'commit': commit, 'branch': 'claude/designer-room-scene', 'views': views, 'held': held}, open(record, 'w'), indent=1)
for view, row in views.items():
    print(view, row['file'], row['pixels'], 'pixels;', 'derived here' if row['derived'] else f"the Rooms builder's; the derived one differs in {row['differ']} of them")
print(sum(1 for h in held if h['same']), 'of', len(held), 'held files the same as the repository at', commit)
